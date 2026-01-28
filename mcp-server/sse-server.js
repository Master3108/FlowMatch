import express from "express";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import {
    CallToolRequestSchema,
    ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import fs from "fs";
import path from "path";

// Configuración de rutas para Docker/Nube
const INDEX_PATH = path.join(process.cwd(), "data", "workflows-index.json");
const TEMPLATES_BASE_PATH = path.join(process.cwd(), "..", "templates");
const MISSION_PATH = path.join(process.cwd(), "data", "agency-mission.json");

const app = express();
const server = new Server(
    {
        name: "flowmatch-mcp",
        version: "1.2.0",
    },
    {
        capabilities: {
            tools: {},
        },
    }
);

let workflowsIndex = [];
let agencyMission = null;

function loadData() {
    try {
        if (fs.existsSync(INDEX_PATH)) {
            const indexData = fs.readFileSync(INDEX_PATH, "utf8");
            workflowsIndex = JSON.parse(indexData);
        }
        if (fs.existsSync(MISSION_PATH)) {
            const missionData = fs.readFileSync(MISSION_PATH, "utf8");
            agencyMission = JSON.parse(missionData);
        }
        console.log(`Expert Mode: Loaded ${workflowsIndex.length} workflows.`);
    } catch (error) {
        console.error("Error loading data:", error);
    }
}

server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "get_agency_mission",
                description: "Get the strategic plan, vision, mission and the 10 MVP products of the IA agency",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "search_n8n_templates",
                description: "Search for n8n workflow templates. Prioritizes those aligned with the agency's 10 MVP products.",
                inputSchema: {
                    type: "object",
                    properties: {
                        query: { type: "string", description: "Search term (e.g., 'leads', 'citas')" },
                        limit: { type: "number", description: "Max results" }
                    },
                    required: ["query"],
                },
            },
            {
                name: "get_n8n_template_content",
                description: "Get the full JSON content of a specific n8n template",
                inputSchema: {
                    type: "object",
                    properties: {
                        templatePath: { type: "string", description: "The relative path from the index" },
                    },
                    required: ["templatePath"],
                },
            },
        ],
    };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    if (name === "get_agency_mission") {
        return { content: [{ type: "text", text: JSON.stringify(agencyMission, null, 2) }] };
    }
    if (name === "search_n8n_templates") {
        const query = args.query.toLowerCase();
        const limit = args.limit || 10;
        const results = workflowsIndex
            .map(w => {
                const isStrategic = agencyMission?.strategic_products?.some(p =>
                    w.path.includes(p.template_reference.replace(/\//g, path.sep)) ||
                    p.template_reference.replace(/\//g, path.sep).includes(w.path)
                ) || false;
                return { ...w, isStrategic };
            })
            .filter((w) => {
                const nameMatch = w.name?.toLowerCase().includes(query);
                const descMatch = w.description?.toLowerCase().includes(query);
                return nameMatch || descMatch || (w.isStrategic && w.name.toLowerCase().includes(query));
            })
            .sort((a, b) => (b.isStrategic ? 1 : 0) - (a.isStrategic ? 1 : 0))
            .slice(0, limit);
        return { content: [{ type: "text", text: JSON.stringify(results, null, 2) }] };
    }
    if (name === "get_n8n_template_content") {
        try {
            const fullPath = path.join(TEMPLATES_BASE_PATH, args.templatePath);
            const content = fs.readFileSync(fullPath, "utf8");
            return { content: [{ type: "text", text: content }] };
        } catch (error) {
            return { isError: true, content: [{ type: "text", text: `Error: ${error.message}` }] };
        }
    }
    throw new Error(`Tool not found: ${name}`);
});

let transport;

app.get("/sse", async (req, res) => {
    console.log("Nueva conexión SSE desde n8n");
    transport = new SSEServerTransport("/messages", res);
    await server.connect(transport);
});

app.post("/messages", async (req, res) => {
    await transport.handlePostMessage(req, res);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    loadData();
    console.log(`FlowMatch MCP Server running on port ${PORT}`);
});

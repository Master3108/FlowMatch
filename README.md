# FlowMatch AI Assistant 🚀

Sistema inteligente de recomendación y análisis de workflows de n8n para Agencias de IA.

## Componentes

### 1. FlowMatch Chat (Frontend)
Interfaz de usuario moderna para interactuar con el asistente y buscar templates.

### 2. FlowMatch MCP (Backend)
Servidor Model Context Protocol que expone las herramientas de búsqueda de templates y misión de la agencia a n8n y otros clientes MCP.

## Despliegue en Easypanel

Para desplegar este proyecto en Easypanel:

1. Crea un nuevo proyecto llamado **Antigravity**.
2. Crea una **App** llamada `flowmatch-ui` apuntando a este repo (el Dockerfile está en la raíz).
3. Crea otra **App** llamada `flowmatch-mcp` apuntando a este repo, pero cambiando el **Root Directory** a `/mcp-server`.

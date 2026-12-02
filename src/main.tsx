// WebMCP für alle Agenten: nutzt die native Chrome-Schnittstelle, sonst den W3C-Polyfill,
// und stellt die Werkzeuge zusätzlich über die MCP-B-Brücke für MCP-Clients bereit.
// Muss vor allen registerTool-Aufrufen geladen werden.
import "@mcp-b/global"
import "./agent"
import { createRoot } from "react-dom/client"
import "@fontsource-variable/archivo/wdth.css"
import "./index.css"
import { App } from "./App"

createRoot(document.getElementById("root")!).render(
  <App />,
)

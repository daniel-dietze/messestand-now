// WebMCP (Polyfill + MCP-B-Brücke) lädt parallel zum ersten Bild, siehe webmcp-laden.ts
import "./webmcp-laden"
import "./agent"
import { createRoot } from "react-dom/client"
import "@fontsource-variable/archivo/wdth.css"
import "./index.css"
import { App } from "./App"

createRoot(document.getElementById("root")!).render(
  <App />,
)

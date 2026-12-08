// WebMCP für alle Agenten: nutzt die native Chrome-Schnittstelle, sonst den W3C-Polyfill,
// und stellt die Werkzeuge zusätzlich über die MCP-B-Brücke für MCP-Clients bereit.
// Wird als eigenes Bündel parallel geladen, damit es das erste Bild nicht aufhält.
// Alle registerTool-Aufrufe warten auf dieses Versprechen.
export const webmcpBereit: Promise<void> = import("@mcp-b/global").then(
  () => undefined,
  (e) => console.warn("WebMCP konnte nicht geladen werden", e),
)

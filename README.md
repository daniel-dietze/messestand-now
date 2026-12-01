# messestand.now

3D-Messestand-Konfigurator als Lead-Magnet. Demo von digitalwert für den Digital Bash (09.12.2026).

- React, Vite, Tailwind, Vercel UI SDK (agent-ready Bedienelemente), React Three Fiber
- WebMCP: Die Seite meldet ihre Werkzeuge an Browser-Agenten an (`@ui-sdk/react/agent`)
- n8n (K700): `messestand-marke` liest Marke per Firecrawl, `messestand-motive` erzeugt Wandmotive per Runware

```
npm install
npm run dev
npm run build   # Ausgabe in dist/
```

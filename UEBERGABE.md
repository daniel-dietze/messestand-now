# Übergabe: Digital Bash 09.12.2026 – messestand.now

Stand: 08.12.2026, 11:10 Uhr. Für den nächsten Orchestrator-Agent.

## Auftrag
Vortrag von Daniel Dietze beim Digital Bash EXTREME AI Bootcamp (online), 09.12.2026, 11:55–12:25 Uhr.
Titel: „Konfigurator statt Whitepaper: Der stärkste Lead-Magnet, den sich kaum jemand traut“.
Direkt davor (11:20): Stefan von Gagern, „7 Gründe warum GEO-Projekte scheitern“. Darauf aufbauen.
Kontakt Veranstalter: Julie Kroeger, julie.kroeger@onlinemarketing.de.

## Was liegt wo

| Was | Ort |
|---|---|
| Prototyp (Code) | Mac: `/Users/daniel.dietze/Coding/messestand-now` |
| GitHub | `daniel-dietze/messestand-now`, Branch `main`, letzter Commit `ac5a339` |
| Live-Seite | https://messestand.now (auch www) |
| Hosting | Coolify, App-UUID `xgirte0nesi8ktetvy6bqtet` (nixpacks → nginx:alpine, eigene nginx-Konfiguration mit gzip + Cache-Headern ist in Coolify gesetzt) |
| Domain / DNS | Namecheap (Domain), DNS bei Cloudflare |
| n8n-Workflow Marke + Motive | K700-n8n, „K700 PLYGRND \| messestand.now Marke und Motive“, ID `4dUdekTYaZP7VvoC`, Webhooks unter hitch.meinhausbau.info (Firecrawl, Gemini, Runware) |
| Mock Multistep-Formular | `mocks/multistep-varianten.html` im Repo (Variante B umgesetzt) |
| Agent-Dateien | `public/llms.txt`, `public/robots.txt`, `public/.well-known/ai-catalog.json` (ARD 1.0, Kopie als `ard.json`), `public/skills/messestand-planen/SKILL.md` |
| Basecamp Coach (MCP 1.0, Vorlage für Teil 2) | MCP-Server „Basecamp Coach“ bei digitalwert; keine echten Mitarbeiterdaten auf die Bühne |
| Folien | **Noch keine Dezember-Präsentation angelegt.** Die September-Präsentation liegt in sliiides, passt inhaltlich nicht mehr. sliiides-Connector muss von Daniel in claude.ai unter Connectors neu angemeldet werden. |

## Zugänge
Keine Passwörter in Dateien oder im Chat. Zugriff läuft über:
- Git push: `gh auth git-credential` auf dem Mac (`git -c credential.helper='!gh auth git-credential' push`)
- Coolify, n8n (K700), Namecheap, Cloudflare: über die verbundenen MCP-Connectoren
- Commits immer als „Daniel Dietze“, nie als „digitalwert-devs“

## Build und Deploy
1. Auf dem Mac im Repo: `npx tsc -b && npx vite build`
2. Commit + Push auf `main`
3. Coolify-Deploy der App `xgirte0nesi8ktetvy6bqtet` auslösen (dauert ca. 1,5 Min.)

Fallstricke:
- **Kein prettier** auf dieses Repo laufen lassen, es formatiert ganze Dateien um.
- `package.json` hat `overrides.rolldown = 1.4.0`; das Coolify-Install-Kommando installiert `@rolldown/binding-linux-arm64-gnu@1.4.0` fest. Bei einem Vite-Update beide Versionen gemeinsam anheben.
- Lighthouse WebMCP-Audits brauchen Chrome mit `--enable-experimental-web-platform-features --enable-features=WebMCP,WebMCPTesting,DevToolsWebMCPSupport`, sonst „nicht anwendbar“.

## Stand der Seite
- Lighthouse: Agentic Browsing 7/7, Accessibility, Best Practices, SEO je 100. Performance in Cloud-Testumgebung ohne GPU nicht aussagekräftig; auf dem Mac im Inkognito-Fenster neu messen.
- three.js und die WebMCP-Bibliothek laden nicht mehr im Start-Bundle (653 KB statt 1,36 MB).
- WebMCP-Tools: stand_grundriss, moebel_verschieben, moebel_automatisch, marke_uebergeben, objekt_hinzufuegen, motive_erzeugen, blick_wechseln, angebot_formular_ausfuellen (füllt, schickt nie ab), objekt_entfernen; dazu snapshot/query/act aus dem UI SDK. Angebotsformular zusätzlich deklarativ ausgezeichnet (`toolname="angebot_anfordern"`).
- Stand wird im Browser (IndexedDB) gespeichert, bis „Neu anfangen“.
- Messeberater (seit 08.12.): WebMCP-Tool `messeberater_fragen` → n8n-Webhook `messestand-beratung` (gleicher Workflow, Knoten „Beratung …“) → lädt `public/wissen/messestand-beratung.md` und fragt Gemini. Antwort: `antwort`, `fragen_an_nutzer`, `vorschlaege`. Dauer 10–15 s. Erscheint als Meldung auf der Bühne und im Protokoll. Wissensbasis aus Recherche (Richtwerte, u. a. EXFAIR 2026) – Daniel muss sie gegenlesen.
- Offen: Preis „Display 120″“ mit 3.900 € ist geschätzt, Daniel muss ihn prüfen.

## Gliederung des Vortrags (30 Min.)
**Einstieg:** Übergabe von Stefan („wie ihr gefunden werdet“ → „was passiert, wenn der Agent ankommt“); eine Zahlenfolie: AI Overviews −58 % Klicks auf Position 1 (Ahrefs), KI-Besucher 3× häufiger Lead, Google noch ~100× mehr Traffic (Orbit Media). Whitepaper hat ausgedient.

**Teil 1 – Seite agent-ready (ca. 15 Min.):** Agents raten Menüs → WebMCP gibt Werkzeuge → Live-Demo messestand.now (Marke aus Domain, Motive, Augenhöhe, Formular füllen, Mensch schickt ab, Protokoll zeigt Warum) → Auffindbarkeit über llms.txt + ai-catalog.json, Lighthouse prüft schon → Tool-Ergebnisse sieht nur der Agent.

**Teil 2 – nach der Anfrage (ca. 12 Min.):** Anfrage mit Kalkulation ist da, Mensch im Vertrieb übernimmt → Messestand-Coach (Skills, Wissensartikel) → MCP 1.0 (Basecamp Coach heute: Tools, Bestätigung im Chat) vs. MCP 2.0 (Skills over MCP, Elicitation, Tasks, MCP Apps; Spec 2026-07-28) → die Lücke „ich habe etwas gemacht“ vs. „ich suche etwas, dessen Namen ich nicht kenne“.

**Schluss:** Habt Mut, fangt an – llms.txt, ein Formular auszeichnen, ein erstes WebMCP-Tool. Fragen.

## Offene Aufgaben (Priorität)
1. Folien bauen (keynote-studio-Skills: Beat-Sheet → Wireframes → Build → Publish in sliiides). Stil: plakativ, eine Aussage pro Folie, keine Bulletlisten.
2. Teil 2 Demo: Demo-Mandant mit fiktiver Mitarbeiterin „Mia“, Coach-Skill über Skills over MCP, Bestätigung als Elicitation – oder Screenshots als Fallback. Daniel hat noch nicht entschieden.
3. Fallback-Video der messestand-Demo aufnehmen.
4. Daniel: Lighthouse auf dem Mac neu messen, Display-Preis prüfen.

## Arbeitsregeln von Daniel
- Deutsch, Du-Form, knapp und ehrlich.
- Nachrichten an Dritte nur als Entwurf, nie selbst abschicken.
- Größere GUI-Änderungen erst als Mock in drei Varianten.
- UI gerendert testen, nicht nur Code prüfen.
- Ergebnisdateien direkt in den Projektordner auf dem Mac schreiben.
- Runware-Läufe über 2 USD vorher fragen.

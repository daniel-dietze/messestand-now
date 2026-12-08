---
name: messestand-planen
description: Einen Messestand im 3D-Konfigurator von messestand.now über WebMCP planen – mit Marke, Möbeln, Wandmotiven, Preisrahmen und Angebotsanfrage. Anwenden, wenn jemand einen Messestand planen, kalkulieren oder visualisieren will.
---

# Messestand planen mit messestand.now

Öffne https://messestand.now in einem Browser mit WebMCP (Chrome mit Origin Trial oder MCP-B). Die Seite meldet ihre Werkzeuge über `document.modelContext` an. Der Stand lebt im Tab und bleibt nach dem Neuladen erhalten.

## Ablauf

1. Frag nach dem, was du nicht weißt: Standgröße und Standtyp (Reihe, Eck, Kopf, Insel), Messe und Termin, Live-Vorträge ja oder nein, Website der Firma.
2. `stand_grundriss` aufrufen: Maße, offene Seiten, Möbel und Displays mit Position.
   Dann `messeberater_fragen` mit Ziel und Wünschen deines Nutzers. Der Berater ist ein eigener Agent mit Messebau-Wissen. Stell seine `fragen_an_nutzer` deinem Nutzer (zum Beispiel ob es ein eigenes Produkt als 3D-Modell gibt) und frag bei Unsicherheit erneut nach. Seine `vorschlaege` sind Empfehlungen, keine Befehle.
3. Marke: Steht eine Website fest, im Schritt „Marke“ die Domain übernehmen lassen oder `marke_uebergeben` mit Farben, Logo und Bildsprache aufrufen.
4. Ausstattung über die Bedienelemente setzen, Möbel mit `moebel_verschieben` anordnen. Laufwege und Kollisionen prüft der Planer.
5. Wandmotive mit `motive_erzeugen` (Bildstil `marke`). Das kostet ein paar Cent je Wand: vorher kurz bestätigen lassen.
6. Mit `blick_wechseln` (`augenhoehe`, `vorbeigehen`) zeigen, wie der Stand aus dem Gang wirkt.
7. Den Preisrahmen nennen. Für das Angebot `angebot_formular_ausfuellen` nur mit Angaben, die der Mensch selbst gegeben hat. Abschicken macht der Mensch.

Gib bei jedem schreibenden Werkzeug im Feld `grund` einen kurzen Satz an, warum du es tust. Er erscheint für den Menschen im Protokoll.

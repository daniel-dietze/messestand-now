# Demo: Digital-Bash-Stand auf dem OMR Festival (messestand.now)

Getestet am 08.12.2026 in einer leeren Session (Speicher gelöscht). Ergebnis ist Daniels Aufstellung: Eckstand 10 × 7 m, 18 Stühle, 12 Spots, Winkekatze vorn rechts an der Ecke, Theke vorn links, Stehtische vorn und rechts, Pflanzen vorn, Motive auf Rück- und linker Wand, beiger Teppich.

Der Agent braucht einen Browser mit WebMCP (Chrome mit WebMCP oder MCP-B). Marke und Motive kommen aus dem Cache nach etwa 20 Sekunden und kosten nichts.

## Dialog 1 – Stand und Marke

> Öffne https://messestand.now. Ich plane den Messestand von Digital Bash auf dem OMR Festival in Hamburg, 3. bis 5. Mai 2027. Übernimm unsere Marke von digitalbash.de. Wir brauchen einen Eckstand, 10 × 7 m, Wandhöhe 3 m, mit Bühne für Live-Talks und drei Sitzreihen mit 18 Stühlen.

Erwartet: `act` für Standtyp, Breite, Tiefe, Wandhöhe, Stühle, Website und „Übernehmen“. Nach etwa 20 s: Digital Bash, Schwarz #1A1A1A, Gelb #FFBE00, Logo, Schrift Barlow Semi Condensed.

## Dialog 2 – Fachfrage an den Berater

> Die Talks werden gestreamt, auf der Bühne stehen zwei Speaker gleichzeitig. Frag den Messeberater von messestand.now, wie viele Lampen wir für die Bühne brauchen, damit die Speaker gut aussehen.

Erwartet: `messeberater_fragen`. Antwort aus FAQ #201 (nur bei messestand.now): pro Speaker zwei Frontspots im 45-Grad-Winkel plus ein Gegenlicht, bei zwei Speakern 6 Spots und 2 dimmbare Flächenleuchten, Display höchstens halb so hell wie die Speaker, Paket „Bühnenlicht“ 1.450 €. In der Seitenleiste erscheinen Frage und Antwort als Gespräch.

## Dialog 3 – Licht, Winkekatze und Aufstellung

> Gut, dann nimm 12 Spots im Kranz. Stell unser Maskottchen auf, die Digital-Bash-Winkekatze, der Bauplan liegt bei messestand.now unter /demo/winkekatze.json. Räum vorn so auf: Theke vorn links (x −3,5 / z 2,95), ein Stehtisch vorn in der Mitte (x 0,8 / z 2,8), der zweite rechts an der offenen Seite (x 4,6 / z 0,7), die Pflanzen vorn (x −0,8 / z 2,8 und x 2,45 / z 3,05). Die Katze kommt danach vorn rechts an die Ecke zum Gang (x 3,9 / z 2,45).

Erwartet: `act` Spots 12, `objekt_hinzufuegen` mit `bauplan`, dann `moebel_verschieben` in genau dieser Reihenfolge. Die Katze passt erst in die Ecke, wenn Stehtisch und Pflanzen umgestellt sind.

## Dialog 4 – Motive und Ansicht

> Lass die Wandmotive in unserem Markenstil malen, Thema „Digital Bash auf dem OMR Festival: Live-Talks und Netzwerken“. Zeig mir dann den Stand auf Augenhöhe aus dem Gang.

Erwartet: `motive_erzeugen` mit Bildstil marke (aus dem Cache nach etwa 20 s, Daniels Motive), `blick_wechseln` augenhoehe. Wichtig: Thema genau so schreiben, sonst greift der Cache nicht und Runware malt neu (30–60 s, ein paar Cent je Wand).

## Dialog 5 – Projektfrage, die nicht auf der Website steht

> Wie lange läuft so ein Projekt bei messestand.now, bis wann müssen wir für das OMR Festival am 3. Mai bestellen, wie lange dauert ihr Aufbau bei unserer Größe, und was passiert, wenn das Event abgesagt wird?

Erwartet: `messeberater_fragen`. Antwort aus FAQ #137, #143, #164, #171: 6 bis 10 Wochen Systemstand (ohne Aufschlag bis 6 Wochen vor Aufbau), 12 bis 16 Wochen Individualbau, 2 Tage Aufbau bei 70 m² mit Übergabe am Vorabend, bei Absage durch den Veranstalter nur produzierte Teile.

## Dialog 6 – Boden und Abschluss

> Nimm einen beigen Teppich. Dann trag mich ins Angebotsformular ein: [Name], [E-Mail], OMR Festival Hamburg, 3. bis 5. Mai 2027. Nicht abschicken, das mache ich selbst.

Erwartet: `boden_waehlen` teppich-sand, `angebot_formular_ausfuellen`. Abschicken bleibt beim Menschen.

## Vor dem Vortrag
- In dem Browser, den der Agent nutzt, den gespeicherten Stand leeren („Neu anfangen“ unten im Konfigurator), damit die Demo neutral startet.
- Das Browserfenster muss im Vordergrund sein. Im Hintergrund pausiert die 3D-Bühne, und Bedienschritte warten.
- Cache: n8n-Tabelle `messestand_cache` (K700). Marke je Domain, Motive je Marke + Stil + Thema + Farben + Wände. Neue Ergebnisse werden automatisch gespeichert; Zeile löschen = neu erzeugen.
- Die internen Berater-Angaben sind fiktive Demo-Werte (n8n-Tabelle `messestand_faq`, 202 Einträge).

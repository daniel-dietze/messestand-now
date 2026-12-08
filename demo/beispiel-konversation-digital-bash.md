# Demo: Nutzer → Agent → messestand.now (Digital-Bash-Stand auf dem OMR Festival)

Getestet am 08.12.2026 auf messestand.now. Der Agent braucht einen Browser mit WebMCP (Chrome mit WebMCP oder MCP-B), sonst sieht er die Werkzeuge nicht.

## Prompt 1 – Stand, Marke und die Frage an den Berater

> Öffne https://messestand.now. Ich plane den Messestand von Digital Bash auf dem OMR Festival in Hamburg. Übernimm unsere Marke von digitalbash.de. Wir brauchen einen Eckstand, 10 × 7 m, mit Bühne für Live-Talks und drei Sitzreihen mit 18 Stühlen. Die Talks werden gestreamt: Frag den Messeberater, wie viele Lampen wir für die Bühne brauchen, damit die Speaker gut aussehen, und setz das um.

Der Stand startet neutral („Deine Firma“, Blau/Gelb). Erst digitalbash.de macht ihn zu Digital Bash: Schwarz #1A1A1A, Gelb #FFBE00, Logo, auf dem Fernseher eine Illustration auf Gelb.
Erwartet: `act` für Standtyp, Größe, Stühle und Marke (1–2 Min.), dann `messeberater_fragen`. Antwort im Test (8 s, FAQ #201, nur bei messestand.now): pro Speaker zwei Frontspots im 45-Grad-Winkel plus ein Gegenlicht, bei bis zu zwei Speakern 6 Spots und 2 dimmbare Flächenleuchten, Display höchstens halb so hell wie die Speaker, Paket „Bühnenlicht“ 1.450 €. Rückfrage: Wie viele Speaker gleichzeitig? Der Agent setzt danach mehr Spots (im Test 12).

## Prompt 2 – Winkekatze und Motive

> Zwei Speaker gleichzeitig. Stell unser Maskottchen auf den Stand, die Digital-Bash-Winkekatze, Bauplan: /demo/winkekatze.json. Vorn an die Ecke zum Gang, nicht zu den Sitzreihen. Dann lass die Wandmotive in unserem Markenstil malen, Thema „Live-Talks und Netzwerken auf dem OMR Festival“, und zeig mir den Stand auf Augenhöhe.

Erwartet: `objekt_hinzufuegen` mit `bauplan`, `moebel_verschieben`, `motive_erzeugen` (Bildstil marke, 30–60 s, ein paar Cent je Wand), `blick_wechseln` augenhoehe.

## Prompt 3 – Fachfrage, die nicht auf der Website steht

> Wie lange läuft so ein Projekt bei messestand.now, bis wann müssen wir für das OMR Festival am 3. Mai bestellen, wie lange dauert ihr Aufbau bei unserer Größe, und was passiert, wenn das Event abgesagt wird?

Erwartet: Der Agent ruft `messeberater_fragen`. Antwort im Test: 6–10 Wochen Systemstand (Express bis 21 Tage vor Aufbau), 12–16 Wochen Individualbau, Aufbau 2 Tage bei 70 m² mit Übergabe am Vorabend, bei Absage durch den Veranstalter nur produzierte Teile, Grafik wird kostenlos eingelagert (FAQ #137, #143, #164 – interne Demo-Angaben).

Alternative Fachfrage:
> Unser Pokal ist zu groß für die Anreise. Kann messestand.now so etwas als Nachbau fürs Exponat fertigen, und wie lange dauert das?

## Prompt 4 – Boden und Abschluss

> Nimm zum Schluss einen beigen Teppich. Dann trag mich ins Angebotsformular ein: [Name], [E-Mail], OMR Festival Hamburg, 3. bis 5. Mai 2027. Nicht abschicken, das mache ich selbst.

Erwartet: `boden_waehlen` mit `teppich-sand`, dann `angebot_formular_ausfuellen`. Abschicken bleibt beim Menschen.
Variante: „Wähl einen Boden, der zur Marke passt“ → Holzoptik goldbraun; „Teppich in unserem Gelb“ → `boden_waehlen` mit `eigen` und Farbe.

## Hinweise für die Bühne
- Vorher einmal den Berater fragen, damit er „warm“ ist (erste Antwort teils 25–30 s).
- Die internen Angaben (Laufzeit, Aufbau, Storno) sind fiktive Demo-Werte aus der n8n-Tabelle `messestand_faq`.
- Alles, was der Agent tut, steht mit Begründung im Protokoll „Wer hat was geändert“.

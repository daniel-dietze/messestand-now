# Demo: Nutzer → Agent → messestand.now (Digital-Bash-Stand auf dem OMR Festival)

Getestet am 08.12.2026 auf messestand.now. Der Agent braucht einen Browser mit WebMCP (Chrome mit WebMCP oder MCP-B), sonst sieht er die Werkzeuge nicht.

## Prompt 1 – Stand und Berater

> Öffne https://messestand.now. Ich plane den Messestand von Digital Bash auf dem OMR Festival in Hamburg. Übernimm unsere Marke von digitalbash.de. Wir brauchen einen großen Eckstand mit Bühne für Live-Talks und drei Sitzreihen. Frag den Messeberater der Seite, was er zu Größe, Bauweise und Ausstattung empfiehlt. Stell mir seine Rückfragen und schlag mir seine Empfehlungen vor, aber setz nichts davon ohne mein Okay um.

Der Stand startet neutral („Deine Firma“, Blau/Gelb). Erst die Domain macht ihn zu Digital Bash: Farben, Logo, Wandmotive, auf dem Fernseher eine Illustration auf der Kontrastfarbe.

Erwartet: Marke übernehmen (1–2 Min.), Eckstand mit Sitzreihen, `messeberater_fragen` (10–30 s). Im Test empfahl der Berater bei 70 m² Hybrid oder Individualbau, eine Kabine als Lager und mehr Spots; Rückfragen: Budget und Termin, einmalig oder mehrere Messen, Anzahl Personal. Der Agent setzt die Empfehlungen erst nach deinem Okay um.

## Prompt 2 – 3D-Modell: die Digital-Bash-Winkekatze

> Budget etwa 40.000 Euro, das OMR Festival ist vom 3. bis 5. Mai 2027, wir sind vier Leute am Stand, nur diese eine Messe. Stell unser Maskottchen auf den Stand, die Digital-Bash-Winkekatze. Den Bauplan hat messestand.now schon: /demo/winkekatze.json. Sie soll vorn an die Ecke zum Gang, wo sie Aufmerksamkeit bekommt, nicht zu den Sitzreihen. Zeig mir dann den Stand auf Augenhöhe aus dem Gang.

Erwartet: `objekt_hinzufuegen` mit `bauplan: "/demo/winkekatze.json"` (goldene Katze, 2,6 m, Pfote winkt), danach `moebel_verschieben` an die Ecke und `blick_wechseln` augenhoehe. Ist die Ecke durch Laufwege belegt, sucht der Agent den nächsten freien Platz vorn.

## Prompt 3 – Fachfrage, die nicht auf der Website steht

> Wie lange läuft so ein Projekt bei messestand.now, bis wann müssen wir für das OMR Festival am 3. Mai bestellen, wie lange dauert ihr Aufbau bei unserer Größe, und was passiert, wenn das Event abgesagt wird?

Erwartet: Der Agent ruft `messeberater_fragen`. Antwort im Test: 6–10 Wochen Systemstand (Express bis 21 Tage vor Aufbau), 12–16 Wochen Individualbau, Aufbau 2 Tage bei 70 m² mit Übergabe am Vorabend, bei Absage durch den Veranstalter nur produzierte Teile, Grafik wird kostenlos eingelagert (FAQ #137, #143, #164 – interne Demo-Angaben).

Alternative Fachfrage:
> Unser Pokal ist zu groß für die Anreise. Kann messestand.now so etwas als Nachbau fürs Exponat fertigen, und wie lange dauert das?

## Prompt 4 – Boden und Abschluss

> Wähl zum Schluss einen Boden, der zu unserer Marke passt. Dann trag mich ins Angebotsformular ein: [Name], [E-Mail], OMR Festival Hamburg, 3. bis 5. Mai 2027. Nicht abschicken, das mache ich selbst.

Erwartet: `boden_waehlen` mit `holz` (Holzoptik goldbraun, passt zu Gold und Rot der Katze und Marke), dann `angebot_formular_ausfuellen`. Abschicken bleibt beim Menschen.
Variante: „Nimm einen Teppich in unserem Rot“ → `boden_waehlen` mit `eigen` und Farbe.

## Hinweise für die Bühne
- Vorher einmal den Berater fragen, damit er „warm“ ist (erste Antwort teils 25–30 s).
- Die internen Angaben (Laufzeit, Aufbau, Storno) sind fiktive Demo-Werte aus der n8n-Tabelle `messestand_faq`.
- Alles, was der Agent tut, steht mit Begründung im Protokoll „Wer hat was geändert“.

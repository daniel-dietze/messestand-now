# Demo: Nutzer → Agent → messestand.now (Digital Bash)

Getestet am 08.12.2026 auf messestand.now. Der Agent braucht einen Browser mit WebMCP (Chrome mit WebMCP oder MCP-B), sonst sieht er die Werkzeuge nicht.

## Prompt 1 – Stand und Berater

> Öffne https://messestand.now. Ich bin von OnlineMarketing.de und plane einen Messestand für den Digital Bash. Übernimm unsere Marke von onlinemarketing.de. Wir brauchen einen großen Eckstand mit Bühne für Live-Talks und drei Sitzreihen. Frag den Messeberater der Seite, was er zu Größe, Bauweise und Ausstattung empfiehlt, setz um, was zu uns passt, und stell mir seine Rückfragen.

Erwartet: Marke übernehmen (1–2 Min.), Eckstand mit Sitzreihen, `messeberater_fragen` (10–30 s). Im Test empfahl der Berater bei 70 m² Hybrid oder Individualbau, eine Kabine als Lager und mehr Spots; Rückfragen: Budget und Termin, einmalig oder mehrere Messen, Anzahl Personal.

## Prompt 2 – 3D-Modell

> Budget etwa 40.000 Euro, Termin 17. Juni, wir sind vier Leute am Stand, nur diese eine Messe. Wir haben ein Maskottchen als 3D-Modell: https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Fox/glTF-Binary/Fox.glb – stell den Fuchs auf einen kleinen Sockel vorn zum Gang, wo er Aufmerksamkeit bekommt, nicht zu den Sitzreihen. Wenn die Ecke belegt ist, nimm den nächsten freien Platz vorn. Zeig mir dann den Stand auf Augenhöhe aus dem Gang.

Erwartet: `objekt_hinzufuegen` mit GLB (Fuchs läuft animiert), `moebel_verschieben`, `blick_wechseln` augenhoehe. Im Test war die rechte Ecke durch den Zugang zum Vortragsbereich belegt; frei war vorn bei x 2,2 / z 2,8.
Modell: „Fox“ aus den Khronos glTF Sample Assets (CC BY 4.0).

## Prompt 3 – Fachfrage, die nicht auf der Website steht

> Wie lange läuft so ein Projekt bei messestand.now, bis wann müssen wir für den 17. Juni bestellen, wie lange dauert ihr Aufbau bei unserer Größe, und was passiert, wenn das Event abgesagt wird?

Erwartet: Der Agent ruft `messeberater_fragen`. Antwort im Test: 6–10 Wochen Systemstand (Express bis 21 Tage vor Aufbau), 12–16 Wochen Individualbau, Aufbau 2 Tage bei 70 m² mit Übergabe am Vorabend, bei Absage durch den Veranstalter nur produzierte Teile, Grafik wird kostenlos eingelagert (FAQ #137, #143, #164 – interne Demo-Angaben).

Alternative Fachfrage:
> Unser Pokal ist zu groß für die Anreise. Kann messestand.now so etwas als Nachbau fürs Exponat fertigen, und wie lange dauert das?

## Prompt 4 – Abschluss

> Gut. Trag mich ins Angebotsformular ein: [Name], [E-Mail], Digital Bash, 17. Juni. Nicht abschicken, das mache ich selbst.

Erwartet: `angebot_formular_ausfuellen`, die Seite scrollt zum Formular, Abschicken bleibt beim Menschen.

## Hinweise für die Bühne
- Vorher einmal den Berater fragen, damit er „warm“ ist (erste Antwort teils 25–30 s).
- Die internen Angaben (Laufzeit, Aufbau, Storno) sind fiktive Demo-Werte aus der n8n-Tabelle `messestand_faq`.
- Alles, was der Agent tut, steht mit Begründung im Protokoll „Wer hat was geändert“.

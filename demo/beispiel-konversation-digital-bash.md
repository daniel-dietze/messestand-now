# Demo: Nutzer → Agent → messestand.now (Digital Bash)

Getestet am 08.12.2026 auf messestand.now. Der Agent braucht einen Browser mit WebMCP (Chrome mit WebMCP oder MCP-B), sonst sieht er die Werkzeuge nicht.

## Prompt 1 – Stand und Berater

> Öffne https://messestand.now. Ich bin von OnlineMarketing.de und plane einen Messestand für den Digital Bash. Übernimm unsere Marke von onlinemarketing.de. Wir brauchen einen großen Eckstand mit Bühne für Live-Talks und drei Sitzreihen. Frag den Messeberater der Seite, was er zu Größe, Bauweise und Ausstattung empfiehlt. Stell mir seine Rückfragen und schlag mir seine Empfehlungen vor, aber setz nichts davon ohne mein Okay um.

Erwartet: Marke übernehmen (1–2 Min.), Eckstand mit Sitzreihen, `messeberater_fragen` (10–30 s). Im Test empfahl der Berater bei 70 m² Hybrid oder Individualbau, eine Kabine als Lager und mehr Spots; Rückfragen: Budget und Termin, einmalig oder mehrere Messen, Anzahl Personal. Der Agent setzt die Empfehlungen erst nach deinem Okay um.

## Prompt 2 – 3D-Modell: die Digital-Bash-Winkekatze

> Budget etwa 40.000 Euro, Termin 17. Juni, wir sind vier Leute am Stand, nur diese eine Messe. Die Kabine brauchen wir nicht. Stell unser Maskottchen auf den Stand: die Digital-Bash-Katze, eine goldene Winkekatze, etwa 1,6 m hoch, mit einem Arm, der winkt. Bau sie aus einfachen Formen, wenn du kein Modell hast. Sie soll vorn an die Ecke zum Gang, wo sie Aufmerksamkeit bekommt, nicht zu den Sitzreihen. Zeig mir dann den Stand auf Augenhöhe aus dem Gang.

Erwartet: `objekt_hinzufuegen` mit Formen (Körper, Kopf, Ohren, Augen, Pfote) und einer Pendelbewegung für den Arm, dann `moebel_verschieben` und `blick_wechseln` augenhoehe. Ist die Ecke durch Laufwege belegt, sucht der Agent den nächsten freien Platz vorn.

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

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Cancel01Icon, Robot01Icon, UserIcon } from "@hugeicons/core-free-icons"
import { Button } from "@ui-sdk/react/button"
import { Field, FieldLabel } from "@ui-sdk/react/field"
import { Input } from "@ui-sdk/react/input"
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from "@ui-sdk/react/accordion"
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Configurator } from "./Configurator"
import { START, STANDTYPEN, type StandConfig } from "./config"
import { AFA_JAHRE, euro, finanzierung, positionen, preisrahmen } from "./pricing"
import { abonniereProtokoll, agent, type Eintrag } from "./agent"
import type { Blick, Szene, Verschieben } from "./Booth3D"
import { plane, pruefeVerschiebung, type Layout } from "./layout"
import { LEERE_MARKE, ladeGoogleSchrift, type MarkenInfo } from "./dienste"
import { registriereStandWerkzeuge } from "./webmcp"
import { webmcpBereit } from "./webmcp-laden"
import { bruecke } from "./bruecke"
import { ladeStand, loescheStand, speichereStand } from "./speicher"
import { zuruecksetzen } from "./schritte"
import { registriereSchrift } from "./schrift"

const Booth3D = lazy(() => import("./Booth3D").then((m) => ({ default: m.Booth3D })))

/** Hier später den n8n-Webhook eintragen. Solange leer, wird nichts verschickt. */
const ANFRAGE_WEBHOOK = ""

type Variante = "a" | "b" | "c"
const BLICKE: { value: Blick; label: string }[] = [
  { value: "ueberblick", label: "Überblick" },
  { value: "augenhoehe", label: "Augenhöhe" },
  { value: "vorbeigehen", label: "Vorbeigehen" },
]

const VARIANTEN: { value: Variante; label: string; szene: Szene }[] = [
  {
    value: "a",
    label: "Hallenlicht",
    szene: { bg: "#E6E9ED", halle: "#E1E5E9", gang: "#D6DBE0", gridCell: "#CBD1D7", gridSection: "#B4BBC2", hemi: 1.1, nacht: false },
  },
  {
    value: "b",
    label: "Nachtaufbau",
    szene: { bg: "#0B0E13", halle: "#10141A", gang: "#151A21", gridCell: "#1B222C", gridSection: "#26314A", hemi: 0.75, nacht: true },
  },
  {
    value: "c",
    label: "Kobalt",
    szene: { bg: "#2233D0", halle: "#2536D3", gang: "#3042DA", gridCell: "#3546DC", gridSection: "#4E5EE4", hemi: 1.05, nacht: false },
  },
]

function ladeVariante(): Variante {
  try {
    const v = localStorage.getItem("messestand-variante")
    if (v === "a" || v === "b" || v === "c") return v
  } catch {
    /* ohne Speicher geht es auch */
  }
  return "b"
}

function Kopf({ kiOffen, toggleKi }: { kiOffen: boolean; toggleKi: () => void }) {
  return (
    <header className="kopf">
      <a href="#" className="marke" aria-label="messestand.now Startseite">
        messestand<span className="marke-now">.now</span>
      </a>
      <nav className="flex items-center gap-6 text-[15px]" aria-label="Hauptnavigation">
        <a href="#angebot" className="navlink hidden md:inline">Angebot</a>
        <a href="#ablauf" className="navlink hidden md:inline">Ablauf</a>
        <a href="#fragen" className="navlink hidden md:inline">Fragen</a>
        <button type="button" className="ki-knopf" aria-expanded={kiOffen} aria-controls="ki-sidebar" onClick={toggleKi}>
          <span className="ki-punkt" aria-hidden="true" />
          <HugeiconsIcon icon={Robot01Icon} size={17} strokeWidth={1.8} />
          <span>KI<span className="ki-knopf-rest">-Assistent</span></span>
        </button>
      </nav>
    </header>
  )
}

const VORFUEHRUNG: { ref: string; action: string; args: unknown[] }[][] = [
  [{ ref: "Firmenname auf der Wand", action: "setValue", args: ["Nordlicht Robotics"] }],
  [{ ref: "Standtyp", action: "setValue", args: ["kopf"] }],
  [{ ref: "Breite", action: "setValue", args: [9] }],
  [{ ref: "Tiefe", action: "setValue", args: [6] }],
  [{ ref: "Primärfarbe", action: "setValue", args: ["#E8604C"] }],
  [{ ref: "Sekundärfarbe", action: "setValue", args: ["#1F2A44"] }],
  [{ ref: "Großbild", action: "setValue", args: ["beamer"] }],
  [{ ref: "Theken", action: "setValue", args: [2] }],
  [{ ref: "Stehtische", action: "setValue", args: [3] }],
  [{ ref: "Stühle", action: "setValue", args: [8] }],
  [{ ref: "Spots im Kranz", action: "setValue", args: [10] }],
]

function KiSidebar({ offen, schliessen }: { offen: boolean; schliessen: () => void }) {
  const [log, setLog] = useState<Eintrag[]>([])
  const [laeuft, setLaeuft] = useState(false)
  useEffect(() => abonniereProtokoll(setLog), [])

  const vorfuehren = useCallback(async () => {
    setLaeuft(true)
    if (window.matchMedia("(max-width: 900px)").matches) schliessen()
    for (const steps of VORFUEHRUNG) {
      await agent.act({ steps })
      await new Promise((r) => setTimeout(r, 600))
    }
    setLaeuft(false)
  }, [schliessen])

  const mensch = log.filter((e) => e.wer === "mensch").length
  const ki = log.filter((e) => e.wer === "agent").length

  return (
    <aside id="ki-sidebar" className="ki" data-offen={offen || undefined} aria-label="KI-Assistent" inert={!offen}>
      <div className="ki-inhalt">
        <div className="flex items-start justify-between gap-3">
          <h2 className="ki-titel">KI-Assistent</h2>
          <button type="button" className="ki-zu" onClick={schliessen} aria-label="KI-Assistent ausblenden">
            <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={1.8} />
          </button>
        </div>
        <p className="ki-text">
          Diese Seite bietet Assistenten wie ChatGPT eigene Werkzeuge an. Der Assistent liest, was es gibt, und stellt den
          Stand direkt ein. Den Preis rechnet die Seite. Abschicken kannst nur du.
        </p>
        <blockquote className="ki-prompt">
          „Plan mir einen Kopfstand, 9 × 6 m, mit Beamer, zwei Theken, drei Stehtischen, acht Stühlen für Vorträge und zehn Spots. In Koralle und Nachtblau,
          für Nordlicht Robotics.“
        </blockquote>
        <Button className="knopf knopf-akzent w-full" onClick={vorfuehren} disabled={laeuft}>
          {laeuft ? "Assistent plant gerade" : "Assistent vorführen"}
        </Button>
        <p className="ki-klein">Nutzt dieselben Werkzeuge, die ChatGPT über WebMCP bekommt.</p>

        <div className="protokoll-kopf">
          <p>Wer hat was geändert</p>
          <p className="zahl flex gap-1.5">
            <span className="tag tag-mensch">Mensch {mensch}</span>
            <span className="tag tag-agent">Agent {ki}</span>
          </p>
        </div>
        <ol className="protokoll-liste" aria-live="polite">
          {log.length === 0 && <li className="protokoll-leer">Stell etwas am Stand um oder lass den Assistenten planen.</li>}
          <AnimatePresence initial={false}>
            {log.map((e) => (
              <motion.li
                key={e.id}
                className="protokoll-zeile"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
              >
                <span className={`tag ${e.wer === "agent" ? "tag-agent" : "tag-mensch"}`}>
                  <HugeiconsIcon icon={e.wer === "agent" ? Robot01Icon : UserIcon} size={13} strokeWidth={1.8} />
                  {e.wer === "agent" ? "Agent" : "Mensch"}
                </span>
                <span className="protokoll-was">
                  {e.was}
                  {e.warum && <span className="protokoll-warum">„{e.warum}“</span>}
                  {e.weg === "webmcp" && <span className="protokoll-weg">über WebMCP</span>}
                </span>
                <time className="zahl protokoll-zeit">
                  {e.zeit.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </time>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      </div>
    </aside>
  )
}

function PreisBox({ c }: { c: StandConfig }) {
  const p = preisrahmen(c)
  const f = finanzierung(p.von)
  return (
    <div className="preis" aria-live="polite">
      <div className="preis-text">
        <p className="preis-label">Preisrahmen Standbau</p>
        <p className="zahl preis-wert">
          {euro(p.von)} <span className="preis-bis">bis</span> {euro(p.bis)}
        </p>
        <p className="preis-finanz">
          oder ab <strong className="zahl">{euro(f.rate)}</strong> im Monat finanzieren
          <span
            className="preis-info"
            tabIndex={0}
            role="note"
            aria-label={`Beispielrechnung: ${f.monate} Monate Laufzeit wie die Abschreibung eines Messestands (${AFA_JAHRE} Jahre laut AfA-Tabelle), ${String(f.zins * 100).replace(".", ",")} % Sollzins, auf Basis der unteren Preisgrenze. Kein Finanzierungsangebot. Abschreibung rund ${euro(f.afaProJahr)} pro Jahr.`}
            title={`Beispielrechnung: ${f.monate} Monate Laufzeit wie die Abschreibung eines Messestands (${AFA_JAHRE} Jahre laut AfA-Tabelle), ${String(f.zins * 100).replace(".", ",")} % Sollzins, auf Basis der unteren Preisgrenze. Kein Finanzierungsangebot. Abschreibung rund ${euro(f.afaProJahr)} pro Jahr.`}
          >
            i
          </span>
        </p>
      </div>
      <a href="#angebot" className="knopf knopf-akzent">
        Angebot anfordern
      </a>
    </div>
  )
}

/** Zeigt, was nicht auf die Fläche passt, und bietet das automatische Anordnen an */
function GrundrissHinweis({ l, c, set, meldung }: { l: Layout; c: StandConfig; set: <K extends keyof StandConfig>(k: K, v: StandConfig[K]) => void; meldung: string }) {
  const vonHand = Object.keys(c.verschoben ?? {}).length
  if (!l.versteckt.length && !vonHand && !meldung) return null
  return (
    <div className="grundriss-hinweis" role="status">
      {meldung && <p>{meldung}</p>}
      {l.versteckt.length > 0 && <p>Passt gerade nicht auf die Fläche: {l.versteckt.map((v) => v.name).join(", ")}.</p>}
      {vonHand > 0 && (
        <button type="button" className="knopf-text" onClick={() => set("verschoben", {})}>
          Automatisch anordnen
        </button>
      )}
    </div>
  )
}

function Hero({
  c,
  set,
  l,
  v,
  meldung,
  marke,
  setMarke,
  kiOffen,
  setKiOffen,
  variante,
  setVariante,
  neu,
}: {
  c: StandConfig
  set: <K extends keyof StandConfig>(k: K, v: StandConfig[K]) => void
  l: Layout
  v: Verschieben
  meldung: string
  marke: MarkenInfo
  setMarke: (m: MarkenInfo) => void
  kiOffen: boolean
  setKiOffen: (v: boolean) => void
  variante: Variante
  setVariante: (v: Variante) => void
  neu: () => void
}) {
  const reduce = useReducedMotion()
  const szene = VARIANTEN.find((v) => v.value === variante)!.szene
  const [blick, setBlick] = useState<Blick>("ueberblick")
  // 3D erst nach dem ersten Bild laden, damit Text und Konfigurator sofort stehen
  const [dreiD, setDreiD] = useState(false)
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setDreiD(true), { timeout: 1200 })
      return () => w.cancelIdleCallback?.(id)
    }
    const t = window.setTimeout(() => setDreiD(true), 300)
    return () => window.clearTimeout(t)
  }, [])
  useEffect(() => {
    bruecke.blick = setBlick
    return () => {
      bruecke.blick = undefined
    }
  }, [])
  return (
    <section className="hero" data-ki={kiOffen || undefined} data-blick={blick} aria-label="Konfigurator">
      <KiSidebar offen={kiOffen} schliessen={() => setKiOffen(false)} />
      <div className="buehne">
        <Suspense fallback={<div className="h-full w-full" />}>
          {dreiD && <Booth3D c={c} szene={szene} l={l} v={v} blick={blick} />}
        </Suspense>
        <motion.div
          className="hero-text"
          initial={reduce ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1], delay: 0.2 }}
        >
          <h1 className="hero-titel">Plan deinen Messestand in 3D.</h1>
          <p className="hero-sub">
            Mit deinem Logo, deinen Farben und deinen Motiven. Der Preisrahmen rechnet live mit, das Angebot kommt per E-Mail.
          </p>
        </motion.div>
        {!kiOffen && (
          <button type="button" className="ki-lasche" onClick={() => setKiOffen(true)} aria-controls="ki-sidebar" aria-expanded={false}>
            <HugeiconsIcon icon={Robot01Icon} size={16} strokeWidth={1.8} />
            KI-Assistent
          </button>
        )}
        <div className="buehne-unten">
          <GrundrissHinweis l={l} c={c} set={set} meldung={meldung} />
          <div className="buehne-fuss">
          <SegmentedControl
            aria-label="Design-Variante"
            value={variante}
            onValueChange={(v) => v && setVariante(v as Variante)}
            className="segmente varianten"
          >
            <SegmentedControlIndicator className="segmente-indikator" />
            {VARIANTEN.map((v) => (
              <SegmentedControlItem key={v.value} value={v.value} className="segment">
                {v.value.toUpperCase()}<span className="v-name"> {v.label}</span>
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          <SegmentedControl
            aria-label="Blickwinkel"
            value={blick}
            onValueChange={(b) => b && setBlick(b as Blick)}
            className="segmente varianten"
          >
            <SegmentedControlIndicator className="segmente-indikator" />
            {BLICKE.map((b) => (
              <SegmentedControlItem key={b.value} value={b.value} className="segment">
                {b.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          <p className="buehne-hinweis">
            {blick === "ueberblick"
              ? "Ziehen zum Drehen · Möbel ziehen zum Verschieben, Doppelklick dreht"
              : blick === "augenhoehe"
                ? "So sieht dein Stand aus dem Gang aus, auf 1,65 m Augenhöhe"
                : "Du gehst als Besucher am Stand vorbei"}
          </p>
          </div>
        </div>
      </div>
      <aside className="panel" aria-label="Stand zusammenstellen">
        <div className="panel-scroll">
          <Configurator c={c} set={set} marke={marke} setMarke={setMarke} neu={neu} />
        </div>
        <PreisBox c={c} />
      </aside>
    </section>
  )
}

function Angebot({ c }: { c: StandConfig }) {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [messe, setMesse] = useState("")
  const [status, setStatus] = useState<"offen" | "vorschau" | "gesendet" | "fehler">("offen")
  const [fehler, setFehler] = useState("")
  const p = preisrahmen(c)
  const typ = STANDTYPEN.find((s) => s.value === c.typ)!.label
  // Die KI des Besuchers kann das Formular ausfüllen, abschicken bleibt beim Menschen
  useEffect(() => {
    bruecke.formular = (d) => {
      if (typeof d.name === "string") setName(d.name.slice(0, 120))
      if (typeof d.email === "string") setEmail(d.email.slice(0, 160))
      if (typeof d.messe === "string") setMesse(d.messe.slice(0, 160))
      setStatus("offen")
      setFehler("")
      document.getElementById("angebot")?.scrollIntoView({ behavior: "smooth", block: "start" })
    }
    return () => {
      bruecke.formular = undefined
    }
  }, [])

  async function absenden() {
    if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) {
      setFehler("Bitte trag deinen Namen und eine gültige E-Mail-Adresse ein.")
      return
    }
    setFehler("")
    if (!ANFRAGE_WEBHOOK) {
      setStatus("vorschau")
      return
    }
    try {
      const r = await fetch(ANFRAGE_WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, messe, stand: { ...c, logo: !!c.logo, motivRueck: !!c.motivRueck, motivLinks: !!c.motivLinks, motivRechts: !!c.motivRechts }, preisrahmen: p }),
      })
      setStatus(r.ok ? "gesendet" : "fehler")
    } catch {
      setStatus("fehler")
    }
  }

  return (
    <section id="angebot" className="abschnitt">
      <div className="raster">
        <div>
          <h2 className="titel-2">Dein Angebot</h2>
          <p className="fliess mt-4">
            Das bekommst du per E-Mail: jede Position mit Preis, einen Grundriss und die 3D-Ansicht deines Stands. Die
            Standmiete beim Veranstalter ist nicht enthalten.
          </p>
          <div className="beleg mt-8" aria-label="Zusammenfassung deines Stands">
            <div className="beleg-kopf">
              <span className="beleg-farben" aria-hidden="true">
                <span style={{ background: c.farbe1 }} />
                <span style={{ background: c.farbe2 }} />
              </span>
              <p>
                {typ}stand, {c.breite} × {c.tiefe} m{c.firma.trim() ? `, ${c.firma.trim()}` : ""}
              </p>
            </div>
            <ul>
              {positionen(c).map((pos) => (
                <li key={pos.label} className="beleg-zeile">
                  <span>{pos.label}</span>
                  <span className="zahl">{euro(pos.betrag)}</span>
                </li>
              ))}
            </ul>
            <p className="beleg-summe">
              <span>Preisrahmen</span>
              <span className="zahl">
                {euro(p.von)} bis {euro(p.bis)}
              </span>
            </p>
            <p className="beleg-fuss">Demo-Preise. Das Angebot rechnet mit deiner Messe und deinem Termin.</p>
          </div>
        </div>

        <form className="formular" onSubmit={(e) => e.preventDefault()} noValidate toolname="angebot_anfordern" tooldescription="Ausführliches Angebot für den konfigurierten Messestand anfordern. Name, E-Mail und Messe nur mit Angaben eintragen, die der Mensch selbst gegeben hat. Abschicken macht der Mensch.">
          {status === "offen" || status === "fehler" ? (
            <>
              <Field className="flex flex-col gap-2">
                <FieldLabel className="feld-label">Dein Name</FieldLabel>
                <Input value={name} onValueChange={setName} autoComplete="name" className="textfeld" name="name" toolparamdescription="Vor- und Nachname" />
              </Field>
              <Field className="flex flex-col gap-2">
                <FieldLabel className="feld-label">E-Mail für das Angebot</FieldLabel>
                <Input type="email" value={email} onValueChange={setEmail} autoComplete="email" className="textfeld" name="email" toolparamdescription="E-Mail-Adresse für das Angebot" />
              </Field>
              <Field className="flex flex-col gap-2">
                <FieldLabel className="feld-label">Messe und Termin, falls schon klar</FieldLabel>
                <Input value={messe} onValueChange={setMesse} placeholder="z. B. Hannover Messe, April" className="textfeld" name="messe" toolparamdescription="Messe und Termin, z. B. Hannover Messe, April" />
              </Field>
              {fehler && <p className="feld-fehler" role="alert">{fehler}</p>}
              {status === "fehler" && (
                <p className="feld-fehler" role="alert">
                  Die Anfrage ist nicht angekommen. Prüf deine Verbindung und versuch es noch einmal.
                </p>
              )}
              <Button
                className="knopf knopf-akzent mt-2 w-full"
                onClick={absenden}
                data-agent-confirm="Schickt die Anfrage mit deinem Namen und deiner E-Mail-Adresse an messestand.now"
              >
                Angebot anfordern
              </Button>
              <p className="feld-hint">Wir nutzen deine Angaben nur für dieses Angebot. Du bekommst keinen Newsletter.</p>
            </>
          ) : status === "vorschau" ? (
            <div role="status" className="flex flex-col gap-3">
              <h3 className="titel-3">Fast geschafft</h3>
              <p className="fliess">Das ist eine Vorschau. Der Versand ist noch nicht angeschlossen, deshalb wurde nichts verschickt.</p>
              <button type="button" className="knopf knopf-leise self-start" onClick={() => setStatus("offen")}>
                Zurück zum Formular
              </button>
            </div>
          ) : (
            <div role="status" className="flex flex-col gap-3">
              <h3 className="titel-3">Angebot angefordert</h3>
              <p className="fliess">Du bekommst es in den nächsten Minuten an {email}.</p>
            </div>
          )}
        </form>
      </div>
    </section>
  )
}

function Ablauf() {
  const schritte = [
    { t: "Stand zusammenstellen", d: "Fläche, Marke, Motive, Medien und Möbel. Der Preisrahmen rechnet live mit." },
    { t: "Angebot im Postfach", d: "Mit allen Positionen, Grundriss und 3D-Ansicht. Ohne Anruf, ohne Wartezeit." },
    { t: "Abstimmen und aufbauen", d: "Du gibst frei, wir planen Druck, Logistik und Aufbau bis zur Eröffnung." },
  ]
  return (
    <section id="ablauf" className="abschnitt">
      <h2 className="titel-2">Ablauf</h2>
      <ol className="ablauf">
        {schritte.map((s, i) => (
          <li key={s.t} className="ablauf-schritt">
            <span className="ablauf-nr zahl" aria-hidden="true">{i + 1}</span>
            <h3 className="titel-3">{s.t}</h3>
            <p className="fliess">{s.d}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Fragen() {
  const fragen = [
    { q: "Ist die Standmiete enthalten?", a: "Nein. Der Preisrahmen gilt für Standbau, Ausstattung, Grafik, Medien und Licht. Die Fläche mietest du beim Veranstalter." },
    { q: "Wie genau ist der Preisrahmen?", a: "Er zeigt die Größenordnung. Das Angebot rechnet mit deiner Messe, deinem Termin und deinen Druckdaten. Auf dieser Demo sind alle Preise Beispielwerte." },
    { q: "Was passiert mit meinem Logo und meinen Motiven?", a: "Sie bleiben in deinem Browser, solange du planst. Erst wenn du das Angebot anforderst, gehen sie mit." },
    { q: "Welche Assistenten können die Seite bedienen?", a: "Alle, die WebMCP unterstützen, etwa der Browser in der ChatGPT-Desktop-App. Andere Assistenten bedienen die Seite wie ein Mensch, nur langsamer." },
  ]
  return (
    <section id="fragen" className="abschnitt">
      <h2 className="titel-2">Fragen</h2>
      <Accordion className="fragen">
        {fragen.map((f) => (
          <AccordionItem key={f.q} value={f.q} className="frage">
            <AccordionHeader>
              <AccordionTrigger className="frage-trigger">
                {f.q}
                <svg viewBox="0 0 16 16" aria-hidden="true" className="frage-icon"><path d="M4 6l4 4 4-4" /></svg>
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel className="frage-panel">
              <p className="fliess pb-5">{f.a}</p>
            </AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}

export function App() {
  const [c, setC] = useState<StandConfig>(START)
  const [kiOffen, setKiOffen] = useState(false)
  const [variante, setVarianteState] = useState<Variante>(ladeVariante)
  const set = useCallback(<K extends keyof StandConfig>(k: K, v: StandConfig[K]) => {
    setC((alt) => ({ ...alt, [k]: v }))
  }, [])
  const setVariante = (v: Variante) => {
    setVarianteState(v)
    try {
      localStorage.setItem("messestand-variante", v)
    } catch {
      /* egal */
    }
  }
  useEffect(() => {
    document.documentElement.dataset.variante = variante
  }, [variante])

  // Grundriss: der Planer stellt alles kollisionsfrei auf
  const l = useMemo(() => plane(c), [c])
  const [marke, setMarke] = useState<MarkenInfo>(LEERE_MARKE)
  const markeRef = useRef(marke)
  markeRef.current = marke
  const [meldung, setMeldung] = useState("")
  const cRef = useRef(c)
  cRef.current = c
  const melde = useCallback((text: string) => {
    setMeldung(text)
    window.setTimeout(() => setMeldung((m) => (m === text ? "" : m)), Math.min(12000, 3000 + text.length * 40))
  }, [])
  const verschieben = useMemo<Verschieben>(
    () => ({
      pruefe: (id, x, z, rot) => pruefeVerschiebung(cRef.current, id, x, z, rot).ok,
      setze: (id, x, z, rot) => {
        const r = pruefeVerschiebung(cRef.current, id, x, z, rot)
        const name = plane(cRef.current).teile.find((p) => p.id === id)?.name ?? "Das Teil"
        if (!r.ok) {
          melde(`${name} passt dort nicht hin: es stößt an etwas oder versperrt einen Laufweg.`)
          return
        }
        setC((alt) => ({ ...alt, verschoben: { ...alt.verschoben, [id]: { x, z, rot } } }))
      },
    }),
    [melde],
  )
  // Stand im Browser speichern und beim Laden zurückholen
  const [geladen, setGeladen] = useState(false)
  useEffect(() => {
    let ab = false
    ladeStand().then(async (s) => {
      if (ab) return
      if (s) {
        const neuC = { ...START, ...s.c }
        try {
          if (neuC.schrift && neuC.schriftDatei) await registriereSchrift(neuC.schrift, neuC.schriftDatei)
          else if (neuC.schrift && neuC.schriftName?.endsWith("(Google Fonts)")) await ladeGoogleSchrift(neuC.schrift)
        } catch {
          /* Schrift fehlt, dann Standardschrift */
        }
        if (ab) return
        setC(neuC)
        setMarke({ ...LEERE_MARKE, ...s.marke })
        if (JSON.stringify(neuC) !== JSON.stringify(START)) melde("Dein Stand von zuletzt ist wieder da. Neu anfangen kannst du unten im Konfigurator.")
      }
      setGeladen(true)
    })
    return () => {
      ab = true
    }
  }, [melde])
  useEffect(() => {
    if (geladen) speichereStand(c, marke)
  }, [c, marke, geladen])
  const neu = useCallback(() => {
    loescheStand()
    zuruecksetzen()
    setC(START)
    setMarke(LEERE_MARKE)
    melde("Stand gelöscht. Du fängst neu an.")
  }, [melde])

  // Zusätzliche WebMCP-Werkzeuge für die KI des Besuchers
  useEffect(() => {
    let aufraeumen: (() => void) | undefined
    let vorbei = false
    webmcpBereit.then(() => {
      if (vorbei) return
      aufraeumen = registriereStandWerkzeuge({
        lies: () => cRef.current,
        aendere: (f) =>
          setC((alt) => {
            const neu = f(alt)
            cRef.current = neu
            return neu
          }),
        marke: (f) =>
          setMarke((m) => {
            const neu = f(m)
            markeRef.current = neu
            return neu
          }),
        liesMarke: () => markeRef.current,
        melde,
      })
    })
    return () => {
      vorbei = true
      aufraeumen?.()
    }
  }, [melde])

  return (
    <>
      <Kopf kiOffen={kiOffen} toggleKi={() => setKiOffen((o) => !o)} />
      <main>
        <Hero c={c} set={set} l={l} v={verschieben} meldung={meldung} marke={marke} setMarke={setMarke} kiOffen={kiOffen} setKiOffen={setKiOffen} variante={variante} setVariante={setVariante} neu={neu} />
        <Angebot c={c} />
        <Ablauf />
        <Fragen />
      </main>
      <footer className="fuss">
        <p>
          messestand.now ist eine Demo von <a href="https://digitalwert.de" className="underline">digitalwert</a> für
          plygrnd.dev. Alle Preise sind Beispielwerte.
        </p>
      </footer>
    </>
  )
}

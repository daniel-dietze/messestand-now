import { useEffect, useRef, useState, type ReactNode } from "react"
import { Button } from "@ui-sdk/react/button"
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from "@ui-sdk/react/accordion"
import { Field, FieldDescription, FieldLabel } from "@ui-sdk/react/field"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control"
import { Slider, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from "@ui-sdk/react/slider"
import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from "@ui-sdk/react/number-input"
import { Switch, SwitchThumb } from "@ui-sdk/react/switch"
import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import { Input } from "@ui-sdk/react/input"
import { FileInput, FileInputDropzone, FileInputTrigger } from "@ui-sdk/react/file-input"
import {
  BILDSTILE,
  BOEDEN,
  WAND_NAME,
  motivFeld,
  wandListe,
  GROSSBILD,
  GROSSBILD_POS,
  HOEHEN,
  PALETTEN,
  STANDTYPEN,
  istHex,
  waende,
  type Bildstil,
  type Boden,
  type WandId,
  type Grossbild,
  type GrossbildPos,
  type Hoehe,
  type StandConfig,
  type StandTyp,
} from "./config"
import { ladeSchrift } from "./schrift"
import { preisrahmen } from "./pricing"
import { SCHRITTE, oeffne, useSchritte, type SchrittId } from "./schritte"
import { ladeGoogleSchrift, markeLesen, motiveErzeugen, type MarkenInfo } from "./dienste"

type Set = <K extends keyof StandConfig>(key: K, value: StandConfig[K]) => void

const euro = (n: number) => `${n.toLocaleString("de-DE")} €`

/** Ein Schritt des Konfigurators. Läuft über das Accordion des UI SDK, damit Assistenten zugeklappte Schritte selbst öffnen können. */
function Schritt({ id, nr, zus, children }: { id: SchrittId; nr: number; zus: string; children: ReactNode }) {
  const st = useSchritte()
  const offen = st.offen === id
  const titel = SCHRITTE.find((s) => s.id === id)!.titel
  const notiz = st.notiz?.schritt === id ? st.notiz : null
  const box = useRef<HTMLDivElement>(null)
  // Wenn der Agent hier arbeitet, den Schritt ins Blickfeld holen und das Feld kurz markieren
  useEffect(() => {
    if (!notiz) return
    const raf = requestAnimationFrame(() => box.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }))
    const label = notiz.feld ? [...(box.current?.querySelectorAll("label, .feld-label") ?? [])].find((l) => l.textContent?.trim() === notiz.feld) : null
    const feld = label?.parentElement
    feld?.classList.add("agent-markiert")
    const t = window.setTimeout(() => feld?.classList.remove("agent-markiert"), 3500)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(t)
      feld?.classList.remove("agent-markiert")
    }
  }, [notiz])
  return (
    <AccordionItem value={id} className="schritt" ref={box}>
      <AccordionHeader className="schritt-h" render={<h2 />}>
        <AccordionTrigger className="schritt-kopf">
          <span className="schritt-nr" aria-hidden="true">
            {nr}
          </span>
          <span className="schritt-titel">{titel}</span>
          {st.agentWar[id] && (
            <span className="schritt-ki" title="Vom Agenten bearbeitet">
              KI
            </span>
          )}
          <span className="schritt-zus">{offen ? "" : zus}</span>
        </AccordionTrigger>
      </AccordionHeader>
      <AccordionPanel className="schritt-panel" keepMounted>
        <div className="flex flex-col gap-4 pb-5">
          {notiz && (
            <div className="agent-notiz" role="status">
              <span className="agent-notiz-ki" aria-hidden="true">
                KI
              </span>
              <div>
                <p className="m-0">{notiz.warum ?? notiz.was}</p>
                <p className="agent-notiz-was">{notiz.warum ? `${notiz.was} · ` : ""}Agent</p>
              </div>
            </div>
          )}
          {children}
        </div>
      </AccordionPanel>
    </AccordionItem>
  )
}

function Segmente<T extends string>({
  label,
  value,
  items,
  onChange,
}: {
  label: string
  value: T
  items: { value: T; label: string; hint?: string }[]
  onChange: (v: T) => void
}) {
  return (
    <Field className="flex flex-col gap-2">
      <FieldLabel className="feld-label">{label}</FieldLabel>
      <SegmentedControl value={value} onValueChange={(v) => v && onChange(v as T)} className="segmente">
        <SegmentedControlIndicator className="segmente-indikator" />
        {items.map((i) => (
          <SegmentedControlItem key={i.value} value={i.value} className="segment" title={i.hint}>
            {i.label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </Field>
  )
}

function Regler({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <Field className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <FieldLabel className="feld-label">{label}</FieldLabel>
        <output className="zahl feld-wert">{value} m</output>
      </div>
      <Slider value={value} min={min} max={max} step={1} onValueChange={(v) => onChange(v as number)}>
        <SliderControl className="regler">
          <SliderTrack className="regler-spur">
            <SliderIndicator className="regler-fuellung" />
            <SliderThumb className="regler-knopf" />
          </SliderTrack>
        </SliderControl>
      </Slider>
    </Field>
  )
}

function Anzahl({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <Field className="flex items-center justify-between gap-4">
      <FieldLabel className="feld-label">{label}</FieldLabel>
      <NumberInput value={value} min={0} max={max} step={1} onValueChange={(v) => onChange(v ?? 0)}>
        <NumberInputGroup className="anzahl">
          <NumberInputDecrement aria-label={`${label} weniger`} className="anzahl-knopf">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8" /></svg>
          </NumberInputDecrement>
          <NumberInputControl className="anzahl-feld zahl" />
          <NumberInputIncrement aria-label={`${label} mehr`} className="anzahl-knopf">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8M8 4v8" /></svg>
          </NumberInputIncrement>
        </NumberInputGroup>
      </NumberInput>
    </Field>
  )
}

function Schalter({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <Field className="flex items-center justify-between gap-4">
      <div className="flex flex-col">
        <FieldLabel className="feld-label">{label}</FieldLabel>
        {hint && <FieldDescription className="feld-hint">{hint}</FieldDescription>}
      </div>
      <Switch checked={checked} onCheckedChange={(v) => onChange(v)} className="schalter">
        <SwitchThumb className="schalter-knopf" />
      </Switch>
    </Field>
  )
}

/** Datei hochladen, Vorschau zeigen, wieder entfernen. Alles bleibt im Browser. */
function Upload({
  label,
  hint,
  accept,
  wert,
  vorschau,
  onDatei,
  onEntfernen,
}: {
  label: string
  hint: string
  accept: string[]
  wert: string | null
  vorschau?: ReactNode
  onDatei: (f: File) => void
  onEntfernen: () => void
}) {
  const [fehler, setFehler] = useState("")
  return (
    <Field className="flex flex-col gap-2">
      <FieldLabel className="feld-label">{label}</FieldLabel>
      {wert ? (
        <div className="upload-belegt">
          <div className="upload-vorschau">{vorschau}</div>
          <button type="button" className="upload-weg" onClick={onEntfernen}>
            Entfernen
          </button>
        </div>
      ) : (
        <FileInput
          accept={accept}
          maxSize={15 * 1024 * 1024}
          onValueChange={(v) => {
            const f = Array.isArray(v) ? v[0] : (v as File | null)
            if (f) {
              setFehler("")
              onDatei(f)
            }
          }}
          onReject={() => setFehler("Diese Datei passt nicht. Erlaubt: " + accept.join(", ") + ", bis 15 MB.")}
        >
          <FileInputDropzone className="upload-zone">
            <span className="text-[14px]">{hint}</span>
            <FileInputTrigger className="upload-knopf">Datei wählen</FileInputTrigger>
          </FileInputDropzone>
        </FileInput>
      )}
      {fehler && <p className="feld-fehler" role="alert">{fehler}</p>}
    </Field>
  )
}

function FarbFeld({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value)
  const [alt, setAlt] = useState(value)
  if (value !== alt) {
    setAlt(value)
    setText(value)
  }
  return (
    <Field className="flex flex-col gap-2">
      <FieldLabel className="feld-label">{label}</FieldLabel>
      <div className="farbe-zeile">
        <label className="farbe-muster" style={{ background: istHex(value) ? value : "#ccc" }}>
          <span className="sr-only">{label} auswählen</span>
          <input type="color" value={istHex(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        </label>
        <Input
          value={text}
          maxLength={7}
          onValueChange={(v) => {
            setText(v)
            const h = v.startsWith("#") ? v : `#${v}`
            if (istHex(h)) onChange(h.toUpperCase())
          }}
          className="textfeld zahl"
          spellCheck={false}
        />
      </div>
    </Field>
  )
}

/** Website eingeben, Farben, Schrift, Logo und Name übernehmen */
function WebsiteImport({ c, set, onMarke }: { c: StandConfig; set: Set; onMarke: (m: MarkenInfo) => void }) {
  const [url, setUrl] = useState("")
  const [status, setStatus] = useState<"leer" | "laedt" | "fertig" | "fehler">("leer")
  const [meldung, setMeldung] = useState("")

  async function uebernehmen() {
    if (!url.trim()) {
      setStatus("fehler")
      setMeldung("Trag zuerst die Adresse deiner Website ein.")
      return
    }
    setStatus("laedt")
    setMeldung("Website wird gelesen")
    try {
      const m = await markeLesen(url.trim())
      set("farbe1", m.farbe1)
      set("farbe2", m.farbe2)
      if (m.logo) set("logo", m.logo)
      if (m.name) set("firma", m.name)
      onMarke({
        paletten: (m.paletten || []).map((p) => ({ label: p.name || `${p.farbe1} und ${p.farbe2}`, farbe1: p.farbe1, farbe2: p.farbe2 })),
        beschreibung: m.beschreibung || "",
        bildsprache: m.bildsprache || "",
        elemente: m.elemente || [],
        referenzen: m.referenzen || [],
      })
      if (m.bildsprache) set("bildstil", "marke")
      let schrift: string | null = null
      if (m.schrift) {
        schrift = await ladeGoogleSchrift(m.schrift)
        if (schrift) {
          set("schrift", schrift)
          set("schriftName", `${schrift} (Google Fonts)`)
        }
      }
      const teile = ["Farben", m.logo ? "Logo" : null, schrift ? `Schrift ${schrift}` : null, m.name ? "Name" : null, m.bildsprache ? "Bildsprache für die Motive" : null].filter(Boolean)
      setStatus("fertig")
      setMeldung(`Übernommen: ${teile.join(", ")}.`)
    } catch (e) {
      setStatus("fehler")
      setMeldung((e as Error).message)
    }
  }

  return (
    <Field className="flex flex-col gap-2">
      <FieldLabel className="feld-label">Deine Website</FieldLabel>
      <div className="flex gap-2">
        <Input
          value={url}
          onValueChange={setUrl}
          placeholder="deine-firma.de"
          inputMode="url"
          autoComplete="url"
          className="textfeld"
          onKeyDown={(e) => e.key === "Enter" && uebernehmen()}
        />
        <Button className="knopf knopf-klein" onClick={uebernehmen} disabled={status === "laedt"}>
          {status === "laedt" ? "Liest" : "Übernehmen"}
        </Button>
      </div>
      <FieldDescription className="feld-hint">
        Wir lesen Farben, Schrift, Logo und Bildsprache von deiner Startseite. Nur für deine eigene Marke.
      </FieldDescription>
      {meldung && (
        <p className={status === "fehler" ? "feld-fehler" : "feld-ok"} role={status === "fehler" ? "alert" : "status"}>
          {status === "laedt" && <span className="lade-punkt" aria-hidden="true" />}
          {meldung}
        </p>
      )}
      {status === "fertig" && c.logo && (
        <div className="logo-vorschau" style={{ background: c.farbe1 }}>
          <img src={c.logo} alt="Übernommenes Logo" />
        </div>
      )}
    </Field>
  )
}

/** Motive für alle Wände: erzeugen, je Wand neu machen, ersetzen oder entfernen */
function MotivStudio({ c, set, marke }: { c: StandConfig; set: Set; marke: MarkenInfo }) {
  const waende = wandListe(c)
  const [laeuft, setLaeuft] = useState<WandId[] | null>(null)
  const [sek, setSek] = useState(0)
  const [fehler, setFehler] = useState("")

  useEffect(() => {
    if (!laeuft) return
    setSek(0)
    const t = setInterval(() => setSek((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [laeuft])

  async function erzeugen(ids: WandId[]) {
    const auswahl = waende.filter((w) => ids.includes(w.id))
    if (!auswahl.length) return
    setFehler("")
    setLaeuft(ids)
    try {
      const motive = await motiveErzeugen({
        marke: c.firma,
        thema: c.thema,
        beschreibung: marke.beschreibung,
        bildsprache: c.bildstil === "marke" ? marke.bildsprache : "",
        elemente: c.bildstil === "marke" ? marke.elemente : [],
        referenzen: c.bildstil === "marke" ? marke.referenzen : [],
        farbe1: c.farbe1,
        farbe2: c.farbe2,
        stil: c.bildstil,
        waende: auswahl.map((w) => ({ id: w.id, breite: Math.round(w.breite * 10) / 10, hoehe: Math.round(w.hoehe * 10) / 10 })),
      })
      for (const [id, bild] of Object.entries(motive)) set(motivFeld(id as WandId), bild)
      if (!Object.keys(motive).length) setFehler("Es kam kein Motiv zurück. Versuch es noch einmal.")
    } catch (e) {
      setFehler((e as Error).message)
    } finally {
      setLaeuft(null)
    }
  }

  const schritt = sek < 8 ? "Prompts aus Marke und Thema bauen" : sek < 25 ? "Motive werden gemalt" : sek < 60 ? "Feinschliff im richtigen Wandformat" : "Gleich fertig"

  return (
    <div className="flex flex-col gap-4">
      <Field className="flex flex-col gap-2">
        <FieldLabel className="feld-label">Thema der Kampagne</FieldLabel>
        <Input
          value={c.thema}
          maxLength={160}
          onValueChange={(v) => set("thema", v)}
          placeholder="z. B. Hannover Messe, Robotik, Nachhaltigkeit"
          className="textfeld"
        />
      </Field>
      <Segmente<Bildstil> label="Bildstil" value={c.bildstil} items={BILDSTILE} onChange={(v) => set("bildstil", v)} />
      {c.bildstil === "marke" && (
        <p className="feld-hint">
          {marke.bildsprache
            ? `Aus deiner Website gelesen: ${marke.elemente.length ? marke.elemente.join(", ") : "Formen und Farben"}${marke.referenzen.length ? ` – mit ${marke.referenzen.length} Bildern als Stilvorlage` : ""}.`
            : "Übernimm oben zuerst deine Website. Dann malt die KI im Stil deiner Marke."}
        </p>
      )}
      <Button
        className="knopf knopf-akzent w-full"
        onClick={() => erzeugen(waende.map((w) => w.id))}
        disabled={!!laeuft || !waende.length}
        data-agent-confirm="Erzeugt neue Motive mit KI. Das kostet pro Wand ein paar Cent."
      >
        {laeuft ? `${schritt} … ${sek} s` : `Motive für ${waende.length === 1 ? "die Wand" : `alle ${waende.length} Wände`} erzeugen`}
      </Button>
      {laeuft && <p className="feld-hint" role="status">Das dauert etwa eine Minute. Du kannst solange weiter planen.</p>}
      {fehler && <p className="feld-fehler" role="alert">{fehler}</p>}

      <ul className="motiv-liste">
        {waende.map((w) => {
          const feld = motivFeld(w.id)
          const bild = c[feld]
          const ladeHier = laeuft?.includes(w.id)
          return (
            <li key={w.id} className="motiv-karte" data-laedt={ladeHier || undefined}>
              <div className="motiv-bild" style={{ aspectRatio: `${Math.min(3, w.breite / w.hoehe)}`, background: c.farbe1 }}>
                {bild ? <img src={bild} alt={`Motiv ${WAND_NAME[w.id]}`} /> : <span>Noch kein Motiv</span>}
              </div>
              <div className="motiv-info">
                <p className="motiv-name">
                  {WAND_NAME[w.id]}
                  <span className="zahl">
                    {String(Math.round(w.breite * 10) / 10).replace(".", ",")} × {String(Math.round(w.hoehe * 10) / 10).replace(".", ",")} m
                  </span>
                </p>
                <div className="motiv-aktionen">
                  <button type="button" className="mini-knopf" disabled={!!laeuft} onClick={() => erzeugen([w.id])}>
                    {bild ? "Neu erzeugen" : "Erzeugen"}
                  </button>
                  <FileInput
                    accept={["image/*"]}
                    maxSize={15 * 1024 * 1024}
                    onValueChange={(v) => {
                      const f = Array.isArray(v) ? v[0] : (v as File | null)
                      if (f) set(feld, URL.createObjectURL(f))
                    }}
                  >
                    <FileInputTrigger className="mini-knopf">Eigenes Bild</FileInputTrigger>
                  </FileInput>
                  {bild && (
                    <button type="button" className="mini-knopf" onClick={() => set(feld, null)}>
                      Entfernen
                    </button>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <p className="feld-hint">Die KI malt ohne Text und Logo. Logo und Name setzt der Konfigurator darüber.</p>
    </div>
  )
}

const bild = (url: string | null, alt: string) => (url ? <img src={url} alt={alt} /> : null)

export function Configurator({ c, set, marke, setMarke, neu }: { c: StandConfig; set: Set; marke: MarkenInfo; setMarke: (m: MarkenInfo) => void; neu: () => void }) {
  const [fragt, setFragt] = useState(false)
  const alle = [...marke.paletten.map((p, i) => ({ ...p, id: `m${i}` })), ...PALETTEN.map((p, i) => ({ ...p, id: `s${i}` }))]
  const palette = alle.find((p) => p.farbe1 === c.farbe1 && p.farbe2 === c.farbe2)?.id ?? ""
  const st = useSchritte()
  const motivZahl = [c.motivRueck, c.motivLinks, c.motivRechts].filter(Boolean).length
  const p = preisrahmen(c)

  return (
    <>
      <Accordion className="flex flex-col schritte" value={st.offen ? [st.offen] : []} onValueChange={(v) => oeffne((v.at(-1) as SchrittId | undefined) ?? null)} collapsible>
      <Schritt id="flaeche" nr={1} zus={`${STANDTYPEN.find((s) => s.value === c.typ)?.label}, ${c.breite} × ${c.tiefe} m`}>
        <Segmente<StandTyp> label="Standtyp" value={c.typ} items={STANDTYPEN} onChange={(v) => set("typ", v)} />
        <p className="feld-hint -mt-2">{STANDTYPEN.find((s) => s.value === c.typ)?.hint}</p>
        <Regler label="Breite" value={c.breite} min={3} max={12} onChange={(v) => set("breite", v)} />
        <Regler label="Tiefe" value={c.tiefe} min={3} max={8} onChange={(v) => set("tiefe", v)} />
        <Segmente<Hoehe> label="Wandhöhe" value={c.hoehe} items={HOEHEN} onChange={(v) => set("hoehe", v)} />
      </Schritt>

      <Schritt id="marke" nr={2} zus={[c.firma, c.logo ? "mit Logo" : ""].filter(Boolean).join(", ")}>
        <WebsiteImport c={c} set={set} onMarke={setMarke} />
        <Upload
          label="Logo"
          hint="SVG oder PNG mit transparentem Hintergrund"
          accept={["image/svg+xml", "image/png", "image/webp", ".svg", ".png", ".webp"]}
          wert={c.logo}
          vorschau={<div className="logo-vorschau" style={{ background: c.farbe1 }}>{bild(c.logo, "Dein Logo")}</div>}
          onDatei={(f) => set("logo", URL.createObjectURL(f))}
          onEntfernen={() => set("logo", null)}
        />
        <Field className="flex flex-col gap-2">
          <FieldLabel className="feld-label">Firmenname auf der Wand</FieldLabel>
          <Input value={c.firma} maxLength={32} onValueChange={(v) => set("firma", v)} className="textfeld" />
        </Field>
        <Field className="flex flex-col gap-2">
          <FieldLabel className="feld-label">{marke.paletten.length ? "Farbpalette aus deiner Marke" : "Farbpalette"}</FieldLabel>
          <RadioGroup
            value={palette}
            onValueChange={(v) => {
              const p = alle.find((x) => x.id === v)
              if (p) {
                set("farbe1", p.farbe1)
                set("farbe2", p.farbe2)
              }
            }}
            className="flex flex-wrap gap-2"
          >
            {alle.map((p) => (
              <Radio key={p.id} value={p.id} aria-label={p.label} title={p.label} className={p.id.startsWith("s") && marke.paletten.length ? "palette palette-standard" : "palette"}>
                <span style={{ background: p.farbe1 }} />
                <span style={{ background: p.farbe2 }} />
              </Radio>
            ))}
          </RadioGroup>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <FarbFeld label="Wandfarbe" value={c.farbe1} onChange={(v) => set("farbe1", v)} />
          <FarbFeld label="Akzentfarbe" value={c.farbe2} onChange={(v) => set("farbe2", v)} />
        </div>
        <p className="feld-hint">Jede Farbe ist frei wählbar: Farbfeld anklicken oder Hex-Wert eintragen.</p>
        <Upload
          label="Schrift"
          hint="WOFF2, WOFF, TTF oder OTF"
          accept={[".woff2", ".woff", ".ttf", ".otf"]}
          wert={c.schrift}
          vorschau={
            <p className="schrift-vorschau" style={{ fontFamily: `"${c.schrift}"` }}>
              {c.firma || "Aa"}
              <span>{c.schriftName}</span>
            </p>
          }
          onDatei={async (f) => {
            try {
              const { name, daten } = await ladeSchrift(f)
              set("schrift", name)
              set("schriftName", f.name)
              set("schriftDatei", daten.length < 3_000_000 ? daten : null)
            } catch {
              set("schrift", null)
            }
          }}
          onEntfernen={() => {
            set("schrift", null)
            set("schriftName", null)
            set("schriftDatei", null)
          }}
        />
      </Schritt>

      <Schritt id="motive" nr={3} zus={motivZahl ? `${motivZahl} ${motivZahl === 1 ? "Motiv" : "Motive"}` : "noch keine"}>
        <MotivStudio c={c} set={set} marke={marke} />
      </Schritt>

      <Schritt id="ausstattung" nr={4} zus={[c.grossbild === "keins" ? "" : GROSSBILD.find((g) => g.value === c.grossbild)?.label, c.stuehle ? `${c.stuehle} Stühle` : "", `${c.theken} ${c.theken === 1 ? "Theke" : "Theken"}`, (c.objekte?.length ?? 0) ? `${c.objekte!.length} eigene` : ""].filter(Boolean).join(", ")}>
        <h4 className="unter-titel">Medien</h4>
        <Segmente<Grossbild> label="Großbild" value={c.grossbild} items={GROSSBILD} onChange={(v) => set("grossbild", v)} />
        {c.grossbild !== "keins" && (
          <Segmente<GrossbildPos> label="Platzierung" value={c.grossbildPos} items={GROSSBILD_POS} onChange={(v) => set("grossbildPos", v)} />
        )}
        <Anzahl label="Screens 55″" value={c.screens} max={4} onChange={(v) => set("screens", v)} />
        <h4 className="unter-titel">Möbel</h4>
        <Anzahl label="Theken" value={c.theken} max={3} onChange={(v) => set("theken", v)} />
        <Anzahl label="Stehtische" value={c.stehtische} max={4} onChange={(v) => set("stehtische", v)} />
        <Schalter label="Lounge" hint="Couch und Couchtisch" checked={c.lounge} onChange={(v) => set("lounge", v)} />
        {c.lounge && (
          <Schalter label="Couch in Markenfarbe" hint="Vom Polsterer bezogen" checked={c.polster} onChange={(v) => set("polster", v)} />
        )}
        <Schalter label="Bar" hint="Tresen mit drei Hockern" checked={c.bar} onChange={(v) => set("bar", v)} />
        <Schalter label="Pflanzen" checked={c.pflanzen} onChange={(v) => set("pflanzen", v)} />
        <h4 className="unter-titel">Stauraum</h4>
        <Anzahl label="Sideboards" value={c.sideboards} max={3} onChange={(v) => set("sideboards", v)} />
        <Anzahl label="Vitrinen" value={c.vitrinen} max={2} onChange={(v) => set("vitrinen", v)} />
        <Schalter label="Kabine" hint="Lager und Garderobe" checked={c.kabine} onChange={(v) => set("kabine", v)} />
        <h4 className="unter-titel">Vortrag</h4>
        <p className="feld-hint -mt-2">Die Sitzreihen richten sich zum Großbild aus.</p>
        <Anzahl label="Stühle" value={c.stuehle} max={30} onChange={(v) => set("stuehle", v)} />
        <Anzahl label="Sitzbänke" value={c.baenke} max={8} onChange={(v) => set("baenke", v)} />
      </Schritt>

      <Schritt id="licht" nr={5} zus={`${BOEDEN.find((b) => b.value === c.boden)?.label}${c.licht ? `, ${c.spots} Spots` : ""}`}>
        <Schalter label="Traverse mit Licht" checked={c.licht} onChange={(v) => set("licht", v)} />
        {c.licht && <Anzahl label="Spots im Kranz" value={c.spots} max={16} onChange={(v) => set("spots", v)} />}
        <Field className="flex flex-col gap-2">
          <FieldLabel className="feld-label">Boden</FieldLabel>
          <RadioGroup value={c.boden} onValueChange={(v) => v && set("boden", v as Boden)} className="flex flex-wrap gap-2">
            {BOEDEN.map((b) => (
              <Radio key={b.value} value={b.value} aria-label={b.label} title={b.label} className="farbfeld" style={{ "--f": b.color } as React.CSSProperties} />
            ))}
          </RadioGroup>
          <p className="feld-hint">{BOEDEN.find((b) => b.value === c.boden)?.label}</p>
        </Field>
        {c.boden === "eigen" && <FarbFeld label="Bodenfarbe" value={c.bodenFarbe ?? "#8A6A3F"} onChange={(v) => set("bodenFarbe", v)} />}
      </Schritt>

      <Schritt id="angebot" nr={6} zus={`${euro(p.von)} bis ${euro(p.bis)}`}>
        <p className="feld-hint">Preisrahmen {euro(p.von)} bis {euro(p.bis)}. Im Angebot stehen alle Positionen mit Preis, ein Grundriss und die 3D-Ansicht.</p>
        <button type="button" className="knopf-klein self-start" onClick={() => document.getElementById("angebot")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
          Zum Angebotsformular
        </button>
      </Schritt>
      </Accordion>

      <div className="neu-anfangen">
        <p className="feld-hint">Dein Stand bleibt in diesem Browser gespeichert, auch nach dem Neuladen.</p>
        {fragt ? (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Stand löschen bestätigen">
            <span className="text-sm">Stand, Marke und Motive löschen?</span>
            <button
              type="button"
              className="knopf-klein knopf-gefahr"
              onClick={() => {
                setFragt(false)
                neu()
              }}
            >
              Löschen
            </button>
            <button type="button" className="knopf-klein" onClick={() => setFragt(false)}>
              Abbrechen
            </button>
          </div>
        ) : (
          <button type="button" className="knopf-klein" onClick={() => setFragt(true)}>
            Neu anfangen
          </button>
        )}
      </div>
    </>
  )
}

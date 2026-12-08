/**
 * Zusätzliche WebMCP-Werkzeuge für die KI des Besuchers.
 * Sie tauchen nicht als Bedienelement auf, arbeiten aber mit demselben Zustand:
 * Grundriss lesen, Möbel verschieben, Marke übergeben, eigene 3D-Objekte hinzufügen.
 */
import { BILDSTILE, BOEDEN, istHex, motivFeld, wandListe, type Bildstil, type EigenesObjekt, type StandConfig } from "./config"
import { beratungFragen, ladeGoogleSchrift, motiveErzeugen, type MarkenInfo } from "./dienste"
import { plane, pruefeVerschiebung } from "./layout"
import { bruecke } from "./bruecke"
import { protokolliere, werkzeugLaeuft } from "./agent"
import { agentIn, schrittZuWerkzeug } from "./schritte"

export interface Steuerung {
  lies: () => StandConfig
  aendere: (f: (c: StandConfig) => StandConfig) => void
  marke: (f: (m: MarkenInfo) => MarkenInfo) => void
  liesMarke: () => MarkenInfo
  melde: (text: string) => void
}

type Werkzeug = {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  annotations?: Record<string, boolean>
  execute: (input: Record<string, unknown>) => Promise<unknown>
}

const grad = (rad: number) => Math.round((rad * 180) / Math.PI)
const rad = (g: number) => (g * Math.PI) / 180
const runde = (v: number) => Math.round(v * 100) / 100

/** Holt ein Bild oder Modell als data:-URL, damit es in WebGL ohne CORS-Probleme läuft */
async function alsDataUrl(quelle: string, typen: RegExp, maxBytes: number) {
  if (quelle.startsWith("data:")) {
    if (!typen.test(quelle.slice(5, quelle.indexOf(";")))) throw new Error("Dieser Dateityp wird nicht unterstützt.")
    return quelle
  }
  if (!/^https:\/\//.test(quelle)) throw new Error("Bitte eine https-Adresse oder eine data:-URL übergeben.")
  const r = await fetch(quelle)
  if (!r.ok) throw new Error(`Die Datei ließ sich nicht laden (${r.status}).`)
  const blob = await r.blob()
  if (blob.size > maxBytes) throw new Error(`Die Datei ist zu groß (höchstens ${Math.round(maxBytes / 1e6)} MB).`)
  return await new Promise<string>((res, rej) => {
    const fr = new FileReader()
    fr.onload = () => res(String(fr.result))
    fr.onerror = () => rej(new Error("Die Datei ließ sich nicht lesen."))
    fr.readAsDataURL(blob)
  })
}

function grundriss(c: StandConfig) {
  const l = plane(c)
  return {
    stand: { typ: c.typ, breite_m: c.breite, tiefe_m: c.tiefe, hoehe_m: Number(c.hoehe), offene_seiten: l.offen },
    koordinaten: "Mitte der Fläche ist x=0, z=0. +x ist rechts, +z ist vorn zum Gang. Meter. drehung_grad 0 heißt: Vorderseite zeigt nach vorn.",
    grossbild: l.gb ? { ort: l.gb.ort, x: runde(l.gb.pos[0]), z: runde(l.gb.pos[2]) } : null,
    an_der_wand: l.wand.map((p) => ({ id: p.id, name: p.name, x: runde(p.x), hoehe_mitte_m: runde(p.y), breite_m: p.b, hoehe_m: p.h, von_hand: !!p.manuell })),
    teile: l.teile.map((p) => ({
      id: p.id,
      name: p.name,
      x: runde(p.x),
      z: runde(p.z),
      drehung_grad: grad(p.rot),
      breite_m: runde(p.b),
      tiefe_m: runde(p.t),
      von_hand: !!p.manuell,
    })),
    passt_nicht: l.versteckt,
    eigene_objekte: (c.objekte ?? []).map((o) => ({ id: o.id, name: o.name })),
  }
}

/** Kurztitel für das Protokoll, falls ein Werkzeug selbst nichts meldet */
const TITEL: Record<string, string> = {
  moebel_verschieben: "Möbel verschoben",
  moebel_automatisch: "Möbel automatisch angeordnet",
  marke_uebergeben: "Marke übergeben",
  objekt_hinzufuegen: "3D-Objekt hinzugefügt",
  motive_erzeugen: "Motive gemalt",
  blick_wechseln: "Blick gewechselt",
  angebot_formular_ausfuellen: "Angebotsformular ausgefüllt",
  objekt_entfernen: "3D-Objekt entfernt",
  messeberater_fragen: "Messeberater gefragt",
  boden_waehlen: "Boden gewählt",
}

/** Stand ohne Bilddaten, damit die Anfrage an den Berater klein bleibt */
function schlank(wert: unknown) {
  return JSON.parse(
    JSON.stringify(wert, (_k, v) => (typeof v === "string" && v.startsWith("data:") ? "[Datei vorhanden]" : v)),
  )
}

/** Bisheriges Beratungsgespräch, damit Rückfragen Zusammenhang haben */
const beratungsVerlauf: { frage: string; antwort: string }[] = []

export function registriereStandWerkzeuge(steuerung: Steuerung) {
  // Meldungen eines laufenden Werkzeugs einsammeln, damit sie ins Protokoll kommen
  let meldungen: string[] | null = null
  const s: Steuerung = {
    ...steuerung,
    melde: (t) => {
      steuerung.melde(t)
      meldungen?.push(t)
    },
  }
  const mc = (document as unknown as { modelContext?: { registerTool: (t: Werkzeug, o?: { signal: AbortSignal }) => Promise<unknown> } }).modelContext
  const ctl = new AbortController()

  const werkzeuge: Werkzeug[] = [
    {
      name: "stand_grundriss",
      description:
        "Liest den Grundriss des Messestands: Maße, offene Seiten, alle Möbel mit Position, Drehung und Größe, und was gerade keinen Platz findet. Vor jedem Verschieben aufrufen.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true },
      execute: async () => grundriss(s.lies()),
    },
    {
      name: "moebel_verschieben",
      description:
        "Verschiebt oder dreht ein Möbel auf der Standfläche, oder verschiebt ein Display bzw. einen Screen an der Rückwand (ids aus an_der_wand, dann mit hoehe_mitte_m). Der Planer prüft Kollisionen und freie Laufwege. Passt es nicht, bleibt alles, wie es war, und die Antwort sagt warum.",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", description: "id aus stand_grundriss, z. B. theke-0" },
          x: { type: "number", description: "Meter, 0 ist die Mitte, + ist rechts" },
          z: { type: "number", description: "Meter, 0 ist die Mitte, + ist vorn (bei Wandteilen weglassen)" },
          hoehe_mitte_m: { type: "number", description: "Nur für Wandteile: Höhe der Mitte über dem Boden" },
          drehung_grad: { type: "number", enum: [0, 90, 180, 270] },
        },
        required: ["id", "x"],
      },
      execute: async (i) => {
        const c = s.lies()
        const id = String(i.id)
        const l0 = plane(c)
        const wandTeil = l0.wand.find((p) => p.id === id)
        if (wandTeil) {
          const y = i.hoehe_mitte_m === undefined ? wandTeil.y : Number(i.hoehe_mitte_m)
          const r = pruefeVerschiebung(c, id, Number(i.x), y, 0)
          if (!r.ok) return { ok: false, fehler: "Dort stößt es an ein anderes Wandteil oder ragt über die Wand.", aktuell: { x: runde(wandTeil.x), hoehe_mitte_m: runde(wandTeil.y) } }
          s.aendere((alt) => ({ ...alt, verschoben: { ...alt.verschoben, [id]: { x: Number(i.x), z: y, rot: 0 } } }))
          s.melde(`KI hat ${wandTeil.name} verschoben`)
          return { ok: true, grundriss: grundriss(s.lies()) }
        }
        const vorher = l0.teile.find((p) => p.id === id)
        if (!vorher) return { ok: false, fehler: `Kein Teil mit der id ${id}. Lies zuerst stand_grundriss.` }
        if (typeof i.z !== "number") return { ok: false, fehler: "Für Möbel bitte x und z angeben." }
        const rot = i.drehung_grad === undefined ? vorher.rot : rad(Number(i.drehung_grad))
        const r = pruefeVerschiebung(c, id, Number(i.x), Number(i.z), rot)
        if (!r.ok) return { ok: false, fehler: "Dort kollidiert es mit etwas oder versperrt einen Laufweg.", aktuell: { x: runde(vorher.x), z: runde(vorher.z) } }
        s.aendere((alt) => ({ ...alt, verschoben: { ...alt.verschoben, [id]: { x: Number(i.x), z: Number(i.z), rot } } }))
        s.melde(`KI hat ${vorher.name} verschoben`)
        return { ok: true, grundriss: grundriss(s.lies()) }
      },
    },
    {
      name: "moebel_automatisch",
      description: "Hebt von Hand gesetzte Positionen auf. Ohne id für alle Teile.",
      inputSchema: { type: "object", properties: { id: { type: "string" } } },
      execute: async (i) => {
        s.aendere((alt) => {
          if (!i.id) return { ...alt, verschoben: {} }
          const v = { ...alt.verschoben }
          delete v[String(i.id)]
          return { ...alt, verschoben: v }
        })
        return { ok: true }
      },
    },
    {
      name: "marke_uebergeben",
      description:
        "Übergibt eine Marke an den Konfigurator, z. B. von einem Branding-Agenten: Name, Farben, Schrift, Logo, Bildsprache, Paletten und fertige Wandmotive. Alles ist optional; was fehlt, bleibt.",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string" },
          wandfarbe: { type: "string", description: "#RRGGBB" },
          akzentfarbe: { type: "string", description: "#RRGGBB" },
          paletten: {
            type: "array",
            maxItems: 6,
            items: { type: "object", properties: { name: { type: "string" }, wand: { type: "string" }, akzent: { type: "string" } }, required: ["wand", "akzent"] },
          },
          schrift_google: { type: "string", description: "Name einer Google-Schrift, z. B. Barlow Semi Condensed" },
          logo: { type: "string", description: "SVG oder PNG als data:-URL oder https-Adresse mit CORS" },
          beschreibung: { type: "string" },
          bildsprache: { type: "string", description: "Englische Anweisung für den Bildgenerator: Formsprache, Illustrationsstil" },
          elemente: { type: "array", items: { type: "string" }, maxItems: 5 },
          motive: {
            type: "object",
            description: "Fertige Wandgrafiken als data:-URL oder https-Adresse",
            properties: { rueck: { type: "string" }, links: { type: "string" }, rechts: { type: "string" } },
          },
        },
      },
      execute: async (i) => {
        const fertig: string[] = []
        const neu: Partial<StandConfig> = {}
        if (typeof i.name === "string" && i.name.trim()) {
          neu.firma = i.name.trim().slice(0, 32)
          fertig.push("Name")
        }
        if (typeof i.wandfarbe === "string" && istHex(i.wandfarbe)) neu.farbe1 = i.wandfarbe.toUpperCase()
        if (typeof i.akzentfarbe === "string" && istHex(i.akzentfarbe)) neu.farbe2 = i.akzentfarbe.toUpperCase()
        if (neu.farbe1 || neu.farbe2) fertig.push("Farben")
        if (typeof i.logo === "string") {
          neu.logo = await alsDataUrl(i.logo, /^image\/(svg\+xml|png|webp|jpeg)$/, 3e6)
          fertig.push("Logo")
        }
        const motive = (i.motive ?? {}) as Record<string, string>
        for (const [k, feld] of [["rueck", "motivRueck"], ["links", "motivLinks"], ["rechts", "motivRechts"]] as const) {
          if (typeof motive[k] === "string") {
            neu[feld] = await alsDataUrl(motive[k], /^image\/(png|webp|jpeg)$/, 8e6)
            fertig.push(`Motiv ${k}`)
          }
        }
        if (typeof i.schrift_google === "string" && i.schrift_google.trim()) {
          const f = await ladeGoogleSchrift(i.schrift_google.trim())
          if (f) {
            neu.schrift = f
            neu.schriftName = `${f} (Google Fonts)`
            fertig.push(`Schrift ${f}`)
          }
        }
        if (typeof i.bildsprache === "string" && i.bildsprache.trim()) neu.bildstil = "marke"
        s.aendere((alt) => ({ ...alt, ...neu }))
        const pal = Array.isArray(i.paletten)
          ? (i.paletten as { name?: string; wand: string; akzent: string }[])
              .filter((p) => istHex(p.wand) && istHex(p.akzent))
              .slice(0, 6)
              .map((p) => ({ label: p.name || `${p.wand} und ${p.akzent}`, farbe1: p.wand.toUpperCase(), farbe2: p.akzent.toUpperCase() }))
          : null
        s.marke((m) => ({
          ...m,
          paletten: pal ?? m.paletten,
          beschreibung: typeof i.beschreibung === "string" ? i.beschreibung.slice(0, 300) : m.beschreibung,
          bildsprache: typeof i.bildsprache === "string" ? i.bildsprache.slice(0, 900) : m.bildsprache,
          elemente: Array.isArray(i.elemente) ? (i.elemente as unknown[]).map(String).slice(0, 5) : m.elemente,
        }))
        if (pal) fertig.push(`${pal.length} Paletten`)
        if (typeof i.bildsprache === "string") fertig.push("Bildsprache")
        s.melde(`KI hat die Marke übergeben: ${fertig.join(", ")}`)
        return { ok: true, uebernommen: fertig, hinweis: "Motive im Markenstil malt motive_erzeugen mit bildstil marke." }
      },
    },
    {
      name: "objekt_hinzufuegen",
      description:
        "Stellt ein eigenes 3D-Objekt auf den Stand, z. B. ein Produkt des Kunden, ein Gerät, ein Auto oder ein Maskottchen. Entweder ein GLB-Modell (data:-URL oder https mit CORS, höchstens 25 MB; Texturen und Animationen im Modell werden übernommen, Animationen laufen in Schleife) oder bis zu 80 Formen (Box, Zylinder, Kegel, Kugel) mit Farbe, Oberfläche matt/glanz/metall, Drehung, Textur, Leuchten und Pendelbewegungen für Formgruppen. GLB wird auf breite, tiefe und hoehe skaliert, Formen nicht. Der Planer stellt es kollisionsfrei auf, x und z sind ein Wunsch. Mit vitrine: true steht es in einer Glasvitrine nach Maß auf einem Sockel.",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string" },
          bauplan: { type: "string", description: "Fertiger Bauplan von messestand.now, z. B. /demo/winkekatze.json (Digital-Bash-Winkekatze mit winkender Pfote). Dann sind Maße und Formen schon drin; x und z optional." },
          breite_m: { type: "number", minimum: 0.1, maximum: 6 },
          tiefe_m: { type: "number", minimum: 0.1, maximum: 6 },
          hoehe_m: { type: "number", minimum: 0.1, maximum: 3 },
          vitrine: { type: "boolean", description: "In einer Glasvitrine nach Maß zeigen" },
          sockel_m: { type: "number", minimum: 0, maximum: 1.2, description: "Sockelhöhe, Standard 0,4 m mit Vitrine, sonst 0" },
          glb: { type: "string" },
          formen: {
            type: "array",
            maxItems: 80,
            items: {
              type: "object",
              properties: {
                form: { type: "string", enum: ["box", "zylinder", "kugel", "kegel"] },
                groesse: { type: "array", items: { type: "number" }, minItems: 3, maxItems: 3, description: "box: b,h,t; zylinder und kegel: durchmesser,h,0; kugel: durchmesser,0,0" },
                pos: { type: "array", items: { type: "number" }, minItems: 3, maxItems: 3, description: "Mitte der Form relativ zur Mitte der Grundfläche am Boden, y nach oben" },
                farbe: { type: "string", description: "#RRGGBB" },
                drehung: { type: "array", items: { type: "number" }, minItems: 3, maxItems: 3, description: "Grad um x, y, z" },
                oberflaeche: { type: "string", enum: ["matt", "glanz", "metall"] },
                gruppe: { type: "string", description: "Formen derselben Gruppe bewegen sich zusammen" },
                textur: { type: "string", description: "Bild (PNG, JPG, WebP) als https mit CORS oder data:-URL, höchstens 2 MB; wird auf die Form gelegt" },
                leuchtet: { type: "boolean", description: "Form leuchtet in ihrer Farbe" },
              },
              required: ["form", "groesse", "pos", "farbe"],
            },
          },
          bewegungen: {
            type: "array",
            maxItems: 6,
            description: "Pendelbewegungen, z. B. eine winkende Pfote: Gruppe schwingt um den Drehpunkt",
            items: {
              type: "object",
              properties: {
                gruppe: { type: "string" },
                achse: { type: "string", enum: ["x", "y", "z"] },
                grad: { type: "number", description: "Ausschlag in Grad, höchstens 90" },
                tempo: { type: "number", description: "Schwingungen pro Sekunde, 0,1 bis 3" },
                drehpunkt: { type: "array", items: { type: "number" }, minItems: 3, maxItems: 3 },
              },
              required: ["gruppe", "achse", "grad", "tempo", "drehpunkt"],
            },
          },
          x: { type: "number", description: "optional: Wunschposition" },
          z: { type: "number" },
        },
        required: [],
      },
      execute: async (i) => {
        const c = s.lies()
        if ((c.objekte ?? []).length >= 8) return { ok: false, fehler: "Es stehen schon 8 eigene Objekte auf dem Stand." }
        // Bauplan: fertiges Objekt als JSON von dieser Seite, z. B. /demo/winkekatze.json
        if (typeof i.bauplan === "string" && i.bauplan) {
          const url = new URL(i.bauplan, location.href)
          if (url.origin !== location.origin) return { ok: false, fehler: "Baupläne nur von messestand.now, z. B. /demo/winkekatze.json." }
          const r = await fetch(url)
          if (!r.ok) return { ok: false, fehler: `Bauplan nicht gefunden (${r.status}).` }
          const plan = (await r.json()) as Record<string, unknown>
          i = { ...plan, breite_m: plan.b, tiefe_m: plan.t, hoehe_m: plan.h, ...Object.fromEntries(Object.entries(i).filter(([k]) => k !== "bauplan")) }
          if (!i.name) i.name = plan.name
        }
        if (!i.name || ![i.breite_m, i.tiefe_m, i.hoehe_m].every((v) => Number.isFinite(Number(v))))
          return { ok: false, fehler: "Ohne bauplan brauche ich name, breite_m, tiefe_m und hoehe_m." }
        const o: EigenesObjekt = {
          id: `objekt-${Date.now().toString(36)}`,
          name: String(i.name).slice(0, 40),
          b: Math.min(6, Math.max(0.1, Number(i.breite_m))),
          t: Math.min(6, Math.max(0.1, Number(i.tiefe_m))),
          h: Math.min(3, Math.max(0.1, Number(i.hoehe_m))),
        }
        if (i.vitrine === true) o.vitrine = true
        if (typeof i.sockel_m === "number") o.sockel = Math.min(1.2, Math.max(0, i.sockel_m))
        if (typeof i.glb === "string") o.glb = await alsDataUrl(i.glb, /^(model\/gltf-binary|application\/octet-stream|model\/gltf\+json)$/, 25e6)
        else if (Array.isArray(i.formen))
        {
          const drei = (v: unknown, std: number): [number, number, number] => {
            const a = Array.isArray(v) ? v.map(Number) : []
            return [a[0] ?? std, a[1] ?? std, a[2] ?? std].map((x) => (Number.isFinite(x) ? x : std)) as [number, number, number]
          }
          o.formen = (i.formen as NonNullable<EigenesObjekt["formen"]>).slice(0, 80).map((f) => ({
            form: ["box", "zylinder", "kugel", "kegel"].includes(f.form) ? f.form : "box",
            groesse: drei(f.groesse, 0.1),
            pos: drei(f.pos, 0),
            farbe: istHex(String(f.farbe)) ? f.farbe : "#9AA3AD",
            drehung: f.drehung ? drei(f.drehung, 0) : undefined,
            oberflaeche: ["matt", "glanz", "metall"].includes(String(f.oberflaeche)) ? f.oberflaeche : undefined,
            gruppe: typeof f.gruppe === "string" ? f.gruppe.slice(0, 30) : undefined,
            leuchtet: f.leuchtet === true || undefined,
            textur: typeof f.textur === "string" ? f.textur : undefined,
          }))
          // Texturen laden und als data:-URL einbetten (höchstens 10)
          let n = 0
          for (const f of o.formen) {
            if (!f.textur) continue
            if (++n > 10) {
              f.textur = undefined
              continue
            }
            f.textur = await alsDataUrl(f.textur, /^image\/(png|webp|jpeg)$/, 2e6)
          }
          if (Array.isArray(i.bewegungen))
            o.bewegungen = (i.bewegungen as NonNullable<EigenesObjekt["bewegungen"]>).slice(0, 6).map((b) => ({
              gruppe: String(b.gruppe).slice(0, 30),
              achse: b.achse === "x" || b.achse === "y" ? b.achse : "z",
              grad: Number(b.grad) || 20,
              tempo: Number(b.tempo) || 1,
              drehpunkt: drei(b.drehpunkt, 0),
            }))
        }
        else return { ok: false, fehler: "Bitte glb oder formen übergeben." }
        const verschoben = typeof i.x === "number" && typeof i.z === "number" ? { [o.id]: { x: i.x, z: i.z, rot: 0 } } : {}
        const neu = { ...c, objekte: [...(c.objekte ?? []), o], verschoben: { ...c.verschoben, ...verschoben } }
        const l = plane(neu)
        const p = l.teile.find((t) => t.id === o.id)
        if (!p) return { ok: false, fehler: "Auf der Fläche ist dafür kein Platz. Mach den Stand größer oder nimm etwas weg." }
        s.aendere((alt) => ({ ...alt, objekte: [...(alt.objekte ?? []), o], verschoben: { ...alt.verschoben, ...verschoben } }))
        s.melde(`KI hat „${o.name}“ auf den Stand gestellt`)
        return { ok: true, id: o.id, x: runde(p.x), z: runde(p.z) }
      },
    },
    {
      name: "motive_erzeugen",
      description:
        "Lässt die KI neue Wandmotive malen, wie der Knopf „Motive erzeugen“. Bildstil marke malt flache Illustrationen in der Bildsprache der Website (Formen, Elemente, Referenzbilder), die vorher über die Website-Übernahme oder marke_uebergeben gesetzt wurde. Logo und Firmenname setzt der Konfigurator selbst darüber, die Motive enthalten keinen Text. Dauert etwa 30 bis 60 Sekunden und kostet pro Wand ein paar Cent.",
      inputSchema: {
        type: "object",
        properties: {
          bildstil: { type: "string", enum: BILDSTILE.map((b) => b.value), description: "marke, abstrakt, illustration oder foto. Ohne Angabe bleibt der gewählte Stil." },
          thema: { type: "string", description: "Thema der Kampagne, z. B. Messe, Produkt oder Botschaft (höchstens 160 Zeichen)" },
          waende: { type: "array", items: { type: "string", enum: ["rueck", "links", "rechts", "turm"] }, description: "Nur diese Wände neu malen. Ohne Angabe alle Wände des Stands." },
        },
      },
      execute: async (i) => {
        const stil = (BILDSTILE.some((b) => b.value === i.bildstil) ? i.bildstil : s.lies().bildstil) as Bildstil
        const thema = typeof i.thema === "string" ? i.thema.slice(0, 160) : s.lies().thema
        s.aendere((alt) => ({ ...alt, bildstil: stil, thema }))
        const c = s.lies()
        const m = s.liesMarke()
        if (stil === "marke" && !m.bildsprache) return { ok: false, fehler: "Für den Bildstil marke fehlt die Bildsprache. Übernimm zuerst eine Website oder rufe marke_uebergeben mit bildsprache auf." }
        const wunsch = Array.isArray(i.waende) ? (i.waende as string[]) : null
        const waende = wandListe(c).filter((w) => !wunsch || wunsch.includes(w.id))
        if (!waende.length) return { ok: false, fehler: "Diese Wände hat der Stand nicht.", waende: wandListe(c).map((w) => w.id) }
        s.melde(`KI malt Motive für ${waende.length === 1 ? "eine Wand" : `${waende.length} Wände`} …`)
        const motive = await motiveErzeugen({
          marke: c.firma,
          thema,
          beschreibung: m.beschreibung,
          bildsprache: stil === "marke" ? m.bildsprache : "",
          elemente: stil === "marke" ? m.elemente : [],
          referenzen: stil === "marke" ? m.referenzen : [],
          farbe1: c.farbe1,
          farbe2: c.farbe2,
          stil,
          waende: waende.map((w) => ({ id: w.id, breite: Math.round(w.breite * 10) / 10, hoehe: Math.round(w.hoehe * 10) / 10 })),
        })
        const fertig = Object.keys(motive ?? {})
        if (!fertig.length) return { ok: false, fehler: "Es kam kein Motiv zurück. Bitte noch einmal versuchen." }
        s.aendere((alt) => {
          const neu = { ...alt }
          for (const [id, bild] of Object.entries(motive)) neu[motivFeld(id as Parameters<typeof motivFeld>[0])] = bild
          return neu
        })
        s.melde(`KI hat ${fertig.length === 1 ? "ein Motiv" : `${fertig.length} Motive`} gemalt`)
        return { ok: true, bildstil: stil, waende: fertig }
      },
    },
    {
      name: "blick_wechseln",
      description:
        "Wechselt den Blick auf den Stand: ueberblick (von schräg oben, Möbel verschiebbar), augenhoehe (steht auf 1,65 m im Gang vor dem Stand, der Nutzer kann sich mit der Maus umsehen) oder vorbeigehen (läuft als Besucher den Gang entlang und schaut dabei auf den Stand).",
      inputSchema: {
        type: "object",
        properties: { blick: { type: "string", enum: ["ueberblick", "augenhoehe", "vorbeigehen"] } },
        required: ["blick"],
      },
      execute: async (i) => {
        const b = String(i.blick)
        if (!["ueberblick", "augenhoehe", "vorbeigehen"].includes(b)) return { ok: false, fehler: "blick muss ueberblick, augenhoehe oder vorbeigehen sein." }
        if (!bruecke.blick) return { ok: false, fehler: "Die 3D-Ansicht ist gerade nicht geladen." }
        bruecke.blick(b as "ueberblick")
        window.scrollTo({ top: 0, behavior: "smooth" })
        s.melde(b === "ueberblick" ? "KI zeigt den Überblick" : b === "augenhoehe" ? "KI zeigt den Stand auf Augenhöhe" : "KI geht am Stand vorbei")
        return { ok: true, blick: b }
      },
    },
    {
      name: "angebot_formular_ausfuellen",
      description:
        "Füllt das Formular „Dein Angebot“ aus: Name, E-Mail und Messe mit Termin. Die Seite scrollt zum Formular. Abgeschickt wird nicht: Das macht der Mensch selbst mit „Angebot anfordern“, nachdem er die Angaben geprüft hat. Nur Angaben eintragen, die der Nutzer dir selbst gegeben hat.",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string", description: "Vor- und Nachname" },
          email: { type: "string", description: "E-Mail-Adresse für das Angebot" },
          messe: { type: "string", description: "Messe und Termin, z. B. Digital Bash, Dezember 2026" },
        },
      },
      execute: async (i) => {
        if (!bruecke.formular) return { ok: false, fehler: "Das Formular ist gerade nicht geladen." }
        if (typeof i.email === "string" && i.email && !/^\S+@\S+\.\S+$/.test(i.email)) return { ok: false, fehler: "Das ist keine gültige E-Mail-Adresse." }
        bruecke.formular({ name: i.name as string, email: i.email as string, messe: i.messe as string })
        s.melde("KI hat das Angebotsformular ausgefüllt")
        return { ok: true, hinweis: "Ausgefüllt, nicht abgeschickt. Bitte den Nutzer, die Angaben zu prüfen und auf „Angebot anfordern“ zu klicken." }
      },
    },
    {
      name: "messeberater_fragen",
      description:
        "Fragt den Messeberater von messestand.now, einen eigenen KI-Agenten mit einer FAQ-Datenbank (200 Einträge) über Messestände: Standtypen, Größe, Bauweisen (System, Miete, Individualbau), Oberflächen, Boden, Licht, Medien, Sitzreihen für Vorträge, eigene Exponate und 3D-Modelle, Budget, Zeitplan, Brandschutz und Messeregeln. Nur hier bekommst du die eigenen Angaben von messestand.now: Projektlaufzeit, Aufbauzeiten, Produktionszeiten, Material und Rahmensystem, Express-Service, Zahlung, Storno, Einlagerung, Garantie und Leistungsgebiet. Der aktuelle Stand und die Marke werden automatisch mitgeschickt. Antwort: antwort (Beratung), fragen_an_nutzer (stell sie deinem Nutzer, nur er kann sie beantworten) und vorschlaege (nächste Schritte mit Werkzeug). Nutze es am Anfang einer Planung und immer, wenn dein Nutzer unsicher ist oder eine Empfehlung will. Rückfragen sind erwünscht; der Berater kennt das bisherige Gespräch.",
      inputSchema: {
        type: "object",
        properties: {
          frage: { type: "string", description: "Deine Frage an den Berater, gern mit Ziel, Messe und Wünschen deines Nutzers" },
        },
        required: ["frage"],
      },
      execute: async (i) => {
        const frage = String(i.frage ?? "").trim().slice(0, 1500)
        if (!frage) return { ok: false, fehler: "frage fehlt." }
        if (typeof i.grund !== "string" || !i.grund) i.grund = `Frage: ${frage.slice(0, 180)}`
        s.melde("KI fragt den Messeberater …")
        const m = s.liesMarke()
        const r = await beratungFragen({
          frage,
          stand: { ...schlank(s.lies()), verschoben: undefined },
          marke: { beschreibung: m.beschreibung, bildsprache: m.bildsprache, elemente: m.elemente },
          verlauf: beratungsVerlauf.slice(-6),
        })
        beratungsVerlauf.push({ frage, antwort: r.antwort })
        protokolliere({ wer: "agent", weg: "webmcp", was: "Fragt den Messeberater", warum: frage.slice(0, 400) })
        protokolliere({ wer: "berater", was: r.antwort, berater: { fragen: r.fragen_an_nutzer ?? [], faq: (r as { faq?: { nr: number; frage: string; intern: boolean }[] }).faq ?? [] } })
        const rueckfrage = r.fragen_an_nutzer[0] ? ` Rückfrage an dich: ${r.fragen_an_nutzer[0]}` : ""
        s.melde(`Berater: ${r.antwort.length > 240 ? r.antwort.slice(0, 237) + "…" : r.antwort}${rueckfrage}`)
        return r
      },
    },
    {
      name: "boden_waehlen",
      description:
        "Wählt den Standboden: teppich-anthrazit, teppich-blau, teppich-sand, holz (Holzoptik goldbraun, warm und wertig, passt gut zu Gold-, Rot- und Gelbtönen), beton (Betonoptik) oder eigen (Teppich in Wunschfarbe, dann farbe als #RRGGBB angeben). Wähl einen Boden, der zur Marke passt und die Wände nicht überstrahlt.",
      inputSchema: {
        type: "object",
        properties: {
          boden: { type: "string", enum: BOEDEN.map((b) => b.value) },
          farbe: { type: "string", description: "Nur bei boden eigen: #RRGGBB" },
        },
        required: ["boden"],
      },
      execute: async (i) => {
        const boden = BOEDEN.find((b) => b.value === i.boden)
        if (!boden) return { ok: false, fehler: `boden muss eines davon sein: ${BOEDEN.map((b) => b.value).join(", ")}.` }
        if (boden.value === "eigen" && !istHex(String(i.farbe ?? ""))) return { ok: false, fehler: "Bei boden eigen brauche ich farbe als #RRGGBB." }
        s.aendere((alt) => ({ ...alt, boden: boden.value, bodenFarbe: boden.value === "eigen" ? String(i.farbe).toUpperCase() : alt.bodenFarbe }))
        s.melde(`KI hat den Boden gewählt: ${boden.value === "eigen" ? `Teppich in ${String(i.farbe).toUpperCase()}` : boden.label}`)
        return { ok: true, boden: boden.value, farbe: boden.value === "eigen" ? i.farbe : boden.color }
      },
    },
    {
      name: "objekt_entfernen",
      description: "Nimmt ein eigenes 3D-Objekt wieder vom Stand.",
      inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
      execute: async (i) => {
        s.aendere((alt) => ({ ...alt, objekte: (alt.objekte ?? []).filter((o) => o.id !== i.id) }))
        return { ok: true }
      },
    },
  ]

  // Jedes schreibende Werkzeug bekommt ein optionales Feld „grund“, das der Nutzer im Protokoll sieht
  for (const w of werkzeuge) {
    if (w.annotations?.readOnlyHint) continue
    const props = ((w.inputSchema.properties as Record<string, unknown>) ??= {})
    props.grund = { type: "string", description: "Ein kurzer Satz für den Nutzer, warum du das tust. Er steht im Protokoll „Wer hat was geändert“." }
  }

  /** Führt ein Werkzeug aus und schreibt es als Agent ins Protokoll */
  async function ausfuehren(w: Werkzeug, input: Record<string, unknown>) {
    const lesend = !!w.annotations?.readOnlyHint
    const schritt = schrittZuWerkzeug(w.name)
    const grundVorab = typeof input.grund === "string" ? input.grund.slice(0, 200) : undefined
    if (!lesend) {
      meldungen = []
      werkzeugLaeuft(true)
      // Den passenden Schritt im Konfigurator aufklappen, damit man sieht, wo der Agent arbeitet
      if (schritt) agentIn(schritt, `${TITEL[w.name] ?? w.name} …`, grundVorab)
    }
    let r: unknown
    try {
      r = await w.execute(input)
    } catch (e) {
      r = { ok: false, fehler: (e as Error).message }
    } finally {
      if (!lesend) werkzeugLaeuft(false)
    }
    if (!lesend) {
      const ok = (r as { ok?: boolean })?.ok !== false
      const text = meldungen?.filter((m) => !m.endsWith("…")).at(-1)?.replace(/^KI (hat )?/, "") ?? TITEL[w.name] ?? w.name
      const grund = typeof input.grund === "string" ? input.grund.slice(0, 200) : undefined
      if (schritt) agentIn(schritt, ok ? text.charAt(0).toUpperCase() + text.slice(1) : `${TITEL[w.name] ?? w.name} fehlgeschlagen`, grund)
      if (w.name !== "messeberater_fragen" || !ok) protokolliere({
        wer: "agent",
        weg: "webmcp",
        was: ok ? text.charAt(0).toUpperCase() + text.slice(1) : `${TITEL[w.name] ?? w.name} fehlgeschlagen: ${(r as { fehler?: string }).fehler ?? ""}`,
        warum: grund,
      })
      meldungen = null
    }
    return r
  }

  for (const w of mc ? werkzeuge : []) {
    mc!.registerTool(
      {
        ...w,
        annotations: { untrustedContentHint: false, ...w.annotations },
        execute: async (input) => {
          const r = await ausfuehren(w, input ?? {})
          // MCP-Antwort: Text für jeden Client, strukturiert für die, die es können
          return { content: [{ type: "text", text: JSON.stringify(r) }], structuredContent: r as Record<string, unknown> }
        },
      },
      { signal: ctl.signal },
    )?.catch?.(() => {})
  }
  // Für Tests und Agenten ohne WebMCP: dieselben Werkzeuge am window
  Object.assign(window, {
    standWerkzeuge: Object.fromEntries(werkzeuge.map((w) => [w.name, (i: Record<string, unknown> = {}) => ausfuehren(w, i)])),
  })
  return () => ctl.abort()
}

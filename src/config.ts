export type StandTyp = "reihe" | "eck" | "kopf" | "insel"
export type Hoehe = "2.5" | "3" | "3.5"
export type Boden = "teppich-blau" | "teppich-anthrazit" | "teppich-sand" | "holz" | "beton" | "eigen"
export type Grossbild = "keins" | "display" | "beamer"
export type GrossbildPos = "rueckwand" | "seitenwand" | "stele"
export type Bildstil = "marke" | "abstrakt" | "illustration" | "foto"
export type WandId = "rueck" | "turm" | "links" | "rechts"

export interface Form {
  form: "box" | "zylinder" | "kugel" | "kegel"
  /** box: Breite, Höhe, Tiefe; zylinder und kegel: Durchmesser, Höhe; kugel: Durchmesser */
  groesse: [number, number, number]
  pos: [number, number, number]
  farbe: string
  /** Drehung in Grad um x, y, z */
  drehung?: [number, number, number]
  oberflaeche?: "matt" | "glanz" | "metall"
  /** Bild als Textur (data:-URL), wird auf die Form gelegt */
  textur?: string
  /** Leuchtet in ihrer Farbe, z. B. für Augen, LED-Streifen, Logos */
  leuchtet?: boolean
  /** Formen mit derselben Gruppe bewegen sich zusammen */
  gruppe?: string
}

export interface Bewegung {
  gruppe: string
  achse: "x" | "y" | "z"
  /** Ausschlag in Grad */
  grad: number
  /** Schwingungen pro Sekunde */
  tempo: number
  /** Drehpunkt, relativ zur Mitte der Grundfläche am Boden */
  drehpunkt: [number, number, number]
}

export interface EigenesObjekt {
  id: string
  name: string
  /** Grundfläche und Höhe in Metern */
  b: number
  t: number
  h: number
  /** Einfache Formen, Positionen relativ zur Mitte der Grundfläche am Boden */
  formen?: Form[]
  /** Pendelbewegungen für Formgruppen, z. B. eine winkende Pfote */
  bewegungen?: Bewegung[]
  /** Alternativ ein glTF-Binary als data:-URL oder https-URL */
  glb?: string
  /** In einer Glasvitrine nach Maß auf einem Sockel zeigen */
  vitrine?: boolean
  /** Sockelhöhe in Metern (Standard 0 ohne, 0,4 mit Vitrine) */
  sockel?: number
}

export interface StandConfig {
  typ: StandTyp
  breite: number
  tiefe: number
  hoehe: Hoehe
  // Marke
  firma: string
  farbe1: string
  farbe2: string
  logo: string | null
  schrift: string | null
  schriftName: string | null
  /** Hochgeladene Schriftdatei als data:-URL, damit sie nach dem Neuladen wieder da ist */
  schriftDatei?: string | null
  motivRueck: string | null
  motivLinks: string | null
  motivRechts: string | null
  thema: string
  bildstil: Bildstil
  // Medien
  grossbild: Grossbild
  grossbildPos: GrossbildPos
  screens: number
  // Möbel
  theken: number
  stehtische: number
  lounge: boolean
  polster: boolean
  pflanzen: boolean
  kabine: boolean
  bar: boolean
  sideboards: number
  vitrinen: number
  stuehle: number
  baenke: number
  /** Von Hand oder von der KI verschobene Teile */
  verschoben: Record<string, { x: number; z: number; rot: number }>
  /** 3D-Objekte, die die KI des Nutzers hinzugefügt hat */
  objekte: EigenesObjekt[]
  // Licht und Boden
  licht: boolean
  spots: number
  boden: Boden
  /** Eigene Bodenfarbe, wenn boden "eigen" ist */
  bodenFarbe?: string | null
}

export const START: StandConfig = {
  typ: "eck",
  breite: 7,
  tiefe: 5,
  hoehe: "3",
  firma: "Deine Firma",
  farbe1: "#2B3BD6",
  farbe2: "#F5C431",
  logo: null,
  schrift: null,
  schriftName: null,
  motivRueck: null,
  motivLinks: null,
  motivRechts: null,
  thema: "",
  bildstil: "abstrakt",
  grossbild: "display",
  grossbildPos: "rueckwand",
  screens: 0,
  theken: 1,
  stehtische: 2,
  lounge: true,
  polster: true,
  pflanzen: true,
  kabine: false,
  bar: false,
  sideboards: 1,
  vitrinen: 0,
  stuehle: 0,
  baenke: 0,
  verschoben: {},
  objekte: [],
  licht: true,
  spots: 6,
  boden: "teppich-anthrazit",
}

export const STANDTYPEN: { value: StandTyp; label: string; hint: string }[] = [
  { value: "reihe", label: "Reihe", hint: "Eine Seite offen" },
  { value: "eck", label: "Eck", hint: "Zwei Seiten offen" },
  { value: "kopf", label: "Kopf", hint: "Drei Seiten offen" },
  { value: "insel", label: "Insel", hint: "Rundum offen" },
]

export const HOEHEN: { value: Hoehe; label: string }[] = [
  { value: "2.5", label: "2,5 m" },
  { value: "3", label: "3 m" },
  { value: "3.5", label: "3,5 m" },
]

export const GROSSBILD: { value: Grossbild; label: string }[] = [
  { value: "keins", label: "Keins" },
  { value: "display", label: "120″ Display" },
  { value: "beamer", label: "Beamer" },
]

export const GROSSBILD_POS: { value: GrossbildPos; label: string }[] = [
  { value: "rueckwand", label: "Rückwand" },
  { value: "seitenwand", label: "Seitenwand" },
  { value: "stele", label: "Stele" },
]

export const BOEDEN: { value: Boden; label: string; color: string }[] = [
  { value: "teppich-anthrazit", label: "Teppich anthrazit", color: "#3A4048" },
  { value: "teppich-blau", label: "Teppich blau", color: "#2B3BD6" },
  { value: "teppich-sand", label: "Teppich sand", color: "#CDBFA6" },
  { value: "holz", label: "Holzoptik goldbraun", color: "#B98E62" },
  { value: "beton", label: "Betonoptik", color: "#A7ACB1" },
  { value: "eigen", label: "Eigene Farbe", color: "#8A6A3F" },
]

/** Schnellwahl für Markenfarben: Primär und Sekundär */
export interface Palette {
  label: string
  farbe1: string
  farbe2: string
}

/** Drei neutrale Standards; nach der Website-Übernahme kommen sechs aus der Marke dazu */
export const PALETTEN: Palette[] = [
  { label: "Graphit und Weiß", farbe1: "#22272E", farbe2: "#FFFFFF" },
  { label: "Weiß und Graphit", farbe1: "#F4F5F6", farbe2: "#22272E" },
  { label: "Kobalt und Gelb", farbe1: "#2B3BD6", farbe2: "#F5C431" },
]

/** Welche Seiten haben eine Wand: hinten, links, rechts */
export function waende(typ: StandTyp) {
  switch (typ) {
    case "reihe":
      return { hinten: true, links: true, rechts: true }
    case "eck":
      return { hinten: true, links: true, rechts: false }
    case "kopf":
      return { hinten: true, links: false, rechts: false }
    case "insel":
      return { hinten: false, links: false, rechts: false }
  }
}

export const bodenHex = (b: Boden, eigen?: string | null) =>
  b === "eigen" && eigen && istHex(eigen) ? eigen : (BOEDEN.find((x) => x.value === b) ?? BOEDEN[0]).color
export const istHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s.trim())

export const BILDSTILE: { value: Bildstil; label: string }[] = [
  { value: "marke", label: "Wie die Marke" },
  { value: "abstrakt", label: "Abstrakt" },
  { value: "illustration", label: "Illustration" },
  { value: "foto", label: "Foto" },
]

export const WAND_NAME: Record<WandId, string> = {
  rueck: "Rückwand",
  turm: "Turm in der Mitte",
  links: "Seitenwand links",
  rechts: "Seitenwand rechts",
}

/** Welche Wände der Stand hat, mit Maßen in Metern */
export function wandListe(c: StandConfig): { id: WandId; breite: number; hoehe: number }[] {
  const h = Number(c.hoehe)
  const w = waende(c.typ)
  const out: { id: WandId; breite: number; hoehe: number }[] = []
  if (c.typ === "insel") out.push({ id: "turm", breite: Math.min(3.2, c.breite - 1.2), hoehe: h + 0.3 })
  if (w.hinten) out.push({ id: "rueck", breite: c.breite, hoehe: h })
  if (w.links) out.push({ id: "links", breite: c.tiefe, hoehe: h })
  if (w.rechts) out.push({ id: "rechts", breite: c.tiefe, hoehe: h })
  return out
}

/** Motiv-Feld zu einer Wand */
export const motivFeld = (id: WandId) =>
  (id === "links" ? "motivLinks" : id === "rechts" ? "motivRechts" : "motivRueck") as "motivRueck" | "motivLinks" | "motivRechts"

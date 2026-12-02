/**
 * Grundriss-Planer: stellt alle Möbel kollisionsfrei auf die Standfläche,
 * hält Laufwege von den offenen Seiten frei und weicht aus, wenn etwas nicht passt.
 * Koordinaten: Mitte der Standfläche ist (0, 0), vorn ist +z, rechts ist +x.
 * Drehung rot um die y-Achse; die Vorderseite eines Teils zeigt bei rot = 0 nach +z.
 */
import { waende, type EigenesObjekt, type StandConfig } from "./config"

export type { EigenesObjekt }

export const WAND = 0.08
/** Großbild: 120″ Display bzw. gleich große Projektionsfläche (16:9) */
export const GB_B = 2.66
export const GB_H = 1.49
export const STELE_B = 2.95
export const TURM_T = 0.24

export type Art =
  | "kabine"
  | "stele"
  | "vortrag"
  | "theke"
  | "bar"
  | "lounge"
  | "sideboard"
  | "vitrine"
  | "stehtisch"
  | "pflanze"
  | "objekt"

export interface Teil {
  id: string
  art: Art
  name: string
  x: number
  z: number
  rot: number
  /** Breite und Tiefe ohne Drehung */
  b: number
  t: number
  /** Abstand, den andere Teile mindestens halten */
  rand: number
  /** Von mindestens einem dieser Punkte muss man das Teil erreichen können (lokal, vor der Drehung) */
  zugang?: [number, number][]
  manuell?: boolean
  /** Nur für den Vortragsbereich: Sitzplätze */
  sitze?: { x: number; z: number; art: "stuhl" | "bank" }[]
  sitzRot?: number
}

export interface Grossbild {
  ort: "rueckwand" | "seitenwand" | "stele"
  pos: [number, number, number]
  rot: number
  normal: [number, number, number]
}

export interface Seite {
  id: "vorn" | "links" | "rechts" | "hinten"
}

/** An der Rück- oder Turmwand montiert: Großbild und Screens. y ist die Mitte über dem Boden. */
export interface WandTeil {
  id: string
  name: string
  art: "grossbild" | "screen"
  x: number
  y: number
  b: number
  h: number
  manuell?: boolean
}

export interface Layout {
  wand: WandTeil[]
  teile: Teil[]
  versteckt: { id: string; name: string; grund: string }[]
  konflikte: { id: string; name: string }[]
  gb: Grossbild | null
  offen: Seite["id"][]
  turmB: number
  rueckB: number
  rueckZ: number
}

type Rect = { x0: number; x1: number; z0: number; z1: number }

const GROESSE: Record<Exclude<Art, "vortrag" | "objekt">, { b: number; t: number; rand: number; zugang?: [number, number][]; name: string }> = {
  kabine: { b: 1.5, t: 1.5, rand: 0.05, zugang: [[0.25, 1.15]], name: "Kabine" },
  stele: { b: STELE_B, t: 0.7, rand: 0.1, name: "Stele mit Großbild" },
  // Hinter die Theke kommt man von hinten oder seitlich
  theke: { b: 1.54, t: 0.68, rand: 0.1, zugang: [[0, -0.85], [-1.05, -0.1], [1.05, -0.1]], name: "Theke" },
  bar: { b: 2.6, t: 1.55, rand: 0.1, zugang: [[0, 1.35], [-1.6, 0], [1.6, 0]], name: "Bar" },
  lounge: { b: 2.3, t: 2.0, rand: 0.1, zugang: [[0, 1.4], [-1.45, 0.6], [1.45, 0.6]], name: "Lounge" },
  sideboard: { b: 1.64, t: 0.48, rand: 0.1, zugang: [[0, 0.75]], name: "Sideboard" },
  vitrine: { b: 0.6, t: 0.6, rand: 0.1, zugang: [[0, 0.75]], name: "Vitrine" },
  stehtisch: { b: 0.7, t: 0.7, rand: 0.45, name: "Stehtisch" },
  pflanze: { b: 0.5, t: 0.5, rand: 0.05, name: "Pflanze" },
}

const RASTER = 0.2
const PERSON = 0.32 // halbe Breite eines Laufwegs

function drehe(lx: number, lz: number, rot: number): [number, number] {
  const s = Math.sin(rot)
  const c = Math.cos(rot)
  return [lx * c + lz * s, -lx * s + lz * c]
}

function rechteck(t: Teil, plus = 0): Rect {
  const quer = Math.abs(Math.sin(t.rot)) > 0.5
  const hb = (quer ? t.t : t.b) / 2 + plus
  const ht = (quer ? t.b : t.t) / 2 + plus
  return { x0: t.x - hb, x1: t.x + hb, z0: t.z - ht, z1: t.z + ht }
}

const schneidet = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0

/** Großbild-Ort, wie ihn der Stand erlaubt */
export function grossbildOrt(c: StandConfig): Grossbild["ort"] {
  const w = waende(c.typ)
  let ort = c.grossbildPos
  if (ort === "rueckwand" && c.typ === "insel") ort = "stele"
  if (ort === "seitenwand" && !w.links && !w.rechts) ort = "stele"
  return ort
}

export function plane(c: StandConfig): Layout {
  const objekte = c.objekte ?? []
  const b = c.breite
  const t = c.tiefe
  const h = Number(c.hoehe)
  const w = waende(c.typ)
  const insel = c.typ === "insel"
  const turmB = Math.min(3.2, b - 1.2)
  const rueckB = insel ? turmB : b - WAND * 2
  const rueckZ = insel ? -0.3 + TURM_T / 2 + 0.01 : -t / 2 + WAND + 0.006
  const offen: Layout["offen"] = ["vorn"]
  if (!w.links) offen.push("links")
  if (!w.rechts) offen.push("rechts")
  if (insel) offen.push("hinten")

  // Nutzbare Fläche
  const innen: Rect = {
    x0: -b / 2 + (w.links ? WAND : 0) + 0.03,
    x1: b / 2 - (w.rechts ? WAND : 0) - 0.03,
    z0: -t / 2 + (w.hinten ? WAND : 0) + 0.03,
    z1: t / 2 - 0.03,
  }
  const feste: Rect[] = []
  if (insel) feste.push({ x0: -turmB / 2, x1: turmB / 2, z0: -0.3 - TURM_T / 2, z1: -0.3 + TURM_T / 2 })

  const teile: Teil[] = []
  const versteckt: Layout["versteckt"] = []
  const konflikte: Layout["konflikte"] = []
  const manuell = c.verschoben ?? {}
  // Von Hand gesetzte Teile haben Vorrang: ihr Platz ist für andere reserviert
  const reserviert = new Map<string, Rect>()

  /* ---------- Laufwege: Raster und Erreichbarkeit ---------- */
  const nx = Math.ceil(b / RASTER)
  const nz = Math.ceil(t / RASTER)
  const zelleX = (i: number) => -b / 2 + (i + 0.5) * RASTER
  const zelleZ = (j: number) => -t / 2 + (j + 0.5) * RASTER

  function erreichbar(alle: Teil[]): Uint8Array {
    const frei = new Uint8Array(nx * nz)
    const hindernisse = [...feste.map((r) => ({ ...r })), ...alle.map((p) => rechteck(p))]
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const x = zelleX(i)
        const z = zelleZ(j)
        if (x < innen.x0 - 0.05 || x > innen.x1 + 0.05 || z < innen.z0 - 0.05 || z > innen.z1 + 0.05) continue
        let ok = true
        for (const r of hindernisse)
          if (x > r.x0 - PERSON && x < r.x1 + PERSON && z > r.z0 - PERSON && z < r.z1 + PERSON) {
            ok = false
            break
          }
        if (ok) frei[i * nz + j] = 1
      }
    const besucht = new Uint8Array(nx * nz)
    const schlange: number[] = []
    const start = (i: number, j: number) => {
      const k = i * nz + j
      if (frei[k] && !besucht[k]) {
        besucht[k] = 1
        schlange.push(k)
      }
    }
    for (let i = 0; i < nx; i++) {
      if (offen.includes("vorn")) start(i, nz - 1)
      if (offen.includes("hinten")) start(i, 0)
    }
    for (let j = 0; j < nz; j++) {
      if (offen.includes("links")) start(0, j)
      if (offen.includes("rechts")) start(nx - 1, j)
    }
    while (schlange.length) {
      const k = schlange.pop()!
      const i = Math.floor(k / nz)
      const j = k % nz
      if (i > 0) start(i - 1, j)
      if (i < nx - 1) start(i + 1, j)
      if (j > 0) start(i, j - 1)
      if (j < nz - 1) start(i, j + 1)
    }
    return besucht
  }

  function zugangOk(p: Teil, besucht: Uint8Array) {
    if (!p.zugang?.length) return true
    return p.zugang.some((z) => punktOk(p, z, besucht))
  }

  function punktOk(p: Teil, zugang: [number, number], besucht: Uint8Array) {
    const [dx, dz] = drehe(zugang[0], zugang[1], p.rot)
    const ax = p.x + dx
    const az = p.z + dz
    // Zugang außerhalb der Fläche an einer offenen Seite zählt als erreichbar
    if (az > t / 2 && offen.includes("vorn")) return true
    if (az < -t / 2 && offen.includes("hinten")) return true
    if (ax < -b / 2 && offen.includes("links")) return true
    if (ax > b / 2 && offen.includes("rechts")) return true
    const r = 0.45
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        if (!besucht[i * nz + j]) continue
        if (Math.abs(zelleX(i) - ax) <= r && Math.abs(zelleZ(j) - az) <= r) return true
      }
    return false
  }

  /** Schneller Test: innerhalb der Fläche und ohne Überschneidung */
  function frei(p: Teil) {
    const r = rechteck(p)
    if (r.x0 < innen.x0 || r.x1 > innen.x1 || r.z0 < innen.z0 || r.z1 > innen.z1) return false
    for (const f of feste) if (schneidet(r, f)) return false
    const mitRand = rechteck(p, p.rand / 2)
    for (const q of teile) if (schneidet(mitRand, rechteck(q, q.rand / 2))) return false
    for (const [id, rr] of reserviert) if (id !== p.id && schneidet(mitRand, rr)) return false
    return true
  }

  /** Passt das Teil hier hin, ohne etwas zu verdecken oder Wege abzuschneiden? */
  function passt(p: Teil) {
    if (!frei(p)) return false
    const neu = [...teile, p]
    const besucht = erreichbar(neu)
    for (const q of neu) if (!zugangOk(q, besucht)) return false
    // Mindestens ein Weg ins Standinnere bleibt frei
    let n = 0
    for (let k = 0; k < besucht.length; k++) n += besucht[k]
    return n * RASTER * RASTER >= Math.min(1.2, b * t * 0.06)
  }

  type Wunsch = { x: number; z: number; rot: number }

  /** Sucht ab den Wunschpunkten den nächsten freien Platz */
  function stelle(basis: Omit<Teil, "x" | "z" | "rot">, wuensche: Wunsch[], drehbar = true, maxAbstand = Infinity): Teil | null {
    const m = manuell[basis.id]
    if (m) {
      const p = { ...basis, x: m.x, z: m.z, rot: m.rot, manuell: true }
      if (passt(p)) {
        teile.push(p)
        return p
      }
      konflikte.push({ id: basis.id, name: basis.name })
    }
    for (const wu of wuensche) {
      const p = { ...basis, ...wu }
      if (passt(p)) {
        teile.push(p)
        return p
      }
    }
    // Rastersuche rund um die Wünsche
    const kandidaten: { x: number; z: number; rot: number; kosten: number }[] = []
    const rots = drehbar ? [...new Set(wuensche.map((w) => w.rot)), 0, Math.PI / 2, -Math.PI / 2, Math.PI] : [...new Set(wuensche.map((w) => w.rot))]
    const schritt = 0.15
    for (let x = innen.x0; x <= innen.x1; x += schritt)
      for (let z = innen.z0; z <= innen.z1; z += schritt)
        for (const rot of rots) {
          let kosten = Infinity
          for (const wu of wuensche) kosten = Math.min(kosten, Math.hypot(x - wu.x, z - wu.z) + (Math.abs(rot - wu.rot) > 0.01 ? 0.8 : 0))
          if (kosten <= maxAbstand) kandidaten.push({ x, z, rot, kosten })
        }
    kandidaten.sort((a, b) => a.kosten - b.kosten)
    let geprueft = 0
    for (const k of kandidaten) {
      const p = { ...basis, x: k.x, z: k.z, rot: k.rot }
      if (!frei(p)) continue
      if (++geprueft > 260) break
      if (passt(p)) {
        teile.push(p)
        return p
      }
    }
    return null
  }

  function groesseVon(id: string): { b: number; t: number; rand: number } | null {
    const art = id.split("-")[0] as Art
    if (art in GROESSE) return GROESSE[art as keyof typeof GROESSE]
    const o = objekte.find((x) => x.id === id)
    return o ? { b: o.b + (o.vitrine ? 0.16 : 0), t: o.t + (o.vitrine ? 0.16 : 0), rand: 0.1 } : null
  }
  for (const [id, m] of Object.entries(manuell)) {
    const g = groesseVon(id)
    if (!g) continue
    const r = rechteck({ id, art: "pflanze", name: "", x: m.x, z: m.z, rot: m.rot, b: g.b, t: g.t, rand: g.rand }, g.rand / 2)
    // Nur reservieren, wenn der Platz an sich gültig ist
    if (r.x0 >= innen.x0 && r.x1 <= innen.x1 && r.z0 >= innen.z0 && r.z1 <= innen.z1 && !feste.some((f) => schneidet(r, f))) reserviert.set(id, r)
  }

  function teil(art: Exclude<Art, "vortrag" | "objekt">, id: string, name?: string): Omit<Teil, "x" | "z" | "rot"> {
    const g = GROESSE[art]
    return { id, art, name: name ?? g.name, b: g.b, t: g.t, rand: g.rand, zugang: g.zugang }
  }

  function verstecke(id: string, name: string, grund = "Kein Platz mehr auf der Fläche") {
    versteckt.push({ id, name, grund })
  }

  /* ---------- 1. Kabine ---------- */
  if (c.kabine) {
    const wuensche: Wunsch[] = insel
      ? [
          { x: -turmB / 2 + 0.75, z: -0.3 - TURM_T / 2 - 0.8, rot: Math.PI },
          { x: turmB / 2 - 0.75, z: -0.3 - TURM_T / 2 - 0.8, rot: Math.PI },
        ]
      : w.links
        ? [{ x: innen.x0 + 0.76, z: innen.z0 + 0.76, rot: 0 }, { x: innen.x0 + 0.76, z: innen.z0 + 0.76, rot: Math.PI / 2 }]
        : [{ x: innen.x1 - 0.76, z: innen.z0 + 0.76, rot: 0 }, { x: innen.x1 - 0.76, z: innen.z0 + 0.76, rot: -Math.PI / 2 }]
    if (!stelle(teil("kabine", "kabine"), wuensche)) verstecke("kabine", "Kabine")
  }

  /* ---------- 2. Großbild und Stele ---------- */
  let gb: Grossbild | null = null
  const ort = grossbildOrt(c)
  const gbY = Math.min(h - 0.95, 1.6)
  const versatz = c.kabine && !insel ? Math.min(0.2, 1.75 / b / 2) : 0
  if (c.grossbild !== "keins") {
    if (ort === "rueckwand") {
      // wird in Schritt 9 feinjustiert; eine Position von Hand gilt schon für die Sitzreihen
      const m = manuell.grossbild
      gb = { ort, pos: m ? [m.x, m.z, rueckZ + 0.04] : [versatz * b, gbY, rueckZ + 0.04], rot: 0, normal: [0, 0, 1] }
    } else if (ort === "seitenwand")
      gb = w.links
        ? { ort, pos: [-b / 2 + WAND + 0.04, gbY, 0], rot: Math.PI / 2, normal: [1, 0, 0] }
        : { ort, pos: [b / 2 - WAND - 0.04, gbY, 0], rot: -Math.PI / 2, normal: [-1, 0, 0] }
    else {
      const steleH = Math.min(h, 2.8)
      const vorTurm = -0.3 + TURM_T / 2 + 0.45
      const zHinten = insel ? vorTurm : innen.z0 + 0.9
      const zMitte = insel ? Math.max(t * 0.02, vorTurm) : t * 0.02
      const wuensche: Wunsch[] = []
      const zs = c.stuehle + c.baenke > 0 ? [zHinten, zHinten + 0.4, zMitte] : [zMitte, zHinten]
      for (const z of zs) for (const x of [-b * 0.18, b * 0.18, 0, -b * 0.3, b * 0.3]) wuensche.push({ x, z, rot: 0 })
      const basis = teil("stele", "stele")
      const machGb = (s: Teil): Grossbild => {
        const [nx2, nz2] = drehe(0, 1, s.rot)
        const [ox, oz] = drehe(0, 0.08, s.rot)
        return { ort, pos: [s.x + ox, Math.min(steleH - 0.85, 1.7), s.z + oz], rot: s.rot, normal: [nx2, 0, nz2] }
      }
      // Mit Sitzplätzen: die Stele dorthin, wo auch die Sitzreihen davor passen
      if (c.stuehle + c.baenke > 0 && !manuell.stele) {
        for (const wu of wuensche) {
          const p = { ...basis, ...wu }
          if (!passt(p)) continue
          teile.push(p)
          if (stelleSitze(machGb(p))) {
            gb = machGb(p)
            break
          }
          teile.pop()
        }
      }
      if (!gb) {
        const s2 = stelle(basis, wuensche)
        if (s2) gb = machGb(s2)
        else verstecke("stele", "Stele mit Großbild")
      }
    }
  }

  /** Sitzreihen vor dem Großbild; gibt true zurück, wenn sie stehen */
  function stelleSitze(bild: Grossbild | null, nS = c.stuehle, nB = c.baenke): boolean {
    if (nS + nB <= 0) return true
    const blick: [number, number] = bild ? [bild.normal[0], bild.normal[2]] : [0, 1]
    const punkt: [number, number] = bild ? [bild.pos[0], bild.pos[2]] : [0, insel ? -0.3 + TURM_T / 2 : innen.z0]
    const rot = Math.atan2(blick[0], blick[1])
    const breiteMax = Math.abs(blick[0]) > 0.5 ? t : b
    for (let proReihe = Math.max(2, Math.min(5, Math.floor(breiteMax / 0.75) - 2)); proReihe >= 2; proReihe--) {
      const reihen = Math.ceil(nS / proReihe)
      // Bänke nebeneinander, etwa so breit wie die Stuhlreihen
      const stuhlBreite = nS ? Math.min(proReihe, nS) * 0.62 : 3.6
      const bankProReihe = nB ? Math.max(1, Math.min(nB, Math.round(stuhlBreite / 1.8) || 1, Math.floor((breiteMax - 1.2) / 1.8))) : 0
      const bankReihen = nB ? Math.ceil(nB / bankProReihe) : 0
      const breite = Math.max(nS ? proReihe * 0.62 : 0, bankProReihe * 1.8) + 0.2
      const tiefe = reihen * 0.85 + bankReihen * 0.85
      const sitze: NonNullable<Teil["sitze"]> = []
      for (let i = 0; i < nS; i++) {
        const reihe = Math.floor(i / proReihe)
        const n = Math.min(proReihe, nS - reihe * proReihe)
        sitze.push({ x: ((i % proReihe) - (n - 1) / 2) * 0.62, z: -tiefe / 2 + 0.42 + reihe * 0.85, art: "stuhl" })
      }
      for (let i = 0; i < nB; i++) {
        const reihe = Math.floor(i / bankProReihe)
        const n = Math.min(bankProReihe, nB - reihe * bankProReihe)
        sitze.push({ x: ((i % bankProReihe) - (n - 1) / 2) * 1.8, z: -tiefe / 2 + 0.42 + (reihen + reihe) * 0.85, art: "bank" })
      }
      const basis: Omit<Teil, "x" | "z" | "rot"> = {
        id: "vortrag",
        art: "vortrag",
        name: "Sitzplätze",
        b: breite,
        t: tiefe,
        rand: 0.15,
        zugang: [[0, tiefe / 2 + 0.4], [-breite / 2 - 0.4, 0], [breite / 2 + 0.4, 0]],
        sitze,
        sitzRot: rot + Math.PI,
      }
      for (const abstand of [1.3, 1.6, 1.1, 1.9]) {
        for (const seit of [0, 0.4, -0.4, 0.8, -0.8]) {
          const mitte = abstand + tiefe / 2
          const [qx, qz] = drehe(seit, 0, rot)
          const p = { ...basis, x: punkt[0] + blick[0] * mitte + qx, z: punkt[1] + blick[1] * mitte + qz, rot }
          if (passt(p)) {
            teile.push(p)
            return true
          }
        }
      }
    }
    return false
  }

  /* ---------- 3. Vortragsbereich vor dem Großbild ---------- */
  if (c.stuehle + c.baenke > 0 && !teile.some((p) => p.id === "vortrag")) {
    // Erst alle, dann ohne Bänke, dann Reihe für Reihe weniger Stühle
    let gestellt = false
    const versuche: [number, number][] = [[c.stuehle, c.baenke]]
    if (c.baenke) versuche.push([c.stuehle, 0])
    for (let n = c.stuehle - 1; n >= 1; n--) versuche.push([n, 0])
    for (const [nS, nB] of versuche) {
      if (stelleSitze(gb, nS, nB)) {
        gestellt = true
        const fehlen = c.stuehle - nS + (c.baenke - nB)
        if (fehlen > 0) verstecke("sitze-teil", `${c.stuehle - nS ? `${c.stuehle - nS} Stühle` : ""}${c.stuehle - nS && c.baenke - nB ? " und " : ""}${c.baenke - nB ? `${c.baenke - nB} Bank` : ""}`, "Vor dem Großbild ist nicht für alle Sitzplätze Platz")
        break
      }
    }
    if (!gestellt) verstecke("vortrag", "Sitzplätze", "Vor dem Großbild ist dafür kein Platz")
  }

  /* ---------- 4. Theken an den offenen Seiten ---------- */
  for (let i = 0; i < c.theken; i++) {
    const n = c.theken
    const abstand = Math.min(1.8, (b - 1.6) / n)
    const x = (i - (n - 1) / 2) * abstand - (c.lounge ? b * 0.12 : 0)
    const wuensche: Wunsch[] = [{ x, z: innen.z1 - 0.36, rot: 0 }]
    if (offen.includes("links")) wuensche.push({ x: innen.x0 + 0.36, z: 0, rot: -Math.PI / 2 })
    if (offen.includes("rechts")) wuensche.push({ x: innen.x1 - 0.36, z: 0, rot: Math.PI / 2 })
    if (!stelle(teil("theke", `theke-${i}`, `Theke ${i + 1}`), wuensche, false, 2.5)) verstecke(`theke-${i}`, `Theke ${i + 1}`)
  }

  /* ---------- 5. Bar, Lounge ---------- */
  if (c.bar && b >= 4) {
    if (!stelle(teil("bar", "bar"), [{ x: innen.x1 - 1.35, z: innen.z1 - 0.85, rot: Math.PI }, { x: innen.x1 - 1.35, z: innen.z0 + 0.85, rot: 0 }]))
      verstecke("bar", "Bar")
  }
  if (c.lounge && b >= 3.5 && t >= 3) {
    const wuensche: Wunsch[] = insel
      ? [{ x: b / 4, z: innen.z1 - 1.2, rot: Math.PI }, { x: -b / 4, z: innen.z0 + 1.05, rot: 0 }]
      : [
          { x: innen.x1 - 1.2, z: innen.z0 + 1.05, rot: 0 },
          { x: innen.x0 + 1.2, z: innen.z0 + 1.05, rot: 0 },
        ]
    if (w.rechts) wuensche.push({ x: innen.x1 - 1.05, z: 0, rot: -Math.PI / 2 })
    if (w.links) wuensche.push({ x: innen.x0 + 1.05, z: 0, rot: Math.PI / 2 })
    if (!stelle(teil("lounge", "lounge"), wuensche)) verstecke("lounge", "Lounge")
  }

  /* ---------- 6. Stauraum an Wänden ---------- */
  for (let i = 0; i < c.sideboards; i++) {
    const wuensche: Wunsch[] = insel
      ? [{ x: (i - (c.sideboards - 1) / 2) * 1.8, z: -0.3 - TURM_T / 2 - 0.3, rot: Math.PI }]
      : [{ x: innen.x0 + 0.95 + (c.kabine ? 1.6 : 0) + i * 1.75, z: innen.z0 + 0.25, rot: 0 }]
    if (!insel && w.links) wuensche.push({ x: innen.x0 + 0.25, z: -t / 4 + i * 1.75, rot: Math.PI / 2 })
    if (!insel && w.rechts) wuensche.push({ x: innen.x1 - 0.25, z: -t / 4 + i * 1.75, rot: -Math.PI / 2 })
    if (!stelle(teil("sideboard", `sideboard-${i}`, `Sideboard ${i + 1}`), wuensche, false)) verstecke(`sideboard-${i}`, `Sideboard ${i + 1}`)
  }
  for (let i = 0; i < c.vitrinen; i++) {
    const wuensche: Wunsch[] = w.links
      ? [{ x: innen.x0 + 0.31, z: -t / 2 + 2.1 + i * 0.85, rot: Math.PI / 2 }]
      : [{ x: (i - 0.5) * 0.9, z: innen.z1 - 1.4, rot: 0 }]
    if (!stelle(teil("vitrine", `vitrine-${i}`, `Vitrine ${i + 1}`), wuensche)) verstecke(`vitrine-${i}`, `Vitrine ${i + 1}`)
  }

  /* ---------- 7. Eigene Objekte der KI ---------- */
  for (const o of objekte) {
    const zu = o.vitrine ? 0.16 : 0
    const basis: Omit<Teil, "x" | "z" | "rot"> = { id: o.id, art: "objekt", name: o.name, b: o.b + zu, t: o.t + zu, rand: 0.1, zugang: [[0, (o.t + zu) / 2 + 0.6], [0, -(o.t + zu) / 2 - 0.6], [(o.b + zu) / 2 + 0.6, 0], [-(o.b + zu) / 2 - 0.6, 0]] }
    if (!stelle(basis, [{ x: 0, z: 0, rot: 0 }])) verstecke(o.id, o.name)
  }

  /* ---------- 8. Stehtische, Pflanzen ---------- */
  for (let i = 0; i < c.stehtische; i++) {
    const wu = { x: (-0.35 + (i % 2) * 0.3) * b + (i > 1 ? 0.15 * b : 0), z: (i > 1 ? -0.05 : 0.18) * t, rot: 0 }
    if (!stelle(teil("stehtisch", `stehtisch-${i}`, `Stehtisch ${i + 1}`), [wu], false)) verstecke(`stehtisch-${i}`, `Stehtisch ${i + 1}`)
  }
  if (c.pflanzen) {
    const ecken: Wunsch[] = [
      { x: innen.x1 - 0.3, z: innen.z0 + 0.3, rot: 0 },
      { x: innen.x0 + 0.3, z: innen.z1 - 0.3, rot: 0 },
      { x: innen.x0 + 0.3, z: innen.z0 + 0.3, rot: 0 },
      { x: innen.x1 - 0.3, z: innen.z1 - 0.3, rot: 0 },
    ]
    for (let i = 0; i < (b >= 5 ? 2 : 1); i++) stelle(teil("pflanze", `pflanze-${i}`, `Pflanze ${i + 1}`), [ecken[i], ...ecken], false)
  }

  /* ---------- 9. Wand: Großbild und Screens an der Rückwand ---------- */
  const wand: WandTeil[] = []
  const wandDa = w.hinten || insel
  if (wandDa) {
    const rand = 0.1
    const x0 = -rueckB / 2 + rand
    const x1 = rueckB / 2 - rand
    const hoehe = insel ? h + 0.3 : h
    const frei = (p: WandTeil) =>
      p.x - p.b / 2 >= x0 &&
      p.x + p.b / 2 <= x1 &&
      p.y - p.h / 2 >= 0.5 &&
      p.y + p.h / 2 <= hoehe - 0.15 &&
      wand.every((q) => Math.abs(p.x - q.x) >= (p.b + q.b) / 2 + 0.1 || Math.abs(p.y - q.y) >= (p.h + q.h) / 2 + 0.1)
    const setze = (p: WandTeil, auto: { x: number; y: number }[]) => {
      const m = manuell[p.id]
      if (m) {
        const q = { ...p, x: m.x, y: m.z, manuell: true }
        if (frei(q)) return wand.push(q), true
        konflikte.push({ id: p.id, name: p.name })
      }
      for (const a of auto) {
        const q = { ...p, ...a }
        if (frei(q)) return wand.push(q), true
      }
      // Entlang der Wand suchen
      for (let d = 0; d <= rueckB; d += 0.1)
        for (const s2 of [1, -1]) {
          const q = { ...p, x: (auto[0]?.x ?? 0) + s2 * d, y: auto[0]?.y ?? 1.6 }
          if (frei(q)) return wand.push(q), true
        }
      return false
    }
    if (c.grossbild !== "keins" && ort === "rueckwand" && !insel) {
      const g: WandTeil = { id: "grossbild", name: c.grossbild === "beamer" ? "Projektionsfläche" : "Display 120″", art: "grossbild", x: 0, y: gbY, b: GB_B, h: GB_H }
      if (setze(g, [{ x: versatz * b, y: gbY }])) {
        const q = wand[wand.length - 1]
        gb = { ort, pos: [q.x, q.y, rueckZ + 0.04], rot: 0, normal: [0, 0, 1] }
      } else gb = null
    }
    const screenY = Math.min(h - 1.1, 1.55)
    const mitte = gb && gb.ort === "rueckwand" ? gb.pos[0] : 0
    for (let i = 0; i < c.screens; i++) {
      const seite = i % 2 === 0 ? 1 : -1
      const stufe = Math.floor(i / 2)
      const x = gb && gb.ort === "rueckwand" ? mitte + seite * (GB_B / 2 + 0.85 + stufe * 1.4) : (i - (c.screens - 1) / 2) * 1.45
      if (!setze({ id: `screen-${i}`, name: `Screen ${i + 1}`, art: "screen", x, y: screenY, b: 1.21, h: 0.68 }, [{ x, y: screenY }]))
        verstecke(`screen-${i}`, `Screen ${i + 1}`, "An der Wand ist kein Platz mehr")
    }
  }

  return { wand, teile, versteckt, konflikte, gb, offen, turmB, rueckB, rueckZ }
}

/** Prüft eine gewünschte Position, ohne den Stand zu ändern */
export function pruefeVerschiebung(c: StandConfig, id: string, x: number, z: number, rot: number) {
  const neu = { ...c, verschoben: { ...(c.verschoben ?? {}), [id]: { x, z, rot } } }
  const l = plane(neu)
  const t = l.teile.find((p) => p.id === id) ?? l.wand.find((p) => p.id === id)
  const ok = !!t && t.manuell === true && !l.konflikte.some((k) => k.id === id)
  return { ok, layout: l, teil: t ?? null }
}

import { waende, type StandConfig } from "./config"

/** Demo-Preise. Standbau ohne Standmiete beim Veranstalter. */
const PRO_QM = { reihe: 290, eck: 320, kopf: 350, insel: 390 } as const
const HOEHE_FAKTOR = { "2.5": 1, "3": 1.08, "3.5": 1.15 } as const

export interface Position {
  label: string
  betrag: number
}

export function positionen(c: StandConfig): Position[] {
  const flaeche = c.breite * c.tiefe
  const w = waende(c.typ)
  const out: Position[] = [
    {
      label: `Standbau ${flaeche} m², ${c.hoehe.replace(".", ",")} m hoch`,
      betrag: Math.round(flaeche * PRO_QM[c.typ] * HOEHE_FAKTOR[c.hoehe]),
    },
  ]
  if (c.boden === "holz" || c.boden === "beton") out.push({ label: "Boden in Designoptik", betrag: flaeche * 18 })
  if (c.boden === "eigen") out.push({ label: "Teppich in Wunschfarbe", betrag: flaeche * 9 })
  if (c.motivRueck && (w.hinten || c.typ === "insel")) out.push({ label: "Motivdruck Rückwand", betrag: 600 })
  if (c.motivLinks && w.links) out.push({ label: "Motivdruck Seitenwand links", betrag: 400 })
  if (c.motivRechts && w.rechts) out.push({ label: "Motivdruck Seitenwand rechts", betrag: 400 })
  if (c.grossbild === "display") out.push({ label: "Display 120″ mit Zuspieler", betrag: 3900 })
  if (c.grossbild === "beamer") out.push({ label: "Beamer mit Projektionsfläche", betrag: 1600 })
  if (c.grossbild !== "keins" && c.grossbildPos === "stele") out.push({ label: "Medienstele", betrag: 450 })
  if (c.screens > 0) out.push({ label: `${c.screens} × Screen 55″`, betrag: c.screens * 900 })
  if (c.theken > 0) out.push({ label: `${c.theken} × Theke mit Markenfront`, betrag: c.theken * 750 })
  if (c.stehtische > 0) out.push({ label: `${c.stehtische} × Stehtisch`, betrag: c.stehtische * 180 })
  if (c.lounge) out.push({ label: "Lounge mit Couch und Tisch", betrag: 1200 })
  if (c.lounge && c.polster) out.push({ label: "Couch in Markenfarbe bezogen", betrag: 450 })
  if (c.pflanzen) out.push({ label: "Pflanzen", betrag: 150 })
  if (c.kabine) out.push({ label: "Kabine mit Tür", betrag: 1400 })
  if (c.bar) out.push({ label: "Bar mit drei Hockern", betrag: 1900 })
  if (c.sideboards > 0) out.push({ label: `${c.sideboards} × Sideboard mit Stauraum`, betrag: c.sideboards * 320 })
  if (c.vitrinen > 0) out.push({ label: `${c.vitrinen} × Vitrine beleuchtet`, betrag: c.vitrinen * 650 })
  if (c.stuehle > 0) out.push({ label: `${c.stuehle} × Stuhl für Vorträge`, betrag: c.stuehle * 35 })
  if (c.baenke > 0) out.push({ label: `${c.baenke} × Sitzbank`, betrag: c.baenke * 120 })
  for (const o of c.objekte ?? []) {
    if (o.vitrine) out.push({ label: `Vitrine nach Maß für ${o.name}`, betrag: Math.round(650 + o.b * o.t * 420 + o.h * 180) })
    else if (o.sockel) out.push({ label: `Sockel für ${o.name}`, betrag: Math.round(180 + o.b * o.t * 120) })
  }
  if (c.licht) out.push({ label: "Traverse", betrag: Math.max(600, flaeche * 60) })
  if (c.licht && c.spots > 0) out.push({ label: `${c.spots} × Spot`, betrag: c.spots * 60 })
  return out
}

export function preisrahmen(c: StandConfig) {
  const summe = positionen(c).reduce((s, p) => s + p.betrag, 0)
  const r = (n: number) => Math.round(n / 100) * 100
  return { von: r(summe * 0.9), bis: r(summe * 1.15), summe }
}

/** Abschreibung laut AfA-Tabelle AV: Messestände 6 Jahre. Beispielrechnung mit Annuität. */
export const AFA_JAHRE = 6
export const BEISPIEL_ZINS = 0.069
export function finanzierung(betrag: number, monate = AFA_JAHRE * 12, zins = BEISPIEL_ZINS) {
  const i = zins / 12
  const rate = (betrag * i) / (1 - Math.pow(1 + i, -monate))
  return { rate: Math.ceil(rate / 10) * 10, monate, zins, afaProJahr: Math.round(betrag / AFA_JAHRE) }
}

export const euro = (n: number) =>
  new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n)

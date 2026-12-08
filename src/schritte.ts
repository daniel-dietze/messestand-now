/**
 * Mehrschritt-Konfigurator: welcher Schritt offen ist und was der Agent zuletzt getan hat.
 * Ein kleiner externer Speicher, damit Werkzeuge (WebMCP, UI SDK) Schritte öffnen können.
 */
import { useSyncExternalStore } from "react"

export const SCHRITTE = [
  { id: "flaeche", titel: "Fläche" },
  { id: "marke", titel: "Marke" },
  { id: "motive", titel: "Motive" },
  { id: "ausstattung", titel: "Ausstattung" },
  { id: "licht", titel: "Licht und Boden" },
  { id: "angebot", titel: "Angebot" },
] as const
export type SchrittId = (typeof SCHRITTE)[number]["id"]

export type AgentNotiz = { schritt: SchrittId; was: string; warum?: string; feld?: string; zeit: number }

type Zustand = { offen: SchrittId | null; notiz: AgentNotiz | null; agentWar: Partial<Record<SchrittId, true>> }
let z: Zustand = { offen: "flaeche", notiz: null, agentWar: {} }
const hoerer = new Set<() => void>()
const setze = (neu: Partial<Zustand>) => {
  z = { ...z, ...neu }
  hoerer.forEach((h) => h())
}

export function useSchritte() {
  return useSyncExternalStore(
    (h) => {
      hoerer.add(h)
      return () => hoerer.delete(h)
    },
    () => z,
  )
}

/** Mensch klappt einen Schritt auf oder zu */
export function oeffne(id: SchrittId | null) {
  setze({ offen: id, notiz: id && z.notiz?.schritt === id ? z.notiz : null })
}

/** Agent arbeitet in einem Schritt: Schritt öffnen, Notiz mit Grund zeigen */
export function agentIn(schritt: SchrittId, was: string, warum?: string, feld?: string) {
  setze({ offen: schritt, notiz: { schritt, was, warum, feld, zeit: Date.now() }, agentWar: { ...z.agentWar, [schritt]: true } })
}

export function zuruecksetzen() {
  setze({ offen: "flaeche", notiz: null, agentWar: {} })
}

/** Welcher Schritt gehört zu einem Bedienelement (Label aus dem UI SDK)? */
const FELDER: Record<string, SchrittId> = {
  Standtyp: "flaeche", Breite: "flaeche", Tiefe: "flaeche", Wandhöhe: "flaeche",
  "Deine Website": "marke", Logo: "marke", "Firmenname auf der Wand": "marke", "Farbpalette aus deiner Marke": "marke", Farbpalette: "marke", Wandfarbe: "marke", Akzentfarbe: "marke", Schrift: "marke",
  "Thema der Kampagne": "motive", Bildstil: "motive",
  Großbild: "ausstattung", Platzierung: "ausstattung", "Screens 55″": "ausstattung", Theken: "ausstattung", Stehtische: "ausstattung", Lounge: "ausstattung", "Couch in Markenfarbe": "ausstattung", Bar: "ausstattung", Pflanzen: "ausstattung", Sideboards: "ausstattung", Vitrinen: "ausstattung", Kabine: "ausstattung", Stühle: "ausstattung", Sitzbänke: "ausstattung",
  "Traverse mit Licht": "licht", "Spots im Kranz": "licht", Boden: "licht",
}
export function schrittZuFeld(label: string): SchrittId | null {
  return FELDER[label] ?? null
}

/** Welcher Schritt gehört zu einem WebMCP-Werkzeug? */
const WERKZEUGE: Record<string, SchrittId> = {
  moebel_verschieben: "ausstattung",
  moebel_automatisch: "ausstattung",
  objekt_hinzufuegen: "ausstattung",
  objekt_entfernen: "ausstattung",
  marke_uebergeben: "marke",
  motive_erzeugen: "motive",
  angebot_formular_ausfuellen: "angebot",
  boden_waehlen: "licht",
}
export function schrittZuWerkzeug(name: string): SchrittId | null {
  return WERKZEUGE[name] ?? null
}

import { createAgent, registerTools } from "@ui-sdk/react/agent"
import { agentIn, schrittZuFeld } from "./schritte"
import type { ObservedChange } from "@ui-sdk/react/agent"
import { webmcpBereit } from "./webmcp-laden"

/** Die Brücke für Agenten: liest Zustand und ruft Aktionen der Bedienelemente auf. */
export const agent = createAgent()

Object.assign(window, { agent })

/**
 * WebMCP: Wenn der Browser es kann (z. B. ChatGPT Desktop mit Site Tools),
 * bekommt sein Agent snapshot, query und act. Das Absenden der Anfrage
 * ist mit data-agent-confirm markiert und braucht immer den Menschen.
 */
webmcpBereit.then(() =>
  registerTools(agent, {
    allow: (step) => !step.confirm || window.confirm(step.confirm),
  }),
)

export interface Eintrag {
  id: number
  zeit: Date
  wer: "mensch" | "agent" | "berater"
  was: string
  /** Antwort des Messeberaters (eigener Agent von messestand.now) */
  berater?: { fragen: string[]; faq: { nr: number; frage: string; intern: boolean }[] }
  /** Begründung des Agenten, falls er eine mitgeschickt hat */
  warum?: string
  /** Über welchen Weg: Bedienelement oder WebMCP-Werkzeug */
  weg?: "webmcp"
}

type Listener = (e: Eintrag[]) => void
let eintraege: Eintrag[] = []
const listeners = new Set<Listener>()
let n = 0

function beschreibe(c: ObservedChange) {
  const label = c.label ?? c.component
  const v = c.value
  if (typeof v === "boolean") return `${label}: ${v ? "an" : "aus"}`
  if (v === null || v === undefined || v === "") return `${label} geändert`
  return `${label}: ${String(v)}`
}

// Läuft gerade ein WebMCP-Werkzeug, stammen Änderungen an Bedienelementen vom Agenten
let werkzeugBis = 0
export function werkzeugLaeuft(an: boolean) {
  werkzeugBis = an ? Infinity : Date.now() + 500
}

export function protokolliere(e: Omit<Eintrag, "id" | "zeit">) {
  const jetzt = new Date()
  const oben = eintraege[0]
  // Gleiches Feld in schneller Folge (z. B. Stühle 1, 2, 3 …) zu einer Zeile zusammenfassen
  const feld = (s: string) => s.split(":")[0]
  if (oben && oben.wer === e.wer && !e.warum && !oben.warum && oben.weg === e.weg && feld(oben.was) === feld(e.was) && jetzt.getTime() - oben.zeit.getTime() < 2500) {
    eintraege = [{ ...oben, zeit: jetzt, was: e.was }, ...eintraege.slice(1)]
  } else {
    eintraege = [{ ...e, id: ++n, zeit: jetzt }, ...eintraege].slice(0, 40)
  }
  listeners.forEach((l) => l(eintraege))
}

agent.subscribe((c) => {
  if (c.key === "open" || c.component === "accordion" || !c.label) return
  const wer: Eintrag["wer"] = c.source === "agent" || Date.now() < werkzeugBis ? "agent" : "mensch"
  protokolliere({ wer, was: beschreibe(c), weg: c.source !== "agent" && wer === "agent" ? "webmcp" : undefined })
  // Der Assistent der Seite stellt ein Feld um: passenden Schritt aufklappen und das Feld markieren
  if (c.source === "agent" && c.label) {
    const s = schrittZuFeld(c.label)
    if (s) agentIn(s, beschreibe(c), undefined, c.label)
  }
})

export function abonniereProtokoll(l: Listener) {
  listeners.add(l)
  l(eintraege)
  return () => {
    listeners.delete(l)
  }
}

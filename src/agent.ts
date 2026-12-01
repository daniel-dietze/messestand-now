import { createAgent, registerTools } from "@ui-sdk/react/agent"
import type { ObservedChange } from "@ui-sdk/react/agent"

/** Die Brücke für Agenten: liest Zustand und ruft Aktionen der Bedienelemente auf. */
export const agent = createAgent()

Object.assign(window, { agent })

/**
 * WebMCP: Wenn der Browser es kann (z. B. ChatGPT Desktop mit Site Tools),
 * bekommt sein Agent snapshot, query und act. Das Absenden der Anfrage
 * ist mit data-agent-confirm markiert und braucht immer den Menschen.
 */
registerTools(agent, {
  allow: (step) => !step.confirm || window.confirm(step.confirm),
})

export interface Eintrag {
  id: number
  zeit: Date
  wer: "mensch" | "agent"
  was: string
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

agent.subscribe((c) => {
  if (c.key === "open" || c.label === "Design-Variante") return
  const wer: Eintrag["wer"] = c.source === "agent" ? "agent" : "mensch"
  eintraege = [{ id: ++n, zeit: new Date(), wer, was: beschreibe(c) }, ...eintraege].slice(0, 40)
  listeners.forEach((l) => l(eintraege))
})

export function abonniereProtokoll(l: Listener) {
  listeners.add(l)
  l(eintraege)
  return () => {
    listeners.delete(l)
  }
}

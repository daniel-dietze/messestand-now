/** Verbindung zu n8n (K700): Marke aus Website lesen, Motive mit Runware erzeugen. */
const N8N = "https://hitch.meinhausbau.info/webhook"

export interface MarkeAusWebsite {
  ok: boolean
  fehler?: string
  url: string
  name: string
  beschreibung: string
  farbe1: string
  farbe2: string
  schrift: string | null
  logo: string | null
}

async function post<T>(pfad: string, body: unknown, ms: number): Promise<T> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), ms)
  try {
    const r = await fetch(`${N8N}/${pfad}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctl.signal,
    })
    const j = await r.json().catch(() => null)
    if (!j) throw new Error("Der Dienst hat keine lesbare Antwort geschickt.")
    if (!r.ok || j.ok === false) throw new Error(j.fehler || "Der Dienst hat die Anfrage abgelehnt.")
    return j as T
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new Error("Das hat zu lange gedauert. Versuch es noch einmal.")
    if (e instanceof TypeError) throw new Error("Der Dienst ist von hier aus nicht erreichbar. In der Vorschau ist das gesperrt, auf messestand.now funktioniert es.")
    throw e
  } finally {
    clearTimeout(timer)
  }
}

/** Kurzer Markenname: Seitentitel, wenn er knapp ist, sonst die Domain */
function markenname(name: string, url: string) {
  if (name && name.split(/\s+/).length <= 3) return name
  const host = url.replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/.]/)[0]
  return host ? host.charAt(0).toUpperCase() + host.slice(1) : name
}

export async function markeLesen(url: string) {
  const m = await post<MarkeAusWebsite>("messestand-marke", { url }, 60_000)
  return { ...m, name: markenname(m.name, m.url) }
}

export async function motiveErzeugen(body: {
  marke: string
  thema: string
  beschreibung: string
  farbe1: string
  farbe2: string
  stil: string
  waende: { id: string; breite: number; hoehe: number }[]
}) {
  const r = await post<{ ok: boolean; motive: Record<string, string> }>("messestand-motive", body, 240_000)
  return r.motive
}

/** Lädt eine Google-Schrift nach. Gibt den Namen zurück, wenn sie verfügbar ist. */
export async function ladeGoogleSchrift(family: string) {
  const id = `gf-${family.replace(/\s+/g, "-")}`
  if (!document.getElementById(id)) {
    const link = document.createElement("link")
    link.id = id
    link.rel = "stylesheet"
    link.href = `https://fonts.googleapis.com/css2?family=${family.trim().replace(/\s+/g, "+")}:wght@400;700;800&display=swap`
    document.head.appendChild(link)
    await new Promise((r) => {
      link.onload = r
      link.onerror = r
      setTimeout(r, 4000)
    })
  }
  try {
    await document.fonts.load(`800 40px "${family}"`)
  } catch {
    /* egal */
  }
  return document.fonts.check(`800 40px "${family}"`) ? family : null
}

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
  /** Logo aus dem Screenshot, freigestellt */
  logo: string | null
  /** Logo-Datei der Website, falls sie sich laden ließ */
  logoDatei: string | null
  bildsprache: string
  elemente: string[]
  /** Referenzbilder bei Runware (UUIDs) für die Motive */
  referenzen: string[]
  begruendung: string
  paletten: { name: string; farbe1: string; farbe2: string }[]
}

/** Was die Motiv-Erzeugung von der Marke braucht */
export interface MarkenInfo {
  /** Sechs Paletten aus der Marke */
  paletten: { label: string; farbe1: string; farbe2: string }[]
  beschreibung: string
  bildsprache: string
  elemente: string[]
  referenzen: string[]
}

export const LEERE_MARKE: MarkenInfo = { paletten: [], beschreibung: "", bildsprache: "", elemente: [], referenzen: [] }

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
  const m = await post<MarkeAusWebsite>("messestand-marke", { url }, 120_000)
  return { ...m, name: markenname(m.name, m.url), logo: await besseresLogo(m.logo, m.logoDatei) }
}

/** Nimmt die Logo-Datei der Website, wenn sie deutlich schärfer ist als der Ausschnitt aus dem Screenshot. */
async function besseresLogo(ausschnitt: string | null, datei: string | null) {
  const breite = (src: string | null) =>
    new Promise<number>((resolve) => {
      if (!src) return resolve(0)
      const img = new Image()
      img.onload = () => resolve(src.startsWith("data:image/svg") ? 4000 : img.naturalWidth)
      img.onerror = () => resolve(0)
      img.src = src
    })
  const [a, d] = await Promise.all([breite(ausschnitt), breite(datei)])
  if (d > 0 && d >= a * 1.5) return datei
  return a > 0 ? ausschnitt : datei
}

export async function motiveErzeugen(body: {
  marke: string
  thema: string
  beschreibung: string
  farbe1: string
  farbe2: string
  stil: string
  bildsprache: string
  elemente: string[]
  referenzen: string[]
  waende: { id: string; breite: number; hoehe: number }[]
}) {
  const r = await post<{ ok: boolean; motive: Record<string, string> }>("messestand-motive", body, 240_000)
  return r.motive
}

export interface Beratung {
  ok: boolean
  antwort: string
  fragen_an_nutzer: string[]
  vorschlaege: { werkzeug: string; was: string; warum: string }[]
  hinweis: string
}

/** Fragt den Messeberater (n8n + Wissensbasis + Gemini) */
export async function beratungFragen(body: {
  frage: string
  stand: unknown
  marke: unknown
  verlauf: { frage: string; antwort: string }[]
}) {
  return await post<Beratung>("messestand-beratung", body, 60_000)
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

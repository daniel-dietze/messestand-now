/**
 * Speichert den aktuellen Stand im Browser (IndexedDB), damit er ein Neuladen übersteht.
 * IndexedDB statt localStorage, weil Motive, Logos und 3D-Modelle schnell mehrere MB groß sind.
 */
import type { StandConfig } from "./config"
import type { MarkenInfo } from "./dienste"

export type Gespeichert = { version: 1; c: StandConfig; marke: MarkenInfo; zeit: number }

const DB = "messestand-now"
const STORE = "stand"
const KEY = "aktuell"

function oeffne(): Promise<IDBDatabase> {
  return new Promise((ok, fehler) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fehler(r.error)
  })
}

async function mitStore<T>(modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await oeffne()
  try {
    return await new Promise<T>((ok, fehler) => {
      const t = db.transaction(STORE, modus)
      const r = f(t.objectStore(STORE))
      t.oncomplete = () => ok(r.result)
      t.onerror = () => fehler(t.error)
      t.onabort = () => fehler(t.error)
    })
  } finally {
    db.close()
  }
}

export async function ladeStand(): Promise<Gespeichert | null> {
  try {
    const s = await mitStore<Gespeichert | undefined>("readonly", (st) => st.get(KEY))
    return s && s.version === 1 ? s : null
  } catch {
    return null
  }
}

let wartet: number | undefined
let offen: Gespeichert | null = null

function schreibe() {
  window.clearTimeout(wartet)
  if (!offen) return
  const daten = offen
  offen = null
  mitStore("readwrite", (st) => st.put(daten, KEY)).catch((e) => {
    // Speicher voll oder privates Fenster: dann eben nicht
    console.warn("Stand nicht gespeichert", e)
  })
}

/** Speichert verzögert, damit schnelle Änderungen (Regler ziehen) nicht jedes Mal schreiben */
export function speichereStand(c: StandConfig, marke: MarkenInfo) {
  offen = { version: 1, c, marke, zeit: Date.now() }
  window.clearTimeout(wartet)
  wartet = window.setTimeout(schreibe, 300)
}

// Vor dem Verlassen oder Neuladen sofort schreiben, was noch wartet
window.addEventListener("pagehide", schreibe)
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") schreibe()
})

export async function loescheStand() {
  window.clearTimeout(wartet)
  offen = null
  try {
    await mitStore("readwrite", (st) => st.delete(KEY))
  } catch {
    /* egal */
  }
}

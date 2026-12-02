/**
 * Verbindet die WebMCP-Werkzeuge mit Zustand, der in einzelnen Komponenten lebt
 * (Blickwinkel der Bühne, Angebotsformular). Die Komponenten tragen sich hier ein.
 */
import type { Blick } from "./Booth3D"

export type FormularDaten = { name?: string; email?: string; messe?: string }

export const bruecke: {
  blick?: (b: Blick) => void
  formular?: (d: FormularDaten) => void
} = {}

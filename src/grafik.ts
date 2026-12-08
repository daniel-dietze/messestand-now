import { useEffect, useState } from "react"
import * as THREE from "three"

const bildCache = new Map<string, Promise<HTMLImageElement>>()

export function ladeBild(url: string) {
  if (!bildCache.has(url)) {
    bildCache.set(
      url,
      new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = reject
        img.src = url
      }),
    )
  }
  return bildCache.get(url)!
}

export interface GrafikInput {
  breite: number // Meter
  hoehe: number // Meter
  farbe1: string
  farbe2: string
  firma: string
  logo: string | null
  motiv: string | null
  schrift: string | null
  /** Anteil der Breite, um den der Inhalt nach rechts rückt (z. B. wegen Kabine) */
  versatz?: number
  /** "wand": großes Motiv; "front": Thekenfront; "screen": Bildschirm-Inhalt */
  art: "wand" | "front" | "screen" | "seite" | "stele"
}

function cover(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height)
  const iw = img.width * s
  const ih = img.height * s
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
}

function contain(g: CanvasRenderingContext2D, img: HTMLImageElement, cx: number, cy: number, maxW: number, maxH: number) {
  const s = Math.min(maxW / img.width, maxH / img.height)
  const iw = img.width * s
  const ih = img.height * s
  g.drawImage(img, cx - iw / 2, cy - ih / 2, iw, ih)
}

/** Mittlere Helligkeit der sichtbaren Logo-Pixel (0 bis 1) */
const logoHell = new WeakMap<HTMLImageElement, number>()
function helligkeitLogo(img: HTMLImageElement) {
  if (logoHell.has(img)) return logoHell.get(img)!
  let wert = 0.5
  try {
    const c = document.createElement("canvas")
    c.width = 64
    c.height = Math.max(1, Math.round((64 * img.height) / img.width))
    const g = c.getContext("2d")!
    g.drawImage(img, 0, 0, c.width, c.height)
    const d = g.getImageData(0, 0, c.width, c.height).data
    let summe = 0
    let n = 0
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue
      summe += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255
      n++
    }
    // Logo ohne Transparenz: eigener Hintergrund, keine Platte nötig
    wert = n > d.length / 4 * 0.92 ? -1 : n ? summe / n : 0.5
  } catch {
    wert = 0.5
  }
  logoHell.set(img, wert)
  return wert
}

function helligkeitHex(hex: string) {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16)
  if (Number.isNaN(n)) return 0.5
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
}

/** Logo zeichnen; hebt es sich nicht vom Grund ab, kommt eine Platte dahinter. */
function zeigeLogo(g: CanvasRenderingContext2D, img: HTMLImageElement, cx: number, cy: number, maxW: number, maxH: number, grund: string, aufMotiv: boolean) {
  const l = helligkeitLogo(img)
  const bg = aufMotiv ? 0.25 : helligkeitHex(grund)
  if (l >= 0 && Math.abs(l - bg) < 0.4) {
    const s = Math.min(maxW / img.width, maxH / img.height)
    const iw = img.width * s
    const ih = img.height * s
    const pad = ih * 0.35
    g.save()
    g.fillStyle = l < 0.5 ? "rgba(255,255,255,0.94)" : "rgba(10,14,24,0.88)"
    g.beginPath()
    g.roundRect(cx - iw / 2 - pad, cy - ih / 2 - pad, iw + pad * 2, ih + pad * 2, pad * 0.6)
    g.fill()
    g.restore()
    contain(g, img, cx, cy, maxW, maxH)
    return
  }
  contain(g, img, cx, cy, maxW, maxH)
}

function schriftVon(f: string | null) {
  return f ? `"${f}", "Archivo Variable", sans-serif` : `"Archivo Variable", sans-serif`
}

/** Zeichnet eine Grafik in Markenoptik und gibt sie als Textur zurück. */
/**
 * Bildschirm: immer eine eigene Illustration auf der Kontrastfarbe der Marke (farbe2),
 * damit sich der Fernseher klar von der Wand mit dem Motiv abhebt.
 */
function bildschirm(g: CanvasRenderingContext2D, w: number, h: number, i: GrafikInput, logo: HTMLImageElement | null) {
  const hell = helligkeitHex(i.farbe2) > 0.6
  const tinte = hell ? "#15181D" : "#ffffff"
  g.fillStyle = i.farbe2
  g.fillRect(0, 0, w, h)
  // Punktraster als ruhige Fläche
  g.fillStyle = hell ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.1)"
  const raster = Math.max(8, Math.round(h / 22))
  for (let x = raster / 2; x < w; x += raster) for (let y = raster / 2; y < h; y += raster) g.fillRect(x, y, 2, 2)
  // Illustration: großer Kreis in der Hauptfarbe, Bühnenbogen, Lichtkegel
  const r = h * 0.42
  const kx = w * 0.7
  const ky = h * 0.55
  g.fillStyle = i.farbe1
  g.beginPath()
  g.arc(kx, ky, r, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = tinte
  g.lineWidth = Math.max(3, h * 0.018)
  g.beginPath()
  g.arc(kx, ky, r * 1.22, Math.PI * 1.05, Math.PI * 1.95)
  g.stroke()
  g.fillStyle = hell ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.22)"
  g.beginPath()
  g.moveTo(kx - r * 0.15, ky - r * 1.05)
  g.lineTo(kx - r * 0.75, ky + r * 0.9)
  g.lineTo(kx + r * 0.45, ky + r * 0.9)
  g.closePath()
  g.fill()
  // Wellenlinie unten
  g.strokeStyle = i.farbe1
  g.lineWidth = Math.max(4, h * 0.03)
  g.beginPath()
  for (let x = 0; x <= w * 0.5; x += 4) {
    const y = h * 0.82 + Math.sin((x / w) * Math.PI * 6) * h * 0.035
    if (x === 0) g.moveTo(x, y)
    else g.lineTo(x, y)
  }
  g.stroke()
  // Marke links oben: Logo, sonst Firmenname
  const text = i.firma.trim()
  if (logo) zeigeLogo(g, logo, w * 0.24, h * 0.3, w * 0.36, h * 0.28, i.farbe2, false)
  else if (text) {
    let size = Math.round(h * 0.13)
    g.font = `800 ${size}px ${schriftVon(i.schrift)}`
    while (g.measureText(text).width > w * 0.42 && size > 12) {
      size -= 2
      g.font = `800 ${size}px ${schriftVon(i.schrift)}`
    }
    g.fillStyle = tinte
    g.textAlign = "left"
    g.textBaseline = "middle"
    g.fillText(text, w * 0.06, h * 0.3)
  }
}

export async function zeichne(i: GrafikInput): Promise<THREE.CanvasTexture> {
  const pxProM = i.art === "front" || i.art === "screen" ? 220 : 160
  const w = Math.max(64, Math.min(2048, Math.round(i.breite * pxProM)))
  const h = Math.max(64, Math.min(2048, Math.round(i.hoehe * pxProM)))
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const g = c.getContext("2d")!
  await document.fonts.ready

  const [logo, motiv] = await Promise.all([
    i.logo ? ladeBild(i.logo).catch(() => null) : null,
    i.motiv ? ladeBild(i.motiv).catch(() => null) : null,
  ])

  if (i.art === "screen") {
    bildschirm(g, w, h, i, logo)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }

  // Grund
  g.fillStyle = i.farbe1
  g.fillRect(0, 0, w, h)
  if (motiv) {
    cover(g, motiv, 0, 0, w, h)
    const grad = g.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, "rgba(0,0,0,0.35)")
    grad.addColorStop(0.45, "rgba(0,0,0,0)")
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
  } else if (i.art === "wand" || i.art === "stele") {
    // Ruhiger Verlauf und ein Akzentstreifen in der Sekundärfarbe
    const grad = g.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, "rgba(255,255,255,0.16)")
    grad.addColorStop(0.6, "rgba(255,255,255,0)")
    grad.addColorStop(1, "rgba(0,0,0,0.12)")
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    g.fillStyle = i.farbe2
    g.fillRect(0, h * 0.9, w, h * 0.1)
  } else if (i.art === "front") {
    g.fillStyle = i.farbe2
    g.fillRect(0, h * 0.86, w, h * 0.14)
  }

  const cx = w * (0.5 + (i.versatz ?? 0))
  const text = i.firma.trim()

  if (i.art === "wand" || i.art === "seite") {
    const oben = h * (i.art === "seite" ? 0.12 : 0.07)
    let y = oben
    if (logo) {
      const lh = h * (i.art === "seite" ? 0.14 : 0.1)
      zeigeLogo(g, logo, cx, y + lh / 2, w * Math.min(0.5, 0.9 - Math.abs(i.versatz ?? 0) * 2), lh, i.farbe1, !!motiv)
      y += lh + h * 0.03
    }
    if (text && i.art === "wand" && !logo) {
      let size = Math.round(h * (logo ? 0.075 : 0.1))
      g.font = `800 ${size}px ${schriftVon(i.schrift)}`
      while (g.measureText(text).width > w * (0.78 - Math.abs(i.versatz ?? 0) * 2) && size > 16) {
        size -= 2
        g.font = `800 ${size}px ${schriftVon(i.schrift)}`
      }
      g.fillStyle = !motiv && helligkeitHex(i.farbe1) > 0.62 ? "#15181D" : "#ffffff"
      g.textAlign = "center"
      g.textBaseline = "top"
      g.shadowColor = "rgba(0,0,0,0.25)"
      g.shadowBlur = motiv ? 12 : 0
      g.fillText(text, cx, y)
      g.shadowBlur = 0
    }
  } else if (i.art === "stele") {
    // Logo im oberen Band, darunter hängt das Großbild
    if (logo) zeigeLogo(g, logo, w / 2, h * 0.09, w * 0.6, h * 0.1, i.farbe1, !!motiv)
    else if (text) {
      let size = Math.round(h * 0.08)
      g.font = `800 ${size}px ${schriftVon(i.schrift)}`
      while (g.measureText(text).width > w * 0.8 && size > 12) {
        size -= 2
        g.font = `800 ${size}px ${schriftVon(i.schrift)}`
      }
      g.fillStyle = !motiv && helligkeitHex(i.farbe1) > 0.62 ? "#15181D" : "#ffffff"
      g.textAlign = "center"
      g.textBaseline = "middle"
      g.fillText(text, w / 2, h * 0.09)
    }
  } else if (i.art === "front") {
    if (logo) zeigeLogo(g, logo, w / 2, h * 0.42, w * 0.6, h * 0.42, i.farbe1, false)
    else if (text) {
      let size = Math.round(h * 0.2)
      g.font = `800 ${size}px ${schriftVon(i.schrift)}`
      while (g.measureText(text).width > w * 0.82 && size > 12) {
        size -= 2
        g.font = `800 ${size}px ${schriftVon(i.schrift)}`
      }
      g.fillStyle = "#ffffff"
      g.textAlign = "center"
      g.textBaseline = "middle"
      g.fillText(text, w / 2, h * 0.42)
    }
  }

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** React-Hook: Textur neu zeichnen, wenn sich die Eingaben ändern. */
export function useGrafik(i: GrafikInput) {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null)
  const key = JSON.stringify({ ...i, breite: Math.round(i.breite * 10), hoehe: Math.round(i.hoehe * 10) })
  useEffect(() => {
    let alive = true
    zeichne(i).then((t) => {
      if (!alive) {
        t.dispose()
        return
      }
      setTex((old) => {
        old?.dispose()
        return t
      })
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return tex
}

export { ladeSchrift, registriereSchrift } from "./schrift"

// Schriften registrieren – bewusst ohne three.js, damit es nicht im Start-Bundle landet

/** Eine hochgeladene Schriftdatei im Browser registrieren. Gibt Namen und data:-URL zurück. */
export async function ladeSchrift(file: File) {
  const name = `Marke ${Date.now()}`
  const daten = await new Promise<string>((ok, fehler) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => fehler(r.error)
    r.readAsDataURL(file)
  })
  await registriereSchrift(name, daten)
  return { name, daten }
}

/** Schrift aus einer data:-URL registrieren, z. B. nach dem Neuladen */
export async function registriereSchrift(name: string, daten: string) {
  if ([...document.fonts].some((f) => f.family === name || f.family === `"${name}"`)) return
  const face = new FontFace(name, `url(${daten})`)
  await face.load()
  document.fonts.add(face)
}

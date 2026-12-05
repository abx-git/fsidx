/** Skalierung, damit Inhalt (bei scale 1) in die verfügbare Fläche passt (vergrößern und verkleinern). */
export function computePresentationFitScale(
  availWidth: number,
  availHeight: number,
  contentWidth: number,
  contentHeight: number,
  padding = 32,
): number {
  const w = availWidth - padding * 2
  const h = availHeight - padding * 2
  if (w <= 0 || h <= 0 || contentWidth <= 0 || contentHeight <= 0) return 1
  return Math.min(w / contentWidth, h / contentHeight)
}

/** Volle Bühnenbreite: nur an der Breite ausrichten (lange Folien scrollen vertikal). */
export function computePresentationWidthScale(
  availWidth: number,
  contentWidth: number,
  padding = 32,
): number {
  const w = availWidth - padding * 2
  if (w <= 0 || contentWidth <= 0) return 1
  return w / contentWidth
}
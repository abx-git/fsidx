/**
 * Teilt Markdown in Präsentationsfolien.
 * Folientrenner: eigene Zeile mit ---, *** oder ___ (GFM-Thematic-Break, Marp-kompatibel).
 */
export function splitMarkdownIntoSlides(source: string): string[] {
  const text = source.replace(/\r\n/g, '\n').trim()
  if (!text) return ['']

  const parts = text.split(/\n\s*[-*_]{3,}\s*(?:\n|$)/)
  const slides = parts.map((part) => part.trim()).filter((part) => part.length > 0)
  return slides.length > 0 ? slides : [text]
}
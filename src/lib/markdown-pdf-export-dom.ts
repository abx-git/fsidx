/** DOM-Vorbereitung für PDF: keine Eingabefelder, nur gerenderte Schichten. */
export function prepareMarkdownRootForPdf(root: HTMLElement): void {
  root.querySelectorAll('textarea[data-md-session-id]').forEach((el) => el.remove())
  root.querySelectorAll('.md-inline-edit-stack').forEach((stack) => {
    const layer = stack.querySelector('.md-inline-render-layer')
    if (layer) stack.replaceWith(layer.cloneNode(true))
  })
  root.querySelectorAll('[data-md-block-edit]').forEach((el) => {
    el.removeAttribute('data-md-block-edit')
  })
  root.querySelectorAll('.md-inline-ghost-field').forEach((el) => el.remove())
}

const MODERN_COLOR_FN = /oklch|oklab|lab\(|lch\(|color-mix/i

/** Keine festen Breiten übernehmen — verursacht rechts abgeschnittenen Text im PDF. */
const CANVAS_INLINE_PROPS = [
  'color',
  'background-color',
  'background-image',
  'border',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-radius',
  'border-left-width',
  'border-left-style',
  'border-left-color',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'display',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant',
  'line-height',
  'letter-spacing',
  'text-align',
  'text-decoration',
  'text-decoration-line',
  'text-transform',
  'list-style-type',
  'list-style-position',
  'list-style-image',
  'opacity',
  'box-shadow',
  'fill',
  'stroke',
  'vertical-align',
  'white-space',
  'overflow',
  'overflow-x',
  'flex-direction',
  'gap',
  'border-collapse',
  'table-layout',
] as const

function hasUnsupportedColor(value: string): boolean {
  return MODERN_COLOR_FN.test(value)
}

function applyComputedAsInline(source: Element, target: HTMLElement | SVGElement): void {
  const cs = window.getComputedStyle(source)
  const style = target.style

  for (const prop of CANVAS_INLINE_PROPS) {
    const val = cs.getPropertyValue(prop)
    if (!val) continue
    if (prop === 'background-image' && val !== 'none') {
      if (hasUnsupportedColor(val)) {
        style.setProperty('background-image', 'none')
        style.setProperty('background-color', cs.backgroundColor)
      } else {
        style.setProperty(prop, val)
      }
      continue
    }
    if (prop === 'box-shadow' && val !== 'none' && hasUnsupportedColor(val)) {
      continue
    }
    if (hasUnsupportedColor(val)) continue
    style.setProperty(prop, val)
  }

  if (target instanceof HTMLElement) {
    target.removeAttribute('class')
  }
}

function walkPairInline(source: Element, target: Element): void {
  if (target instanceof HTMLElement || target instanceof SVGElement) {
    applyComputedAsInline(source, target)
  }
  const sourceKids = [...source.children]
  const targetKids = [...target.children]
  for (let i = 0; i < sourceKids.length; i++) {
    const t = targetKids[i]
    if (t) walkPairInline(sourceKids[i]!, t)
  }
}

export function inlineCanvasSafeStylesFromPair(
  sourceRoot: HTMLElement,
  targetRoot: HTMLElement,
): void {
  walkPairInline(sourceRoot, targetRoot)
}

export function inlineCanvasSafeStyles(root: HTMLElement): void {
  inlineCanvasSafeStylesFromPair(root, root)
}

export function scaleInlineFontSizes(root: HTMLElement, factor: number): void {
  if (Math.abs(factor - 1) < 0.01) return
  const nodes: Element[] = [root, ...root.querySelectorAll('*')]
  for (const el of nodes) {
    const html = el as HTMLElement
    const fs = html.style.fontSize
    if (!fs) continue
    const px = Number.parseFloat(fs)
    if (Number.isFinite(px)) html.style.fontSize = `${px * factor}px`
  }
}

export function clampExportLayoutWidths(root: HTMLElement, contentWidthPx: number): void {
  const px = `${Math.round(contentWidthPx)}px`
  root.style.width = '100%'
  root.style.maxWidth = px
  root.style.boxSizing = 'border-box'
  root.style.overflow = 'visible'
  root.style.wordBreak = 'break-word'
  root.style.overflowWrap = 'break-word'

  for (const el of root.querySelectorAll('*')) {
    const html = el as HTMLElement
    html.style.maxWidth = '100%'
    html.style.boxSizing = 'border-box'
    if (html.style.width) {
      const w = Number.parseFloat(html.style.width)
      if (Number.isFinite(w) && w > contentWidthPx) {
        html.style.width = 'auto'
      }
    }
  }

  for (const img of root.querySelectorAll('img, svg, table, pre')) {
    const html = img as HTMLElement
    html.style.maxWidth = '100%'
  }
}

export function attachPdfExportTypography(host: HTMLElement): void {
  if (host.querySelector('[data-pdf-export-style]')) return
  const style = document.createElement('style')
  style.setAttribute('data-pdf-export-style', '1')
  style.textContent = `
.pdf-export-host article { color: #18181b; background: #ffffff; }
.pdf-export-host h1 { font-size: 1.55em; font-weight: 600; margin: 1.15em 0 0.45em; line-height: 1.3; }
.pdf-export-host h2 { font-size: 1.3em; font-weight: 600; margin: 1em 0 0.4em; line-height: 1.35; }
.pdf-export-host h3, .pdf-export-host h4 { font-size: 1.12em; font-weight: 600; margin: 0.9em 0 0.35em; }
.pdf-export-host p { margin: 0.65em 0; line-height: 1.65; }
.pdf-export-host strong, .pdf-export-host b { font-weight: 600; }
.pdf-export-host em, .pdf-export-host i { font-style: italic; }
.pdf-export-host ul { list-style-type: disc; list-style-position: outside; padding-left: 1.5em; margin: 0.65em 0; }
.pdf-export-host ol { list-style-type: decimal; list-style-position: outside; padding-left: 1.5em; margin: 0.65em 0; }
.pdf-export-host li { margin: 0.2em 0; }
.pdf-export-host li > p { margin: 0.25em 0; }
.pdf-export-host blockquote { border-left: 3px solid #10b981; padding-left: 1em; margin: 0.75em 0; color: #52525b; }
.pdf-export-host code { font-family: ui-monospace, monospace; font-size: 0.9em; background: #f4f4f5; padding: 0.12em 0.32em; border-radius: 4px; }
.pdf-export-host pre { overflow-x: auto; background: #18181b; color: #e4e4e7; padding: 0.85em; border-radius: 8px; font-size: 0.85em; margin: 0.75em 0; }
.pdf-export-host pre code { background: transparent; padding: 0; color: inherit; }
.pdf-export-host hr { border: none; border-top: 1px solid #e4e4e7; margin: 1.25em 0; }
.pdf-export-host a { color: #059669; text-decoration: underline; }
`
  host.prepend(style)
}

export function applyPdfExportHostLayout(
  host: HTMLElement,
  article: HTMLElement,
  contentWidthPx: number,
  fontSizePt: number,
): void {
  host.style.width = `${Math.round(contentWidthPx)}px`
  host.style.maxWidth = `${Math.round(contentWidthPx)}px`
  host.style.overflow = 'visible'

  article.style.width = '100%'
  article.style.maxWidth = '100%'
  article.style.boxSizing = 'border-box'
  article.style.margin = '0'
  article.style.padding = '0'
  article.style.fontSize = `${fontSizePt}pt`
  article.style.lineHeight = '1.65'
  article.style.overflow = 'visible'
}

export function stripStylesheetsInClone(doc: Document): void {
  doc.querySelectorAll('style, link[rel="stylesheet"]').forEach((el) => el.remove())
}

export function waitForImages(root: ParentNode, timeoutMs = 12_000): Promise<void> {
  const imgs = [...root.querySelectorAll('img')]
  if (imgs.length === 0) return Promise.resolve()
  return new Promise((resolve) => {
    let pending = imgs.length
    const done = () => {
      pending -= 1
      if (pending <= 0) resolve()
    }
    const timer = window.setTimeout(resolve, timeoutMs)
    for (const img of imgs) {
      if (img.complete) done()
      else {
        img.addEventListener('load', done, { once: true })
        img.addEventListener('error', done, { once: true })
      }
    }
    if (pending <= 0) {
      window.clearTimeout(timer)
      resolve()
    }
  })
}

export async function waitForDiagramsReady(root: ParentNode, maxMs = 15_000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < maxMs) {
    const loading = root.querySelector(
      '.diagram-mermaid .animate-spin, .diagram-plantuml [alt="PlantUML-Diagramm"][src=""]',
    )
    const mermaidHosts = root.querySelectorAll('.diagram-mermaid')
    let mermaidPending = false
    for (const host of mermaidHosts) {
      if (!host.querySelector('svg') && host.textContent?.includes('Diagramm wird gerendert')) {
        mermaidPending = true
      }
    }
    if (!loading && !mermaidPending) return
    await new Promise((r) => window.setTimeout(r, 120))
  }
}

export async function waitForPaint(frames = 2): Promise<void> {
  for (let i = 0; i < frames; i++) {
    await new Promise<void>((r) => requestAnimationFrame(() => r()))
  }
}

export function pdfBaseName(fileName: string): string {
  const base = fileName.replace(/\.md$/i, '').trim() || 'document'
  return base.replace(/[^\wÄÖÜäöüß .-]+/g, '_').slice(0, 120)
}

export function finalizeExportArticle(article: HTMLElement, contentWidthPx: number): void {
  clampExportLayoutWidths(article, contentWidthPx)
}
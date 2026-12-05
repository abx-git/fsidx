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
  'width',
  'height',
  'max-width',
  'min-height',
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

/**
 * Kopiert berechnete Styles (rgb) von der Live-Vorschau auf den Export-Klon.
 */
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
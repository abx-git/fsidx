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

/** Seitenränder kommen aus html2pdf — Vorschau-Padding nicht mit exportieren. */
export function normalizePdfExportArticleBox(
  article: HTMLElement,
  contentWidthPx: number,
): void {
  const w = `${Math.round(contentWidthPx)}px`
  article.style.margin = '0'
  article.style.padding = '0'
  article.style.width = '100%'
  article.style.maxWidth = w
  article.style.boxSizing = 'border-box'
  article.style.overflow = 'visible'
}

export function clampExportLayoutWidths(root: HTMLElement, contentWidthPx: number): void {
  const px = `${Math.round(contentWidthPx)}px`
  root.style.width = '100%'
  root.style.maxWidth = px
  root.style.boxSizing = 'border-box'
  root.style.overflow = 'visible'
  root.style.wordBreak = 'break-word'
  root.style.overflowWrap = 'anywhere'

  for (const el of root.querySelectorAll('*')) {
    const html = el as HTMLElement
    html.style.maxWidth = '100%'
    html.style.boxSizing = 'border-box'
    html.style.minWidth = '0'
    if (html.style.width) {
      const w = Number.parseFloat(html.style.width)
      if (Number.isFinite(w) && w > contentWidthPx) {
        html.style.width = 'auto'
      }
    }
  }

  for (const el of root.querySelectorAll('pre, code, table, img, svg')) {
    const html = el as HTMLElement
    html.style.maxWidth = '100%'
    if (el instanceof HTMLElement && el.tagName === 'PRE') {
      html.style.whiteSpace = 'pre-wrap'
      html.style.wordBreak = 'break-word'
      html.style.overflowWrap = 'anywhere'
      html.style.overflowX = 'visible'
    }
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
.pdf-export-host p { margin: 0.65em 0; line-height: 1.65; break-inside: avoid-page; page-break-inside: avoid; }
.pdf-export-host strong, .pdf-export-host b { font-weight: 600; }
.pdf-export-host em, .pdf-export-host i { font-style: italic; }
.pdf-export-host ul:not(.contains-task-list) { list-style: none; padding-left: 0; margin: 0.65em 0; }
.pdf-export-host ol:not(.contains-task-list) { list-style: none; padding-left: 0; margin: 0.65em 0; }
.pdf-export-host [data-pdf-list-row] { line-height: 1.65; }
.pdf-export-host [data-pdf-list-marker] { color: #18181b; }
.pdf-export-host blockquote { border-left: 3px solid #10b981; padding-left: 1em; margin: 0.75em 0; color: #52525b; }
.pdf-export-host code { font-family: ui-monospace, monospace; font-size: 0.9em; background: #f4f4f5; padding: 0.12em 0.32em; border-radius: 4px; }
.pdf-export-host pre {
  white-space: pre-wrap;
  word-break: break-word;
  overflow-x: visible;
  overflow-wrap: anywhere;
  background: #18181b;
  color: #e4e4e7;
  padding: 0.85em;
  border-radius: 8px;
  font-size: 0.85em;
  margin: 0.75em 0;
}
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

const LEADING_MD_BULLET = /^\s*[-*+]\s+/

function stripLeadingMarkdownBullet(root: HTMLElement): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const first = walker.nextNode() as Text | null
  if (!first?.data) return
  const next = first.data.replace(LEADING_MD_BULLET, '')
  if (next !== first.data) first.data = next
}

/** html2canvas/html2pdf render ::marker poorly; use flex rows with • / 1. prefixes. */
export function preparePdfLists(article: HTMLElement): void {
  for (const list of article.querySelectorAll('ul, ol')) {
    const listEl = list as HTMLElement
    if (listEl.classList.contains('contains-task-list')) continue

    const ordered = list.tagName === 'OL'
    let index = 0

    for (const rawLi of list.querySelectorAll(':scope > li')) {
      const li = rawLi as HTMLElement
      if (li.classList.contains('task-list-item')) continue
      if (li.dataset.pdfListPrepared === '1') continue
      li.dataset.pdfListPrepared = '1'
      index += 1

      const glyph = ordered ? `${index}.` : '•'
      li.style.listStyle = 'none'
      li.style.display = 'block'
      li.style.margin = '0.35em 0'

      const paras = [...li.querySelectorAll(':scope > p')]
      const row = document.createElement('div')
      row.setAttribute('data-pdf-list-row', '1')
      row.style.display = 'flex'
      row.style.alignItems = 'flex-start'
      row.style.gap = '0.5em'
      row.style.lineHeight = '1.65'

      const mark = document.createElement('span')
      mark.setAttribute('data-pdf-list-marker', '1')
      mark.style.flexShrink = '0'
      mark.style.width = ordered ? '1.35em' : '0.85em'
      mark.textContent = glyph

      const body = document.createElement('div')
      body.style.flex = '1'
      body.style.minWidth = '0'

      if (paras.length > 0) {
        for (let i = 0; i < paras.length; i++) {
          const p = paras[i]!
          if (i === 0) stripLeadingMarkdownBullet(p as HTMLElement)
          const block = document.createElement('div')
          block.style.margin = i === 0 ? '0' : '0.35em 0 0 0'
          while (p.firstChild) block.appendChild(p.firstChild)
          body.appendChild(block)
          p.remove()
        }
      } else {
        stripLeadingMarkdownBullet(li)
        const movable = [...li.childNodes].filter((n) => n !== row)
        for (const n of movable) body.appendChild(n)
      }

      row.append(mark, body)
      li.appendChild(row)
    }

    listEl.style.listStyle = 'none'
    listEl.style.paddingLeft = '0'
    listEl.style.margin = '0.65em 0'
  }
}

export function finalizeExportArticle(article: HTMLElement, contentWidthPx: number): void {
  normalizePdfExportArticleBox(article, contentWidthPx)
  clampExportLayoutWidths(article, contentWidthPx)
  preparePdfLists(article)
}

export function setRangeBoundaryAtCharOffset(
  range: Range,
  root: HTMLElement,
  offset: number,
  which: 'start' | 'end',
): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let left = Math.max(0, offset)
  let text: Text | null
  while ((text = walker.nextNode() as Text | null)) {
    const len = text.data.length
    if (left <= len) {
      if (which === 'start') range.setStart(text, left)
      else range.setEnd(text, left)
      return
    }
    left -= len
  }
  const idx = root.childNodes.length
  if (which === 'start') range.setStart(root, idx)
  else range.setEnd(root, idx)
}

function measurePrefixHeight(container: HTMLElement, charCount: number): number {
  if (charCount <= 0) return 0
  const range = document.createRange()
  range.setStart(container, 0)
  setRangeBoundaryAtCharOffset(range, container, charCount, 'end')
  const rects = range.getClientRects()
  if (rects.length > 0) {
    const top = rects[0]!.top
    const bottom = rects[rects.length - 1]!.bottom
    return bottom - top
  }
  return range.getBoundingClientRect().height
}

function splitParagraphOnce(p: HTMLParagraphElement, maxHeight: number): boolean {
  const full = p.textContent ?? ''
  const total = full.length
  if (total < 2) return false

  let lo = 1
  let hi = total - 1
  let best = 0
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2)
    const h = measurePrefixHeight(p, mid)
    if (h <= maxHeight) {
      best = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  if (best < 1) return false

  let breakAt = best
  const head = full.slice(0, best)
  const space = head.lastIndexOf(' ')
  if (space >= Math.max(1, Math.floor(best * 0.2))) breakAt = space + 1
  if (breakAt <= 0 || breakAt >= total) return false

  const range = document.createRange()
  setRangeBoundaryAtCharOffset(range, p, breakAt, 'start')
  range.setEndAfter(p.lastChild ?? p)
  const tail = range.extractContents()
  if (!tail.textContent?.trim()) return false

  const next = p.cloneNode(false) as HTMLParagraphElement
  next.appendChild(tail)
  p.parentNode?.insertBefore(next, p.nextSibling)

  if (next.firstChild?.nodeType === Node.TEXT_NODE) {
    next.firstChild.textContent = (next.firstChild.textContent ?? '').replace(/^\s+/, '')
  }
  return (p.textContent?.trim().length ?? 0) > 0
}

function splitParagraphsTallerThan(root: HTMLElement, maxHeight: number): void {
  const paras = [...root.querySelectorAll('p')]
  for (const raw of paras) {
    const p = raw as HTMLParagraphElement
    if (!p.isConnected || p.closest('li')) continue
    let guard = 0
    while (p.isConnected && guard++ < 300) {
      if (p.getBoundingClientRect().height <= maxHeight) break
      if (!splitParagraphOnce(p, maxHeight)) break
    }
  }
}

/** Teilt zu hohe Absätze und markiert Blöcke für html2pdf-Seitenumbrüche. */
export function preparePdfPageBreaks(article: HTMLElement, pageInnerHeightPx: number): void {
  const maxBlockHeight = pageInnerHeightPx * 0.9
  for (const el of article.querySelectorAll('p, li, blockquote, h1, h2, h3, h4, pre, table, tr')) {
    const html = el as HTMLElement
    html.style.breakInside = 'avoid-page'
    html.style.pageBreakInside = 'avoid'
  }
  splitParagraphsTallerThan(article, maxBlockHeight)
}
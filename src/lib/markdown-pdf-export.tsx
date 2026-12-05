import { createRoot } from 'react-dom/client'
import type { FileSourceStore } from './file-sources'
import { MarkdownContent } from '../components/markdown/MarkdownContent'
import {
  DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS,
  pdfContentWidthPx,
  pdfMarginArray,
  pdfPageInnerHeightPx,
  ptToPx,
  type MarkdownPdfExportSettings,
} from './markdown-pdf-export-settings'
import {
  applyPdfExportHostLayout,
  attachPdfExportTypography,
  finalizeExportArticle,
  inlineCanvasSafeStyles,
  inlineCanvasSafeStylesFromPair,
  pdfBaseName,
  prepareMarkdownRootForPdf,
  preparePdfPageBreaks,
  scaleInlineFontSizes,
  stripStylesheetsInClone,
  waitForDiagramsReady,
  waitForImages,
  waitForPaint,
} from './markdown-pdf-export-dom'

export type { MarkdownPdfExportSettings } from './markdown-pdf-export-settings'
export { DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS } from './markdown-pdf-export-settings'

export type MarkdownPdfExportOptions = {
  content: string
  fileName: string
  docPath?: string
  fileSources?: FileSourceStore | null
  liveArticle?: HTMLElement | null
  settings?: MarkdownPdfExportSettings
}

const LIVE_ARTICLE_SELECTOR =
  'article.markdown-preview'

async function loadHtml2Pdf(): Promise<(typeof import('html2pdf.js'))['default']> {
  const mod = await import('html2pdf.js')
  const factory = (mod as { default?: unknown }).default ?? mod
  if (typeof factory !== 'function') {
    throw new Error('PDF-Bibliothek (html2pdf.js) konnte nicht geladen werden.')
  }
  return factory as (typeof import('html2pdf.js'))['default']
}

async function mountOffscreenPreview(
  host: HTMLElement,
  opts: MarkdownPdfExportOptions,
  contentWidthPx: number,
  fontSizePt: number,
): Promise<HTMLElement> {
  const article = document.createElement('article')
  article.className =
    'markdown-preview pdf-export-surface mx-auto text-zinc-900 leading-relaxed'
  host.append(article)
  const root = createRoot(article)
  root.render(
    <MarkdownContent
      content={opts.content}
      docPath={opts.docPath}
      fileSources={opts.fileSources ?? null}
    />,
  )
  await waitForPaint(3)
  await waitForDiagramsReady(article)
  await waitForImages(article)
  await waitForPaint(1)
  applyPdfExportHostLayout(host, article, contentWidthPx, fontSizePt)
  await waitForPaint(1)
  ;(article as HTMLElement & { __pdfUnmount?: () => void }).__pdfUnmount = () => root.unmount()
  return article
}

type Html2CanvasOpts = Record<string, unknown>

async function renderPdfFromArticle(
  article: HTMLElement,
  host: HTMLElement,
  filename: string,
  settings: MarkdownPdfExportSettings,
  html2pdf: Awaited<ReturnType<typeof loadHtml2Pdf>>,
  canvasOpts: Html2CanvasOpts,
): Promise<void> {
  const captureWidth = Math.ceil(host.getBoundingClientRect().width) || host.offsetWidth

  const worker = html2pdf()
    .set({
      margin: pdfMarginArray(settings),
      filename,
      image: { type: 'jpeg', quality: 0.92 },
      html2canvas: {
        ...canvasOpts,
        width: captureWidth,
        windowWidth: captureWidth,
        scrollX: 0,
        scrollY: 0,
        x: 0,
        y: 0,
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: {
        mode: ['css', 'legacy'],
        avoid: ['p', 'li', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'pre', 'table', 'tr'],
      },
    })
    .from(article)

  await worker.save()
}

export async function exportMarkdownPreviewToPdf(opts: MarkdownPdfExportOptions): Promise<void> {
  if (!opts.content.trim()) {
    throw new Error('Kein Inhalt zum Exportieren.')
  }

  const settings = opts.settings ?? DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS
  const contentWidthPx = pdfContentWidthPx(settings)

  const host = document.createElement('div')
  host.className = 'pdf-export-host'
  host.setAttribute('data-pdf-export-host', '1')
  host.style.cssText =
    'position:fixed;left:0;top:0;opacity:0;pointer-events:none;z-index:-1;overflow:visible;'
  document.body.append(host)
  attachPdfExportTypography(host)

  let unmount: (() => void) | undefined

  try {
    const live =
      opts.liveArticle?.matches(LIVE_ARTICLE_SELECTOR) ? opts.liveArticle : null

    let article: HTMLElement

    if (live) {
      article = live.cloneNode(true) as HTMLElement
      article.classList.add('pdf-export-surface')
      host.append(article)
      applyPdfExportHostLayout(host, article, contentWidthPx, settings.fontSizePt)
      await waitForPaint(2)
      inlineCanvasSafeStylesFromPair(live, article)
      prepareMarkdownRootForPdf(article)
      const liveBasePx = Number.parseFloat(getComputedStyle(live).fontSize) || ptToPx(11.25)
      const targetBasePx = ptToPx(settings.fontSizePt)
      scaleInlineFontSizes(article, targetBasePx / liveBasePx)
      await waitForImages(article)
    } else {
      article = await mountOffscreenPreview(host, opts, contentWidthPx, settings.fontSizePt)
      unmount = (article as HTMLElement & { __pdfUnmount?: () => void }).__pdfUnmount
      inlineCanvasSafeStyles(article)
    }

    finalizeExportArticle(article, contentWidthPx)
    await waitForPaint(1)
    preparePdfPageBreaks(article, pdfPageInnerHeightPx(settings))
    await waitForPaint(1)

    const filename = `${pdfBaseName(opts.fileName)}.pdf`
    const html2pdf = await loadHtml2Pdf()

    const baseCanvas: Html2CanvasOpts = {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      logging: false,
      backgroundColor: '#ffffff',
      onclone: (doc: Document) => {
        stripStylesheetsInClone(doc)
      },
    }

    try {
      await renderPdfFromArticle(article, host, filename, settings, html2pdf, baseCanvas)
    } catch (firstErr) {
      const looseCanvas: Html2CanvasOpts = {
        ...baseCanvas,
        useCORS: false,
        allowTaint: true,
      }
      try {
        await renderPdfFromArticle(article, host, filename, settings, html2pdf, looseCanvas)
      } catch {
        const msg =
          firstErr instanceof Error ? firstErr.message : 'PDF-Rendering fehlgeschlagen.'
        throw new Error(
          `${msg} (Hinweis: externe Bilder/Diagramme können den Export blockieren.)`,
        )
      }
    }
  } finally {
    unmount?.()
    host.remove()
  }
}
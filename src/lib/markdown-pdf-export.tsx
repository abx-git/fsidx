import { createRoot } from 'react-dom/client'
import type { FileSourceStore } from './file-sources'
import { MarkdownContent } from '../components/markdown/MarkdownContent'
import {
  inlineCanvasSafeStyles,
  pdfBaseName,
  stripStylesheetsInClone,
  waitForDiagramsReady,
  waitForImages,
  waitForPaint,
} from './markdown-pdf-export-dom'

export type MarkdownPdfExportOptions = {
  content: string
  fileName: string
  docPath?: string
  fileSources?: FileSourceStore | null
  /** @deprecated Export rendert immer offscreen für stabile Styles */
  liveArticle?: HTMLElement | null
}

const PDF_ARTICLE_CLASS =
  'markdown-preview pdf-export-surface mx-auto max-w-3xl px-4 py-6 text-[15px] leading-relaxed'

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
): Promise<() => void> {
  const article = document.createElement('article')
  article.className = PDF_ARTICLE_CLASS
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
  return () => {
    root.unmount()
  }
}

type Html2CanvasOpts = {
  scale: number
  useCORS: boolean
  allowTaint: boolean
  logging: boolean
  backgroundColor: string
  onclone: (doc: Document) => void
}

async function renderPdfFromArticle(
  article: HTMLElement,
  filename: string,
  html2pdf: Awaited<ReturnType<typeof loadHtml2Pdf>>,
  canvasOpts: Html2CanvasOpts,
): Promise<void> {
  const worker = html2pdf()
    .set({
      margin: [10, 10, 12, 10],
      filename,
      image: { type: 'jpeg', quality: 0.92 },
      html2canvas: canvasOpts,
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'] },
    })
    .from(article)

  await worker.save()
}

export async function exportMarkdownPreviewToPdf(opts: MarkdownPdfExportOptions): Promise<void> {
  if (!opts.content.trim()) {
    throw new Error('Kein Inhalt zum Exportieren.')
  }

  const host = document.createElement('div')
  host.setAttribute('data-pdf-export-host', '1')
  host.style.cssText =
    'position:fixed;left:0;top:0;width:794px;max-width:794px;opacity:0;pointer-events:none;z-index:-1;'
  document.body.append(host)

  let unmount: (() => void) | undefined

  try {
    unmount = await mountOffscreenPreview(host, opts)
    const article = host.querySelector('article')
    if (!article) {
      throw new Error('Vorschau für PDF-Export konnte nicht aufgebaut werden.')
    }

    inlineCanvasSafeStyles(article)

    const filename = `${pdfBaseName(opts.fileName)}.pdf`
    const html2pdf = await loadHtml2Pdf()

    const baseCanvas: Html2CanvasOpts = {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      logging: false,
      backgroundColor: '#ffffff',
      onclone: (doc) => {
        stripStylesheetsInClone(doc)
      },
    }

    try {
      await renderPdfFromArticle(article, filename, html2pdf, baseCanvas)
    } catch (firstErr) {
      const looseCanvas: Html2CanvasOpts = {
        ...baseCanvas,
        useCORS: false,
        allowTaint: true,
      }
      try {
        await renderPdfFromArticle(article, filename, html2pdf, looseCanvas)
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
import { createRoot } from 'react-dom/client'
import type { FileSourceStore } from './file-sources'
import { MarkdownContent } from '../components/markdown/MarkdownContent'
import {
  pdfBaseName,
  prepareMarkdownRootForPdf,
  waitForDiagramsReady,
  waitForImages,
} from './markdown-pdf-export-dom'

export type MarkdownPdfExportOptions = {
  content: string
  fileName: string
  docPath?: string
  fileSources?: FileSourceStore | null
  /** Gerenderte Vorschau aus dem Editor (optional); sonst Offscreen-Render. */
  liveArticle?: HTMLElement | null
}

const PDF_ARTICLE_CLASS =
  'markdown-preview pdf-export-surface mx-auto max-w-3xl px-4 py-6 text-[15px] leading-relaxed text-zinc-900'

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
  await waitForDiagramsReady(article)
  await waitForImages(article)
  return () => {
    root.unmount()
  }
}

export async function exportMarkdownPreviewToPdf(opts: MarkdownPdfExportOptions): Promise<void> {
  if (!opts.content.trim()) {
    throw new Error('Kein Inhalt zum Exportieren.')
  }

  const host = document.createElement('div')
  host.setAttribute('data-pdf-export-host', '1')
  host.style.cssText =
    'position:fixed;left:-12000px;top:0;width:794px;max-width:794px;z-index:-1;pointer-events:none;'
  document.body.append(host)

  let unmount: (() => void) | undefined
  let article: HTMLElement

  try {
    if (opts.liveArticle) {
      article = opts.liveArticle.cloneNode(true) as HTMLElement
      article.classList.add('pdf-export-surface')
      prepareMarkdownRootForPdf(article)
      host.append(article)
      await waitForDiagramsReady(article)
      await waitForImages(article)
    } else {
      unmount = await mountOffscreenPreview(host, opts)
      article = host.querySelector('article')!
    }

    const filename = `${pdfBaseName(opts.fileName)}.pdf`
    const { default: html2pdf } = await import('html2pdf.js')

    await html2pdf()
      .set({
        margin: [10, 10, 12, 10],
        filename,
        image: { type: 'jpeg', quality: 0.92 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: false,
          logging: false,
          backgroundColor: '#ffffff',
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      })
      .from(article)
      .save()
  } finally {
    unmount?.()
    host.remove()
  }
}
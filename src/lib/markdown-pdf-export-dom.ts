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

/** Mermaid/PlantUML laden asynchron — kurz warten, bis Spinner weg sind. */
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

export function pdfBaseName(fileName: string): string {
  const base = fileName.replace(/\.md$/i, '').trim() || 'document'
  return base.replace(/[^\wÄÖÜäöüß .-]+/g, '_').slice(0, 120)
}
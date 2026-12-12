import type { CatalogDocument, CatalogFolder, CatalogNode, ProcedureList } from './catalog'
import { isFolder, isList } from './catalog'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatStandLabel(updatedAt: string): string {
  const date = new Date(updatedAt)
  if (Number.isNaN(date.getTime())) {
    return escapeHtml(updatedAt)
  }
  return escapeHtml(
    new Intl.DateTimeFormat('de-DE', {
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(date),
  )
}

function renderEntries(list: ProcedureList): string {
  if (list.entries.length === 0) {
    return '<p class="list-empty">Keine Einträge in dieser Liste.</p>'
  }
  return `<ol class="entries">${list.entries
    .map(
      (entry) => `
    <li class="entry">
      <h4 class="entry-title">${escapeHtml(entry.title)}</h4>
      <pre class="entry-command"><code>${escapeHtml(entry.text)}</code></pre>
      ${entry.comment.trim() ? `<p class="entry-comment">${escapeHtml(entry.comment)}</p>` : ''}
    </li>`,
    )
    .join('')}
  </ol>`
}

function renderList(list: ProcedureList): string {
  const description = list.description.trim()
  return `
  <article class="list">
    <h3 class="list-title">${escapeHtml(list.name)}</h3>
    ${description ? `<p class="list-description">${escapeHtml(description)}</p>` : ''}
    ${renderEntries(list)}
  </article>`
}

function renderFolder(folder: CatalogFolder, depth: number): string {
  const headingTag = depth === 0 ? 'h2' : 'h3'
  const parts: string[] = []

  if (depth > 0 || folder.name.trim()) {
    parts.push(`
  <section class="folder depth-${depth}">
    <${headingTag} class="folder-title">${escapeHtml(folder.name)}</${headingTag}>`)
  } else {
    parts.push(`<section class="folder depth-${depth}">`)
  }

  for (const child of folder.children) {
    parts.push(renderNode(child, depth + 1))
  }

  parts.push('  </section>')
  return parts.join('\n')
}

function renderNode(node: CatalogNode, depth: number): string {
  if (isFolder(node)) {
    return renderFolder(node, depth)
  }
  if (isList(node)) {
    return renderList(node)
  }
  return ''
}

const EXPORT_STYLES = `
  :root {
    color-scheme: light;
    --bg: #f4f4f5;
    --surface: #ffffff;
    --text: #18181b;
    --muted: #52525b;
    --border: #e4e4e7;
    --accent: #059669;
    --accent-soft: #ecfdf5;
    --code-bg: #18181b;
    --code-fg: #f4f4f5;
    --radius: 12px;
    --shadow: 0 1px 3px rgba(24, 24, 27, 0.08), 0 8px 24px rgba(24, 24, 27, 0.06);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    font-size: 16px;
    line-height: 1.55;
    color: var(--text);
    background: linear-gradient(165deg, #fafafa 0%, var(--bg) 45%, #e4e4e7 100%);
    min-height: 100vh;
  }
  .page {
    max-width: 52rem;
    margin: 0 auto;
    padding: 2.5rem 1.25rem 3.5rem;
  }
  .hero {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    padding: 1.75rem 1.5rem;
    margin-bottom: 2rem;
    border-left: 4px solid var(--accent);
  }
  .hero h1 {
    margin: 0 0 0.35rem;
    font-size: clamp(1.5rem, 4vw, 2rem);
    letter-spacing: -0.02em;
  }
  .hero .meta {
    margin: 0;
    color: var(--muted);
    font-size: 0.9rem;
  }
  .folder {
    margin-bottom: 1.75rem;
  }
  .folder-title {
    margin: 0 0 1rem;
    font-size: 1.15rem;
    color: var(--accent);
    letter-spacing: -0.01em;
  }
  .folder.depth-0 > .folder-title {
    font-size: 1.35rem;
    border-bottom: 1px solid var(--border);
    padding-bottom: 0.5rem;
  }
  .list {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    padding: 1.25rem 1.35rem;
    margin: 0 0 1.25rem;
  }
  .list-title {
    margin: 0 0 0.35rem;
    font-size: 1.05rem;
  }
  .list-description {
    margin: 0 0 1rem;
    color: var(--muted);
    font-size: 0.92rem;
  }
  .list-empty {
    margin: 0;
    color: var(--muted);
    font-style: italic;
    font-size: 0.9rem;
  }
  .entries {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .entry {
    margin: 0;
    padding: 1rem;
    border-radius: 10px;
    background: var(--accent-soft);
    border: 1px solid #a7f3d0;
  }
  .entry-title {
    margin: 0 0 0.5rem;
    font-size: 0.95rem;
    font-weight: 600;
  }
  .entry-command {
    margin: 0 0 0.65rem;
    padding: 0.75rem 0.9rem;
    border-radius: 8px;
    background: var(--code-bg);
    color: var(--code-fg);
    font-family: ui-monospace, "Cascadia Code", "SF Mono", Consolas, monospace;
    font-size: 0.85rem;
    line-height: 1.45;
    overflow-x: auto;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .entry-command code { font: inherit; }
  .entry-comment {
    margin: 0;
    font-size: 0.9rem;
    color: var(--muted);
  }
  .footer {
    margin-top: 2.5rem;
    text-align: center;
    font-size: 0.8rem;
    color: var(--muted);
  }
  @media print {
    body { background: #fff; }
    .page { max-width: none; padding: 0; }
    .hero, .list, .entry { box-shadow: none; break-inside: avoid; }
  }
`

export function buildSpickzettelStaticHtml(doc: CatalogDocument): string {
  const title = escapeHtml(doc.title.trim() || 'Spickzettel')
  const stand = formatStandLabel(doc.updatedAt)
  const body = renderFolder(doc.root, 0)

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <style>${EXPORT_STYLES}</style>
</head>
<body>
  <div class="page">
    <header class="hero">
      <h1>${title}</h1>
      <p class="meta">Stand: ${stand}</p>
    </header>
    <main class="catalog">
${body}
    </main>
    <p class="footer">Statischer Spickzettel-Export (fsidx)</p>
  </div>
</body>
</html>
`
}

export function downloadSpickzettelHtml(doc: CatalogDocument, filename: string): void {
  const html = buildSpickzettelStaticHtml(doc)
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}
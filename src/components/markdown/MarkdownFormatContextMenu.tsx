import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Image,
  Italic,
  Link,
  List,
  ListOrdered,
  Minus,
  FileDown,
  Quote,
} from 'lucide-react'
import { fitContextMenuToViewport } from '../../lib/context-menu-position'
import type { MarkdownFormatAction } from '../../lib/markdown-format-actions'

export type MarkdownFormatMenuState = {
  x: number
  y: number
} | null

interface MarkdownFormatContextMenuProps {
  menu: MarkdownFormatMenuState
  onClose: () => void
  onAction: (action: MarkdownFormatAction) => void
  disabled?: boolean
  /** Quelltext-Formatierung (Toolbar); in der reinen Vorschau aus. */
  showFormatActions?: boolean
  onExportPdf?: () => void
  pdfExporting?: boolean
}

const ITEMS: { action: MarkdownFormatAction; label: string; icon: typeof Bold }[] = [
  { action: 'bold', label: 'Fett', icon: Bold },
  { action: 'italic', label: 'Kursiv', icon: Italic },
  { action: 'code', label: 'Inline-Code', icon: Code },
  { action: 'h1', label: 'Überschrift 1', icon: Heading1 },
  { action: 'h2', label: 'Überschrift 2', icon: Heading2 },
  { action: 'h3', label: 'Überschrift 3', icon: Heading3 },
  { action: 'link', label: 'Link…', icon: Link },
  { action: 'image', label: 'Bild…', icon: Image },
  { action: 'ul', label: 'Aufzählung', icon: List },
  { action: 'ol', label: 'Nummerierte Liste', icon: ListOrdered },
  { action: 'quote', label: 'Zitat', icon: Quote },
  { action: 'fence', label: 'Codeblock', icon: Code },
  { action: 'hr', label: 'Trennlinie', icon: Minus },
]

export function MarkdownFormatContextMenu({
  menu,
  onClose,
  onAction,
  disabled = false,
  showFormatActions = true,
  onExportPdf,
  pdfExporting = false,
}: MarkdownFormatContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onPointer)
    }
  }, [menu, onClose])

  useLayoutEffect(() => {
    if (!menu || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const { left, top } = fitContextMenuToViewport(menu.x, menu.y, rect.width, rect.height)
    ref.current.style.left = `${left}px`
    ref.current.style.top = `${top}px`
  }, [menu])

  if (!menu) return null

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label="Markdown formatieren"
      className="fixed z-[200] min-w-[11rem] rounded-lg border border-zinc-200 bg-white py-1 text-sm shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
      style={{ left: menu.x, top: menu.y }}
    >
      {showFormatActions
        ? ITEMS.map(({ action, label, icon: Icon }) => (
            <button
              key={action}
              type="button"
              role="menuitem"
              disabled={disabled}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-zinc-800 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-100 dark:hover:bg-zinc-800"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onAction(action)
                onClose()
              }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
              {label}
            </button>
          ))
        : null}
      {onExportPdf ? (
        <>
          <div className="my-1 border-t border-zinc-200 dark:border-zinc-700" role="separator" />
          <button
            type="button"
            role="menuitem"
            disabled={pdfExporting}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-zinc-800 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-100 dark:hover:bg-zinc-800"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onExportPdf()
              onClose()
            }}
          >
            <FileDown className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
            {pdfExporting ? 'PDF wird erstellt…' : 'Als PDF exportieren'}
          </button>
        </>
      ) : null}
    </div>,
    document.body,
  )
}
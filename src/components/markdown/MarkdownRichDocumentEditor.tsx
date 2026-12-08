import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react'
import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link,
  List,
  ListOrdered,
  Quote,
} from 'lucide-react'
import {
  editableHtmlToMarkdown,
  markdownToEditableHtml,
} from '../../lib/markdown-rich-html'

type Props = {
  content: string
  onChange: (markdown: string) => void
  filePath: string
  disabled?: boolean
  editorRef?: RefObject<HTMLDivElement | null>
}

function exec(cmd: string, value?: string) {
  document.execCommand(cmd, false, value)
}

function ToolbarButton({
  title,
  onClick,
  disabled,
  children,
}: {
  title: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(e) => {
        e.preventDefault()
        onClick()
      }}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"
    >
      {children}
    </button>
  )
}

export function MarkdownRichDocumentEditor({
  content,
  onChange,
  filePath,
  disabled = false,
  editorRef: editorRefProp,
}: Props) {
  const localEditorRef = useRef<HTMLDivElement>(null)
  const editorRef = editorRefProp ?? localEditorRef
  const lastEmittedRef = useRef<string | null>(null)
  const lastMountedPathRef = useRef(filePath)
  const focusedRef = useRef(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const syncHtmlFromMarkdown = useCallback((markdown: string) => {
    const el = editorRef.current
    if (!el) return
    el.innerHTML = markdownToEditableHtml(markdown)
    lastEmittedRef.current = markdown
  }, [])

  useLayoutEffect(() => {
    if (lastMountedPathRef.current !== filePath) {
      lastMountedPathRef.current = filePath
      focusedRef.current = false
      syncHtmlFromMarkdown(content)
      return
    }
    if (focusedRef.current) return
    if (lastEmittedRef.current != null && content === lastEmittedRef.current) return
    syncHtmlFromMarkdown(content)
  }, [content, filePath, syncHtmlFromMarkdown])

  const emitMarkdown = useCallback(() => {
    const el = editorRef.current
    if (!el || disabled) return
    const md = editableHtmlToMarkdown(el.innerHTML)
    if (md === lastEmittedRef.current) return
    lastEmittedRef.current = md
    onChange(md)
  }, [disabled, onChange])

  const scheduleEmit = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null
      emitMarkdown()
    }, 280)
  }, [emitMarkdown])

  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    },
    [],
  )

  const insertLink = () => {
    const url = window.prompt('Link-URL', 'https://')
    if (url === null || !url.trim()) return
    exec('createLink', url.trim())
    scheduleEmit()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="sticky top-0 z-10 flex shrink-0 flex-wrap items-center gap-0.5 border-b border-zinc-200 bg-white/95 px-2 py-1.5 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/95">
        <ToolbarButton title="Fett" disabled={disabled} onClick={() => { exec('bold'); scheduleEmit() }}>
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Kursiv" disabled={disabled} onClick={() => { exec('italic'); scheduleEmit() }}>
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Überschrift 1" disabled={disabled} onClick={() => { exec('formatBlock', 'h1'); scheduleEmit() }}>
          <Heading1 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Überschrift 2" disabled={disabled} onClick={() => { exec('formatBlock', 'h2'); scheduleEmit() }}>
          <Heading2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Überschrift 3" disabled={disabled} onClick={() => { exec('formatBlock', 'h3'); scheduleEmit() }}>
          <Heading3 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Link" disabled={disabled} onClick={insertLink}>
          <Link className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Aufzählung" disabled={disabled} onClick={() => { exec('insertUnorderedList'); scheduleEmit() }}>
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Nummerierung" disabled={disabled} onClick={() => { exec('insertOrderedList'); scheduleEmit() }}>
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Zitat" disabled={disabled} onClick={() => { exec('formatBlock', 'blockquote'); scheduleEmit() }}>
          <Quote className="h-4 w-4" />
        </ToolbarButton>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div
          ref={editorRef}
          contentEditable={disabled ? false : true}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline
          aria-label="Markdown bearbeiten"
          className="markdown-preview markdown-rich-editor mx-auto max-w-3xl px-4 py-6 text-[15px] leading-relaxed text-zinc-900 outline-none dark:text-zinc-100"
          onFocus={() => {
            focusedRef.current = true
          }}
          onBlur={() => {
            focusedRef.current = false
            if (debounceRef.current) {
              clearTimeout(debounceRef.current)
              debounceRef.current = null
            }
            emitMarkdown()
          }}
          onInput={() => {
            scheduleEmit()
          }}
        />
      </div>
    </div>
  )
}
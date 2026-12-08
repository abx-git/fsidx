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
  Quote,
  SquareCode,
} from 'lucide-react'
import {
  editableHtmlToMarkdown,
  markdownToEditableHtml,
} from '../../lib/markdown-rich-html'
import type { FileSourceStore } from '../../lib/file-sources'
import {
  FSIDX_EDITABLE_IMG_SRC,
  hydrateEditableImages,
  loadImageBlobForMarkdownRef,
  revokeEditableImageUrls,
} from '../../lib/markdown-rich-images'

type Props = {
  content: string
  onChange: (markdown: string) => void
  filePath: string
  fileSources: FileSourceStore | null
  disabled?: boolean
  editorRef?: RefObject<HTMLDivElement | null>
  onPickImage?: () => Promise<string | null>
}

function exec(cmd: string, value?: string) {
  document.execCommand(cmd, false, value)
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeAttr(text: string): string {
  return escapeHtml(text)
}

function selectedPlainText(): string {
  return window.getSelection()?.toString() ?? ''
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
  fileSources,
  disabled = false,
  editorRef: editorRefProp,
  onPickImage,
}: Props) {
  const localEditorRef = useRef<HTMLDivElement>(null)
  const editorRef = editorRefProp ?? localEditorRef
  const lastEmittedRef = useRef<string | null>(null)
  const lastMountedPathRef = useRef(filePath)
  const focusedRef = useRef(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const imageObjectUrlsRef = useRef<Set<string>>(new Set())

  const syncHtmlFromMarkdown = useCallback(
    (markdown: string) => {
      const el = editorRef.current
      if (!el) return
      revokeEditableImageUrls(imageObjectUrlsRef.current)
      el.innerHTML = markdownToEditableHtml(markdown)
      lastEmittedRef.current = markdown
      void hydrateEditableImages(el, filePath, fileSources, imageObjectUrlsRef.current)
    },
    [editorRef, filePath, fileSources],
  )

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
      revokeEditableImageUrls(imageObjectUrlsRef.current)
    },
    [],
  )

  const focusEditor = () => {
    editorRef.current?.focus()
  }

  const insertLink = () => {
    focusEditor()
    const url = window.prompt('Link-URL', 'https://')
    if (url === null || !url.trim()) return
    exec('createLink', url.trim())
    scheduleEmit()
  }

  const insertInlineCode = () => {
    focusEditor()
    const text = selectedPlainText() || 'code'
    exec('insertHTML', `<code>${escapeHtml(text)}</code>`)
    scheduleEmit()
  }

  const insertCodeBlock = () => {
    focusEditor()
    const text = selectedPlainText() || 'code'
    exec(
      'insertHTML',
      `<pre><code>${escapeHtml(text)}</code></pre><p><br></p>`,
    )
    scheduleEmit()
  }

  const insertImageMarkup = async (path: string) => {
    const alt = selectedPlainText() || 'Bild'
    let displaySrc = path
    let dataAttr = ''
    if (fileSources) {
      const blob = await loadImageBlobForMarkdownRef(filePath, fileSources, path)
      if (blob) {
        const objectUrl = URL.createObjectURL(blob)
        imageObjectUrlsRef.current.add(objectUrl)
        displaySrc = objectUrl
        dataAttr = ` ${FSIDX_EDITABLE_IMG_SRC}="${escapeAttr(path)}"`
      }
    }
    exec(
      'insertHTML',
      `<p><img src="${escapeAttr(displaySrc)}"${dataAttr} alt="${escapeAttr(alt)}" /></p>`,
    )
    scheduleEmit()
  }

  const insertImage = async () => {
    focusEditor()
    let path: string | null = null
    if (onPickImage) {
      path = await onPickImage()
    } else {
      const picked = window.prompt(
        'Bilddatei (relativ, standardmäßig im gleichen Ordner wie die Datei)',
        'bild.png',
      )
      if (picked !== null && picked.trim()) path = picked.trim()
    }
    if (!path) return
    await insertImageMarkup(path)
  }

  const insertHorizontalRule = () => {
    focusEditor()
    exec('insertHorizontalRule')
    scheduleEmit()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        className="sticky top-0 z-10 flex shrink-0 flex-wrap items-center gap-0.5 border-b border-zinc-200 bg-white/95 px-2 py-1.5 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/95"
        role="toolbar"
        aria-label="Markdown formatieren"
      >
        <ToolbarButton title="Fett" disabled={disabled} onClick={() => { exec('bold'); scheduleEmit() }}>
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Kursiv" disabled={disabled} onClick={() => { exec('italic'); scheduleEmit() }}>
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          title="Inline-Code"
          disabled={disabled}
          onClick={insertInlineCode}
        >
          <Code className="h-4 w-4" />
        </ToolbarButton>
        <span className="mx-0.5 w-px self-stretch bg-zinc-200 dark:bg-zinc-700" aria-hidden />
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
        <ToolbarButton title="Bild" disabled={disabled} onClick={() => void insertImage()}>
          <Image className="h-4 w-4" />
        </ToolbarButton>
        <span className="mx-0.5 w-px self-stretch bg-zinc-200 dark:bg-zinc-700" aria-hidden />
        <ToolbarButton title="Aufzählung" disabled={disabled} onClick={() => { exec('insertUnorderedList'); scheduleEmit() }}>
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Nummerierung" disabled={disabled} onClick={() => { exec('insertOrderedList'); scheduleEmit() }}>
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Zitat" disabled={disabled} onClick={() => { exec('formatBlock', 'blockquote'); scheduleEmit() }}>
          <Quote className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Codeblock" disabled={disabled} onClick={insertCodeBlock}>
          <SquareCode className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton title="Trennlinie" disabled={disabled} onClick={insertHorizontalRule}>
          <Minus className="h-4 w-4" />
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
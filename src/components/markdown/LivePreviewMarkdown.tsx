import { NoteMarkdownEditor } from '../NoteMarkdownEditor'

interface LivePreviewMarkdownProps {
  content: string
  onChange: (value: string) => void
  canWrite: boolean
  simple?: boolean
  editorKey?: string
  docPath?: string
  fileSources?: import('../../lib/file-sources').FileSourceStore | null
  minHeightClass?: string
}

/** Aufgaben-Notizfeld: gleicher MDXEditor wie ET2 Task-Detail-Panel. */
export function LivePreviewMarkdown({
  content,
  onChange,
  canWrite,
  editorKey,
  minHeightClass = 'min-h-[7.5rem]',
}: LivePreviewMarkdownProps) {
  return (
    <div
      className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-zinc-200 bg-white dark:border-zinc-700 ${minHeightClass}`}
      style={{ colorScheme: 'light' }}
      data-et2-detail-field
    >
      <NoteMarkdownEditor
        key={editorKey}
        markdown={content}
        readOnly={!canWrite}
        onChange={canWrite ? (md) => onChange(md) : undefined}
        className={`note-mdx-editor et2-detail-mdx-editor min-h-0 flex-1`}
        contentEditableClassName={`note-mdx-content ${minHeightClass} px-3 py-2 text-sm leading-relaxed outline-none`}
      />
    </div>
  )
}
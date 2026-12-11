import { forwardRef, lazy, Suspense } from 'react'
import type { MDXEditorMethods, MDXEditorProps } from '@mdxeditor/editor'

const Editor = lazy(() => import('./note-mdx-editor-initialized'))

function EditorLoading() {
  return (
    <div className="flex min-h-[12rem] items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
      Editor wird geladen…
    </div>
  )
}

/** WYSIWYG-Markdown (MDXEditor) — wie ET2 Aufgaben-Detail / Notiz-Panel. */
export const NoteMarkdownEditor = forwardRef<MDXEditorMethods, MDXEditorProps>(
  function NoteMarkdownEditor(props, ref) {
    return (
      <Suspense fallback={<EditorLoading />}>
        <Editor {...props} editorRef={ref} />
      </Suspense>
    )
  },
)
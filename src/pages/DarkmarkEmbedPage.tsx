import { useCallback, useEffect, useMemo, useState } from 'react'
import { FileText, FolderOpen } from 'lucide-react'
import {
  HOST_READY_MESSAGE,
  HOST_ROOT_MESSAGE,
  DARKMARK_MIN_HOST_PROTOCOL_VERSION,
  parseDarkmarkHostMessage,
} from '../lib/darkmark/darkmark-embed'
import { readParentOriginsFromSearch } from '../lib/embed-parent-origin'
import { isMarkdownPath } from '../lib/file-sources'

type ListedFile = { path: string; name: string }

async function listMarkdownUnder(
  dir: FileSystemDirectoryHandle,
  prefix: string,
  out: ListedFile[],
): Promise<void> {
  for await (const [name, child] of dir.entries()) {
    const path = prefix ? `${prefix}/${name}` : name
    if (child.kind === 'directory') {
      await listMarkdownUnder(child, path, out)
    } else if (isMarkdownPath(path)) {
      out.push({ path, name })
    }
  }
}

export function DarkmarkEmbedPage() {
  const [rootHandle, setRootHandle] = useState<FileSystemDirectoryHandle | null>(null)
  const [workspaceRoot, setWorkspaceRoot] = useState('')
  const [files, setFiles] = useState<ListedFile[]>([])
  const [preview, setPreview] = useState<string | null>(null)
  const [activePath, setActivePath] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const allowedParents = useMemo(() => readParentOriginsFromSearch(window.location.search), [])

  const postToParent = useCallback((payload: Record<string, unknown>) => {
    for (const origin of allowedParents.length ? allowedParents : ['*']) {
      try {
        window.parent.postMessage(payload, origin === '*' ? '*' : origin)
      } catch {
        /* ignore */
      }
    }
  }, [allowedParents])

  const refreshListing = useCallback(async (handle: FileSystemDirectoryHandle) => {
    const list: ListedFile[] = []
    await listMarkdownUnder(handle, '', list)
    list.sort((a, b) => a.path.localeCompare(b.path, undefined, { sensitivity: 'base' }))
    setFiles(list)
  }, [])

  useEffect(() => {
    postToParent({ type: HOST_READY_MESSAGE, hostProtocol: DARKMARK_MIN_HOST_PROTOCOL_VERSION })

    const onMessage = (event: MessageEvent) => {
      const allowed =
        allowedParents.length === 0 || allowedParents.includes(event.origin)
      if (!allowed) return
      const msg = parseDarkmarkHostMessage(event.data)
      if (msg?.type !== HOST_ROOT_MESSAGE) return
      const handle = (msg as { rootHandle?: FileSystemDirectoryHandle }).rootHandle
      if (!handle) return
      const root = typeof msg.workspaceRoot === 'string' ? msg.workspaceRoot : ''
      setRootHandle(handle)
      setWorkspaceRoot(root)
      void refreshListing(handle)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [allowedParents, postToParent, refreshListing])

  const openFile = useCallback(
    async (path: string) => {
      if (!rootHandle) return
      setActivePath(path)
      setPreview(null)
      try {
        const parts = path.split('/')
        const fileName = parts.pop()!
        let dir = rootHandle
        for (const segment of parts) {
          dir = await dir.getDirectoryHandle(segment)
        }
        const file = await (await dir.getFileHandle(fileName)).getFile()
        setPreview(await file.text())
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Datei konnte nicht gelesen werden.')
      }
    },
    [rootHandle],
  )

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="flex shrink-0 items-center gap-2 border-b border-violet-200 bg-violet-50 px-3 py-2 dark:border-violet-900 dark:bg-violet-950/40">
        <FolderOpen className="h-4 w-4 text-violet-800 dark:text-violet-200" />
        <p className="text-sm font-semibold text-violet-900 dark:text-violet-100">Darkmark</p>
        {workspaceRoot ? (
          <span className="truncate font-mono text-[10px] text-violet-700/80 dark:text-violet-300/80">
            {workspaceRoot || '(Stamm)'}
          </span>
        ) : null}
      </header>
      {error && (
        <p className="shrink-0 border-b border-red-200 bg-red-50 px-3 py-1 text-xs text-red-800">{error}</p>
      )}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(12rem,34%)_1fr]">
        <ul className="min-h-0 overflow-auto border-r border-zinc-200 p-2 dark:border-zinc-800">
          {!rootHandle && (
            <li className="px-2 py-4 text-center text-xs text-zinc-500">Warte auf Workspace-Handle…</li>
          )}
          {files.map((f) => (
            <li key={f.path}>
              <button
                type="button"
                onClick={() => void openFile(f.path)}
                className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs ${
                  activePath === f.path
                    ? 'bg-violet-100 font-medium dark:bg-violet-900/50'
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{f.path}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="min-h-0 overflow-auto p-3 text-sm prose prose-zinc dark:prose-invert max-w-none">
          {preview === null ? (
            <p className="text-zinc-500">Markdown-Datei auswählen.</p>
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-sm">{preview}</pre>
          )}
        </div>
      </div>
    </div>
  )
}
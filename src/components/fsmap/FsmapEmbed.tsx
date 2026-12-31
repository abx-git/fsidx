import { useCallback, useEffect, useRef, useState } from 'react'
import { FolderOpen } from 'lucide-react'
import {
  FSMAP_MIN_HOST_PROTOCOL_VERSION,
  HOST_MUTATED_MESSAGE,
  HOST_OPEN_LOC_MESSAGE,
  HOST_READY_MESSAGE,
  HOST_ROOT_MESSAGE,
  buildFsmapEmbedUrl,
  fsmapEmbedOrigin,
  parseFsmapHostMessage,
} from '../../lib/fsmap/fsmap-embed'
import { resolveDirectoryHandleAtPath } from '../../lib/r-base/rbase-handle'
import type { FileSourceStore } from '../../lib/file-sources'

interface FsmapEmbedProps {
  workspaceRoot: string
  fileSources: Extract<FileSourceStore, { kind: 'handles' }>
  locId?: string | null
  className?: string
  onHostMutated?: (reason?: string) => void
  onOpenLoc?: (locId: string) => void
  onShowFolderView?: (workspaceRoot: string) => void
}

export function FsmapEmbed({
  workspaceRoot,
  fileSources,
  locId,
  className = '',
  onHostMutated,
  onOpenLoc,
  onShowFolderView,
}: FsmapEmbedProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const readyRef = useRef(false)
  const sentHandleRef = useRef(false)
  const origin = fsmapEmbedOrigin()
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const onHostMutatedRef = useRef(onHostMutated)
  const onOpenLocRef = useRef(onOpenLoc)
  onHostMutatedRef.current = onHostMutated
  onOpenLocRef.current = onOpenLoc

  const sendRoot = useCallback(async () => {
    try {
      const handle = await resolveDirectoryHandleAtPath(fileSources.root, workspaceRoot)
      iframeRef.current?.contentWindow?.postMessage(
        {
          type: HOST_ROOT_MESSAGE,
          rootHandle: handle,
          locId: locId ?? null,
          hostProtocol: FSMAP_MIN_HOST_PROTOCOL_VERSION,
        },
        origin,
      )
      sentHandleRef.current = true
      setStatus('ready')
      setError(null)
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'Workspace-Handle konnte nicht übergeben werden.')
    }
  }, [fileSources.root, workspaceRoot, locId, origin])

  useEffect(() => {
    readyRef.current = false
    sentHandleRef.current = false
    setStatus('loading')
    setError(null)
  }, [workspaceRoot, origin])

  useEffect(() => {
    if (!readyRef.current || !sentHandleRef.current) return
    void sendRoot()
  }, [locId, sendRoot])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin) return
      const msg = parseFsmapHostMessage(event.data)
      if (!msg?.type) return
      if (msg.type === HOST_READY_MESSAGE) {
        const protocol = typeof msg.hostProtocol === 'number' ? msg.hostProtocol : 0
        if (protocol < FSMAP_MIN_HOST_PROTOCOL_VERSION) {
          setStatus('error')
          setError(`fsmap-Host-Protokoll zu alt (${protocol}).`)
          return
        }
        readyRef.current = true
        void sendRoot()
        return
      }
      if (msg.type === HOST_MUTATED_MESSAGE) {
        const reason = typeof msg.reason === 'string' ? msg.reason : undefined
        onHostMutatedRef.current?.(reason)
        return
      }
      if (msg.type === HOST_OPEN_LOC_MESSAGE) {
        const id = typeof msg.locId === 'string' ? msg.locId.trim() : ''
        if (id) onOpenLocRef.current?.(id)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [origin, sendRoot])

  const embedUrl = buildFsmapEmbedUrl()

  return (
    <div className={`flex min-h-0 flex-1 flex-col ${className}`}>
      {onShowFolderView && (
        <div className="flex shrink-0 items-center justify-end border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/50">
          <button
            type="button"
            onClick={() => onShowFolderView(workspaceRoot)}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <FolderOpen className="h-3 w-3" />
            Ordneransicht (Dateien anzeigen)
          </button>
        </div>
      )}
      {status === 'error' && error && (
        <p className="shrink-0 border-b border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      )}
      {status === 'loading' && !error && (
        <p className="shrink-0 border-b border-zinc-200 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800">
          Lageplan (fsmap) wird geladen…
        </p>
      )}
      <iframe
        ref={iframeRef}
        key={workspaceRoot}
        title="fsmap Lageplan"
        src={embedUrl}
        className="min-h-0 w-full flex-1 border-0 bg-white dark:bg-zinc-950"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  )
}
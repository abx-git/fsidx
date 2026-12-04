import { useCallback, useEffect, useRef, useState } from 'react'
import {
  HOST_MUTATED_MESSAGE,
  HOST_READY_MESSAGE,
  HOST_ROOT_MESSAGE,
  DARKMARK_MIN_HOST_PROTOCOL_VERSION,
  buildDarkmarkEmbedUrl,
  darkmarkEmbedOrigin,
  parseDarkmarkHostMessage,
} from '../../lib/darkmark/darkmark-embed'
import { resolveDirectoryHandleAtPath } from '../../lib/r-base/rbase-handle'
import type { FileSourceStore } from '../../lib/file-sources'

interface DarkmarkEmbedProps {
  workspaceRoot: string
  fileSources: Extract<FileSourceStore, { kind: 'handles' }>
  className?: string
  onHostMutated?: () => void
}

export function DarkmarkEmbed({
  workspaceRoot,
  fileSources,
  className = '',
  onHostMutated,
}: DarkmarkEmbedProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const readyRef = useRef(false)
  const origin = darkmarkEmbedOrigin()
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const onHostMutatedRef = useRef(onHostMutated)
  onHostMutatedRef.current = onHostMutated

  const sendRoot = useCallback(async () => {
    try {
      const handle = await resolveDirectoryHandleAtPath(fileSources.root, workspaceRoot)
      iframeRef.current?.contentWindow?.postMessage(
        {
          type: HOST_ROOT_MESSAGE,
          rootHandle: handle,
          workspaceRoot,
          hostProtocol: DARKMARK_MIN_HOST_PROTOCOL_VERSION,
        },
        origin,
      )
      setStatus('ready')
      setError(null)
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'Workspace-Handle konnte nicht übergeben werden.')
    }
  }, [fileSources.root, workspaceRoot, origin])

  useEffect(() => {
    readyRef.current = false
    setStatus('loading')
    setError(null)
  }, [workspaceRoot])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin) return
      const msg = parseDarkmarkHostMessage(event.data)
      if (!msg?.type) return
      if (msg.type === HOST_READY_MESSAGE) {
        const protocol = typeof msg.hostProtocol === 'number' ? msg.hostProtocol : 0
        if (protocol < DARKMARK_MIN_HOST_PROTOCOL_VERSION) {
          setStatus('error')
          setError(`Darkmark-Host-Protokoll zu alt (${protocol}).`)
          return
        }
        readyRef.current = true
        void sendRoot()
        return
      }
      if (msg.type === HOST_MUTATED_MESSAGE) {
        onHostMutatedRef.current?.()
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [origin, sendRoot])

  return (
    <div className={`flex min-h-0 flex-1 flex-col ${className}`}>
      {status === 'error' && error && (
        <p className="shrink-0 border-b border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      )}
      {status === 'loading' && !error && (
        <p className="shrink-0 border-b border-zinc-200 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800">
          Darkmark-Workspace wird geladen…
        </p>
      )}
      <iframe
        ref={iframeRef}
        title="Darkmark Workspace"
        src={buildDarkmarkEmbedUrl()}
        className="min-h-0 w-full flex-1 border-0 bg-white dark:bg-zinc-950"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  )
}
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, CheckSquare, Loader2, Save } from 'lucide-react'
import { Et2Embed, type Et2EmbedHandle } from '../components/et2/Et2Embed'
import { useEt2File } from '../hooks/useEt2File'
import { normalizeEt2EditorPathParam } from '../lib/et2/et2-editor-tab'
import { FSIDX_MAIN_WINDOW_NAME } from '../lib/named-window'
import { postEt2Saved } from '../lib/et2/et2-save-broadcast'
import {
  fileSourcesFromRootHandle,
  requestDirectoryPermission,
} from '../lib/directory-picker'
import type { FileSourceStore } from '../lib/file-sources'
import { canWriteToStore, writeTextToStore } from '../lib/file-sources'
import { loadDirectoryHandle, loadWorkspaceSession } from '../lib/workspace-persist'

export function Et2EditPage() {
  const targetPath = useMemo(
    () => normalizeEt2EditorPathParam(new URLSearchParams(window.location.search).get('path')),
    [],
  )
  const targetPathRef = useRef(targetPath)
  targetPathRef.current = targetPath

  const [fileSources, setFileSources] = useState<FileSourceStore | null>(null)
  const [bootError, setBootError] = useState<string | null>(null)
  const [booting, setBooting] = useState(true)

  const et2 = useEt2File(targetPath, fileSources)
  const embedRef = useRef<Et2EmbedHandle>(null)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const canWrite = canWriteToStore(fileSources)
  const fileName = targetPath?.split('/').pop() ?? 'Board.et2.json'

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!targetPath) {
        setBootError('Ungültiger oder fehlender ?path= (nur .et2.json im Workspace).')
        setBooting(false)
        return
      }
      try {
        const session = await loadWorkspaceSession()
        const handle = await loadDirectoryHandle()
        if (
          !session ||
          !handle ||
          session.sourceKind !== 'handles' ||
          !(await requestDirectoryPermission(handle))
        ) {
          if (!cancelled) {
            setBootError(
              'Workspace nicht verbunden. Zuerst fsidx öffnen und denselben Ordner wählen (gleicher Browser).',
            )
          }
          return
        }
        if (!cancelled) setFileSources(fileSourcesFromRootHandle(handle))
      } catch (err) {
        if (!cancelled) {
          setBootError(err instanceof Error ? err.message : 'Workspace konnte nicht geladen werden.')
        }
      } finally {
        if (!cancelled) setBooting(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [targetPath])

  const persistJson = useCallback(
    async (json: string) => {
      const path = targetPathRef.current
      if (!path || !fileSources || !canWrite) return
      await writeTextToStore(fileSources, path, json)
      postEt2Saved(path)
    },
    [fileSources, canWrite],
  )

  const handleJsonChange = useCallback(
    (json: string, hostFileId: string, reason: 'autosave' | 'flush') => {
      const path = targetPathRef.current
      if (!path || hostFileId !== path || !canWrite) return
      setSaveError(null)
      const save = () => {
        void (async () => {
          setSaving(true)
          try {
            await persistJson(json)
          } catch (err) {
            setSaveError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
          } finally {
            setSaving(false)
          }
        })()
      }
      if (reason === 'flush') {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
        save()
        return
      }
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      saveTimerRef.current = setTimeout(save, reason === 'autosave' ? 400 : 0)
    },
    [canWrite, persistJson],
  )

  const homeUrl = (import.meta.env.BASE_URL as string) || '/'

  return (
    <div className="fsidx-app-shell flex h-dvh flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-blue-900 dark:text-blue-200">
            <CheckSquare className="h-4 w-4" />
            ET2 bearbeiten
          </p>
          <p className="truncate font-mono text-[11px] text-zinc-500" title={targetPath ?? undefined}>
            {targetPath ?? '—'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {saving && (
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
              <Loader2 className="h-3 w-3 animate-spin" />
              Speichern…
            </span>
          )}
          {canWrite && !booting && !bootError && !et2.loading && !et2.error && (
            <button
              type="button"
              onClick={() => embedRef.current?.requestFlush()}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-600"
            >
              <Save className="h-3.5 w-3.5" />
              Speichern
            </button>
          )}
          <a
            href={homeUrl}
            target={FSIDX_MAIN_WINDOW_NAME}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            fsidx
          </a>
        </div>
      </header>

      {saveError && (
        <p className="shrink-0 border-b border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {saveError}
        </p>
      )}

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {!targetPath || bootError ? (
          <p className="m-4 text-sm text-red-700 dark:text-red-300">{bootError ?? 'Kein Ziel.'}</p>
        ) : booting || et2.loading ? (
          <p className="flex flex-1 items-center justify-center gap-2 text-sm text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            {fileName} wird geladen…
          </p>
        ) : et2.error ? (
          <p className="m-4 text-sm text-red-700 dark:text-red-300">{et2.error}</p>
        ) : (
          <Et2Embed
            ref={embedRef}
            hostFileId={targetPath}
            json={et2.json}
            canWrite={canWrite}
            hostJsonPushMode="session"
            className="min-h-0 flex-1"
            onJsonChange={handleJsonChange}
          />
        )}
      </main>
    </div>
  )
}
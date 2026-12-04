import { GitBranch, Loader2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { GitBlobRev } from '../../lib/git/git-bridge'
import { gitBlobViaBridge, gitDiffViaBridge } from '../../lib/git/git-bridge'
import { diffLineArrays, splitLines } from '../../lib/git/diff-lines'
import { ViewerShell } from '../viewers/ViewerShell'

type ViewMode = 'split' | 'unified'

interface GitDiffViewerProps {
  fileName: string
  filePath: string
  repoCwd: string
  onClose: () => void
}

const PRESETS: Array<{ id: string; label: string; baseRev: string; compareRev: GitBlobRev }> = [
  { id: 'head-wt', label: 'HEAD → Arbeitskopie', baseRev: 'HEAD', compareRev: 'WORKTREE' },
  { id: 'head-index', label: 'HEAD → Index (staged)', baseRev: 'HEAD', compareRev: 'INDEX' },
  { id: 'head-main', label: 'main → Arbeitskopie', baseRev: 'main', compareRev: 'WORKTREE' },
]

export function GitDiffViewer({ fileName, filePath, repoCwd, onClose }: GitDiffViewerProps) {
  const [preset, setPreset] = useState(PRESETS[0].id)
  const [baseRev, setBaseRev] = useState('HEAD')
  const [compareRev, setCompareRev] = useState<GitBlobRev>('WORKTREE')
  const [viewMode, setViewMode] = useState<ViewMode>('split')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [patch, setPatch] = useState('')
  const [leftText, setLeftText] = useState('')
  const [rightText, setRightText] = useState('')

  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)
    if (!p) return
    setPreset(id)
    setBaseRev(p.baseRev)
    setCompareRev(p.compareRev)
  }

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const cwd = repoCwd.trim()
    if (!cwd) {
      setError('Kein absoluter Workspace-Pfad — im Git-Dialog speichern.')
      setLoading(false)
      return
    }
    const [diffRes, baseBlob, compareBlob] = await Promise.all([
      gitDiffViaBridge({ cwd, filePath, baseRev, compareRev }),
      gitBlobViaBridge({ cwd, filePath, rev: baseRev }),
      gitBlobViaBridge({ cwd, filePath, rev: compareRev }),
    ])
    if (!diffRes.ok) {
      setError(diffRes.error ?? 'git diff fehlgeschlagen')
      setLoading(false)
      return
    }
    setPatch(diffRes.patch ?? '')
    if (!baseBlob.ok || !compareBlob.ok) {
      setError(baseBlob.error ?? compareBlob.error ?? 'Versionen konnten nicht geladen werden.')
      setLoading(false)
      return
    }
    setLeftText(baseBlob.content ?? '')
    setRightText(compareBlob.content ?? '')
    setLoading(false)
  }, [repoCwd, filePath, baseRev, compareRev])

  useEffect(() => {
    void load()
  }, [load])

  const splitRows = useMemo(
    () => diffLineArrays(splitLines(leftText), splitLines(rightText)),
    [leftText, rightText],
  )

  const title = `Git Diff: ${fileName}`

  return (
    <ViewerShell
      title={title}
      subtitle={filePath}
      onClose={onClose}
      loading={loading}
      error={error}
      toolbar={
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <GitBranch className="h-3.5 w-3.5 text-violet-700" aria-hidden />
          <select
            className="rounded border border-zinc-300 bg-white px-1 py-0.5 dark:border-zinc-600 dark:bg-zinc-900"
            value={preset}
            onChange={(e) => {
              const v = e.target.value
              if (v === 'custom') {
                setPreset('custom')
                return
              }
              applyPreset(v)
            }}
          >
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            <option value="custom">Benutzerdefiniert…</option>
          </select>
          {preset === 'custom' && (
            <>
              <input
                className="w-24 rounded border border-zinc-300 px-1 py-0.5 font-mono dark:border-zinc-600 dark:bg-zinc-950"
                value={baseRev}
                onChange={(e) => {
                  setPreset('custom')
                  setBaseRev(e.target.value)
                }}
                placeholder="Basis"
                title="Basis-Revision (Commit/Branch)"
              />
              <span>→</span>
              <select
                className="rounded border border-zinc-300 px-1 py-0.5 dark:border-zinc-600 dark:bg-zinc-900"
                value={compareRev === 'WORKTREE' || compareRev === 'INDEX' ? compareRev : 'REV'}
                onChange={(e) => {
                  setPreset('custom')
                  const v = e.target.value
                  if (v === 'WORKTREE' || v === 'INDEX') setCompareRev(v)
                }}
              >
                <option value="WORKTREE">Arbeitskopie</option>
                <option value="INDEX">Index</option>
              </select>
              <input
                className="w-24 rounded border border-zinc-300 px-1 py-0.5 font-mono dark:border-zinc-600 dark:bg-zinc-950"
                value={
                  compareRev === 'WORKTREE' || compareRev === 'INDEX' ? '' : String(compareRev)
                }
                onChange={(e) => {
                  setPreset('custom')
                  setCompareRev(e.target.value.trim() || 'WORKTREE')
                }}
                placeholder="Ziel-Commit"
                title="Optional: anderer Commit statt Arbeitskopie/Index"
              />
            </>
          )}
          <div className="flex rounded border border-zinc-300 dark:border-zinc-600">
            <button
              type="button"
              className={`px-2 py-0.5 ${viewMode === 'split' ? 'bg-zinc-200 dark:bg-zinc-700' : ''}`}
              onClick={() => setViewMode('split')}
            >
              Nebeneinander
            </button>
            <button
              type="button"
              className={`px-2 py-0.5 ${viewMode === 'unified' ? 'bg-zinc-200 dark:bg-zinc-700' : ''}`}
              onClick={() => setViewMode('unified')}
            >
              Unified
            </button>
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded border border-zinc-300 px-2 py-0.5 hover:bg-zinc-50 dark:border-zinc-600"
            onClick={() => void load()}
          >
            <Loader2 className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            Aktualisieren
          </button>
        </div>
      }
    >
      {!loading && !error && viewMode === 'unified' && (
        <pre className="m-0 min-h-[50vh] overflow-auto p-3 font-mono text-xs leading-relaxed text-zinc-800 dark:text-zinc-100">
          {patch.trim() ? patch : '(Keine Unterschiede)'}
        </pre>
      )}
      {!loading && !error && viewMode === 'split' && (
        <div className="grid min-h-[50vh] grid-cols-2 divide-x divide-zinc-200 dark:divide-zinc-700">
          <div className="min-w-0 overflow-auto">
            <p className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-100 px-2 py-1 text-[10px] font-semibold dark:border-zinc-700 dark:bg-zinc-800">
              {baseRev}
            </p>
            <table className="w-full border-collapse font-mono text-[11px]">
              <tbody>
                {splitRows.map((row, i) => (
                  <tr
                    key={i}
                    className={
                      row.kind === 'remove'
                        ? 'bg-red-100/80 dark:bg-red-950/40'
                        : row.kind === 'same'
                          ? ''
                          : 'bg-zinc-50/50 dark:bg-zinc-900/30'
                    }
                  >
                    <td className="w-10 select-none border-r border-zinc-200 px-1 text-right text-zinc-400 dark:border-zinc-800">
                      {row.leftNum ?? ''}
                    </td>
                    <td className="whitespace-pre-wrap break-all px-1">{row.left}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="min-w-0 overflow-auto">
            <p className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-100 px-2 py-1 text-[10px] font-semibold dark:border-zinc-700 dark:bg-zinc-800">
              {compareRev}
            </p>
            <table className="w-full border-collapse font-mono text-[11px]">
              <tbody>
                {splitRows.map((row, i) => (
                  <tr
                    key={i}
                    className={
                      row.kind === 'add'
                        ? 'bg-emerald-100/80 dark:bg-emerald-950/40'
                        : row.kind === 'same'
                          ? ''
                          : 'bg-zinc-50/50 dark:bg-zinc-900/30'
                    }
                  >
                    <td className="w-10 select-none border-r border-zinc-200 px-1 text-right text-zinc-400 dark:border-zinc-800">
                      {row.rightNum ?? ''}
                    </td>
                    <td className="whitespace-pre-wrap break-all px-1">{row.right}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ViewerShell>
  )
}
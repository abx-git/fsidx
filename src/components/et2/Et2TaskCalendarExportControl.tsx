import { Calendar, ChevronDown, Loader2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TaskCalendarSource } from '../../lib/et2/task-calendar-map'
import {
  canUseGoogleCalendarExport,
  exportSingleTaskCalendar,
  exportTasksAsIcsFile,
  exportTasksToGoogleCalendar,
  isGoogleCalendarSignedIn,
  loadWritableCalendars,
  taskHasSchedulableDate,
  type CalendarExportTarget,
} from '../../lib/et2/task-calendar-export'
import {
  defaultCalendarId,
  type GoogleCalendarListEntry,
} from '../../lib/et2/google-calendar-events'
import { ensureGoogleCalendarAccessToken } from '../../lib/et2/google-calendar-oauth'
import type { TaskCalendarSubtreeNode } from '../../lib/et2/task-calendar-subtree'

type ExportMode = 'single' | 'bulk'

interface Props {
  mode: ExportMode
  tasks: TaskCalendarSource[]
  icsFileName: string
  compact?: boolean
  disabled?: boolean
  /** Full bundle for „Teilbaum exportieren“. */
  subtreeTasks?: TaskCalendarSubtreeNode[]
  subtreeRootId?: string | null
}

export function Et2TaskCalendarExportControl({
  mode,
  tasks,
  icsFileName,
  compact = false,
  disabled = false,
  subtreeTasks,
  subtreeRootId = null,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [exportSubtree, setExportSubtree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [signedIn, setSignedIn] = useState(() => isGoogleCalendarSignedIn())
  const [googleAvailable, setGoogleAvailable] = useState(() => canUseGoogleCalendarExport())
  const [calendars, setCalendars] = useState<GoogleCalendarListEntry[]>([])
  const [calendarId, setCalendarId] = useState('primary')
  const [status, setStatus] = useState<string | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    setGoogleAvailable(canUseGoogleCalendarExport())
    setSignedIn(isGoogleCalendarSignedIn())
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current?.contains(e.target as Node)) return
      setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onDoc, true)
    return () => document.removeEventListener('pointerdown', onDoc, true)
  }, [menuOpen])

  const ensureCalendars = useCallback(async () => {
    const list = await loadWritableCalendars()
    setCalendars(list)
    setCalendarId(defaultCalendarId(list))
    setSignedIn(true)
    return list
  }, [])

  const confirmAllowWithoutDate = useCallback((): boolean => {
    if (mode !== 'single' || tasks.length !== 1) return false
    if (taskHasSchedulableDate(tasks[0])) return false
    return window.confirm('Termin ohne Fälligkeitsdatum anlegen? Es wird die aktuelle Zeit als Start verwendet.')
  }, [mode, tasks])

  const runExport = useCallback(
    async (target: CalendarExportTarget) => {
      const allowWithoutDueDate =
        mode === 'single' && tasks.length === 1 && !taskHasSchedulableDate(tasks[0])
      if (allowWithoutDueDate && !confirmAllowWithoutDate()) return

      setBusy(true)
      setStatus(null)
      const mapOpts = { allowWithoutDueDate: allowWithoutDueDate || undefined }
      try {
        if (target === 'google') {
          if (!googleAvailable) {
            window.alert('Google OAuth Client-ID fehlt (VITE_GOOGLE_OAUTH_CLIENT_ID).')
            return
          }
          if (!signedIn) {
            await ensureGoogleCalendarAccessToken('consent')
          }
          const list = calendars.length > 0 ? calendars : await ensureCalendars()
          const cal = calendarId || defaultCalendarId(list)
          if (mode === 'single' && tasks.length === 1) {
            const r = await exportSingleTaskCalendar(tasks[0], 'google', {
              ...mapOpts,
              calendarId: cal,
              exportSubtree: exportSubtree && Boolean(subtreeRootId),
              subtreeTasks: exportSubtree ? subtreeTasks : undefined,
              subtreeRootId: exportSubtree ? (subtreeRootId ?? undefined) : undefined,
              fileName: exportSubtree ? icsFileName.replace(/\.ics$/, '-teilbaum.ics') : icsFileName,
            })
            if (!r.ok) {
              window.alert(r.message ?? 'Export fehlgeschlagen.')
              return
            }
            if (r.message) window.alert(r.message)
            setStatus(
              r.created && r.created > 1
                ? `${r.created} Termine im Teilbaum angelegt${r.message ? ' (mit Hinweisen)' : ''}.`
                : r.htmlLink
                  ? 'In Google Kalender angelegt.'
                  : 'Exportiert.',
            )
          } else {
            const r = await exportTasksToGoogleCalendar(tasks, cal, mapOpts)
            if (r.created === 0) {
              window.alert('Keine exportierbaren Aufgaben.')
              return
            }
            setStatus(`${r.created} Termin(e) angelegt${r.skipped ? `, ${r.skipped} übersprungen` : ''}.`)
          }
        } else if (mode === 'single' && tasks.length === 1) {
          const r = await exportSingleTaskCalendar(tasks[0], 'ics', {
            ...mapOpts,
            fileName: exportSubtree
              ? icsFileName.replace(/\.ics$/, '-teilbaum.ics')
              : icsFileName,
            exportSubtree: exportSubtree && Boolean(subtreeRootId),
            subtreeTasks: exportSubtree ? subtreeTasks : undefined,
            subtreeRootId: exportSubtree ? (subtreeRootId ?? undefined) : undefined,
          })
          if (!r.ok) {
            window.alert(r.message ?? 'Export fehlgeschlagen.')
            return
          }
          if (r.message) window.alert(r.message)
          setStatus(
            r.created && r.created > 1
              ? `${r.created} Termine als ICS (Teilbaum)${r.message ? ' (mit Hinweisen)' : ''}.`
              : 'ICS heruntergeladen.',
          )
        } else {
          const r = exportTasksAsIcsFile(tasks, icsFileName, mapOpts)
          if (r.downloaded === 0) {
            window.alert('Keine exportierbaren Aufgaben.')
            return
          }
          setStatus(`${r.downloaded} Termin(e) als ICS${r.skipped ? `, ${r.skipped} übersprungen` : ''}.`)
        }
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Kalender-Export fehlgeschlagen.')
      } finally {
        setBusy(false)
        setMenuOpen(false)
      }
    },
    [
      calendars,
      calendarId,
      confirmAllowWithoutDate,
      googleAvailable,
      icsFileName,
      mode,
      signedIn,
      tasks,
      ensureCalendars,
      exportSubtree,
      subtreeRootId,
      subtreeTasks,
    ],
  )

  const signInAndExportGoogle = useCallback(() => {
    void (async () => {
      try {
        await ensureGoogleCalendarAccessToken('consent')
        await ensureCalendars()
        setSignedIn(true)
        await runExport('google')
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.')
      }
    })()
  }, [ensureCalendars, runExport])

  const label =
    mode === 'single'
      ? compact
        ? 'Kalender'
        : 'In Google Kalender exportieren'
      : 'Alle Aufgaben exportieren'

  const primaryIsGoogle = googleAvailable && signedIn
  const primaryIsSignIn = googleAvailable && !signedIn

  return (
    <div ref={wrapRef} className="relative inline-flex flex-col items-end">
      <div className="inline-flex max-w-full rounded border border-sky-200 bg-white dark:border-sky-800 dark:bg-zinc-950">
        <button
          type="button"
          disabled={disabled || busy || tasks.length === 0}
          className="inline-flex h-6 max-w-[10rem] items-center gap-0.5 truncate px-1.5 text-[10px] font-medium text-sky-800 hover:bg-sky-50 disabled:opacity-40 dark:text-sky-200 dark:hover:bg-sky-950/40"
          title={label}
          onClick={() => {
            if (primaryIsGoogle) void runExport('google')
            else if (primaryIsSignIn) signInAndExportGoogle()
            else void runExport('ics')
          }}
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Calendar className="h-3 w-3 shrink-0" />}
          <span className="truncate">{label}</span>
        </button>
        <button
          type="button"
          disabled={disabled || busy || tasks.length === 0}
          className="inline-flex h-6 items-center border-l border-sky-200 px-0.5 text-sky-800 hover:bg-sky-50 disabled:opacity-40 dark:border-sky-800 dark:text-sky-200"
          aria-expanded={menuOpen}
          aria-label="Export-Optionen"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <ChevronDown className="h-3 w-3" />
        </button>
      </div>
      {status && <span className="mt-0.5 max-w-[14rem] text-right text-[9px] text-emerald-700">{status}</span>}
      {menuOpen && (
        <div
          className="absolute right-0 top-full z-50 mt-0.5 min-w-[12rem] rounded-md border border-zinc-200 bg-white py-0.5 text-[11px] shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          role="menu"
        >
          {googleAvailable && signedIn && (
            <>
              <button
                type="button"
                role="menuitem"
                className="flex w-full px-2.5 py-1.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800"
                onClick={() => void runExport('google')}
              >
                Google Kalender
              </button>
              {calendars.length > 1 && (
                <div className="border-t border-zinc-100 px-2.5 py-1.5 dark:border-zinc-800">
                  <label className="text-[9px] text-zinc-500" htmlFor="fsidx-gcal-target">
                    Zielkalender
                  </label>
                  <select
                    id="fsidx-gcal-target"
                    className="mt-0.5 w-full rounded border border-zinc-300 px-1 py-0.5 text-[10px] dark:border-zinc-600 dark:bg-zinc-950"
                    value={calendarId}
                    onChange={(e) => setCalendarId(e.target.value)}
                    onFocus={() => {
                      if (calendars.length === 0) void ensureCalendars()
                    }}
                  >
                    {(calendars.length > 0 ? calendars : [{ id: 'primary', summary: 'Standard' }]).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.summary}
                        {'primary' in c && c.primary ? ' (Standard)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}
          {googleAvailable && !signedIn && (
            <button
              type="button"
              role="menuitem"
              className="flex w-full px-2.5 py-1.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800"
              onClick={signInAndExportGoogle}
            >
              Bei Google anmelden…
            </button>
          )}
          {mode === 'single' && subtreeTasks && subtreeRootId && (
            <label className="flex cursor-pointer items-center gap-2 border-t border-b border-zinc-100 px-2.5 py-1.5 text-[10px] dark:border-zinc-800">
              <input
                type="checkbox"
                checked={exportSubtree}
                onChange={(e) => setExportSubtree(e.target.checked)}
              />
              Teilbaum exportieren
            </label>
          )}
          <button
            type="button"
            role="menuitem"
            className="flex w-full px-2.5 py-1.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800"
            onClick={() => void runExport('ics')}
          >
            ICS herunterladen
          </button>
          {!googleAvailable && (
            <p className="border-t border-zinc-100 px-2.5 py-1 text-[9px] text-zinc-500 dark:border-zinc-800">
              Google: VITE_GOOGLE_OAUTH_CLIENT_ID setzen
            </p>
          )}
        </div>
      )}
    </div>
  )
}
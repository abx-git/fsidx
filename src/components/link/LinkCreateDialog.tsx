import { ExternalLink, Link2, Loader2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { FsidxLinkOpenIn } from '../../types/link-file'
import { parseLinkInput, suggestLinkOpenIn } from '../../lib/link/parse-link-input'
import { normalizeLinkUrl } from '../../lib/link/link-file'

export interface LinkCreateResult {
  title: string
  url: string
  note: string
  openIn: FsidxLinkOpenIn
}

interface LinkCreateDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: (result: LinkCreateResult) => void | Promise<void>
  busy?: boolean
}

const PLACEHOLDER = `URL oder Freitext, z. B.:
https://miro.com/app/board/…
Sprint Board | https://miro.com/app/board/…
[Wiki](https://example.com/wiki)

Zweite Zeile = URL, erste Zeile = Titel. Weitere Zeilen = Notiz.`

export function LinkCreateDialog({ open, onClose, onConfirm, busy = false }: LinkCreateDialogProps) {
  const [raw, setRaw] = useState('')
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [openIn, setOpenIn] = useState<FsidxLinkOpenIn>('iframe')
  const [touched, setTouched] = useState({ title: false, url: false, openIn: false })

  useEffect(() => {
    if (!open) return
    setRaw('')
    setTitle('')
    setUrl('')
    setNote('')
    setOpenIn('iframe')
    setTouched({ title: false, url: false, openIn: false })
  }, [open])

  const parsed = useMemo(() => parseLinkInput(raw), [raw])

  useEffect(() => {
    if (!parsed || !raw.trim()) return
    if (!touched.title) setTitle(parsed.title)
    if (!touched.url) setUrl(parsed.url)
    if (!touched.openIn) setOpenIn(parsed.openIn)
    if (!note && parsed.note) setNote(parsed.note)
  }, [parsed, raw, touched, note])

  useEffect(() => {
    if (touched.url || !url.trim()) return
    try {
      const n = normalizeLinkUrl(url)
      setOpenIn(suggestLinkOpenIn(n))
    } catch {
      /* ignore */
    }
  }, [url, touched.url])

  if (!open) return null

  const urlValid = (() => {
    try {
      normalizeLinkUrl(url)
      return true
    } catch {
      return false
    }
  })()

  const canSubmit = title.trim().length > 0 && urlValid && !busy

  const submit = () => {
    if (!canSubmit) return
    void onConfirm({
      title: title.trim(),
      url: normalizeLinkUrl(url),
      note: note.trim(),
      openIn,
    })
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-labelledby="link-create-title"
        className="flex max-h-[min(90vh,640px)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <h2 id="link-create-title" className="flex items-center gap-2 text-sm font-semibold text-violet-950 dark:text-violet-100">
            <Link2 className="h-4 w-4" />
            Web-Link anlegen
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded p-1 hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Einfügen oder tippen
            <textarea
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={PLACEHOLDER}
              rows={5}
              className="mt-1 w-full resize-y rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 font-mono text-[13px] leading-snug text-zinc-900 placeholder:text-zinc-400 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100"
              autoFocus
            />
          </label>

          {parsed && raw.trim() && (
            <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
              Erkannt — Felder unten kannst du noch anpassen.
            </p>
          )}

          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Titel
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTouched((t) => ({ ...t, title: true }))
                setTitle(e.target.value)
              }}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>

          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
            URL
            <input
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => {
                setTouched((t) => ({ ...t, url: true }))
                setUrl(e.target.value)
              }}
              className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm dark:bg-zinc-950 ${
                url && !urlValid
                  ? 'border-red-400 dark:border-red-700'
                  : 'border-zinc-300 dark:border-zinc-600'
              }`}
            />
          </label>

          <fieldset className="space-y-1">
            <legend className="text-xs font-medium text-zinc-600 dark:text-zinc-300">Öffnen als</legend>
            <div className="flex flex-wrap gap-3 text-xs">
              {(
                [
                  { value: 'iframe' as const, label: 'Vorschau hier' },
                  { value: 'tab' as const, label: 'Neuer Tab (SSO / Miro)' },
                ] as const
              ).map((opt) => (
                <label key={opt.value} className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="link-create-open-in"
                    className="accent-violet-700"
                    checked={openIn === opt.value}
                    onChange={() => {
                      setTouched((t) => ({ ...t, openIn: true }))
                      setOpenIn(opt.value)
                    }}
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Notiz <span className="font-normal text-zinc-400">(optional)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="mt-1 w-full resize-y rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>

          {urlValid && (
            <a
              href={normalizeLinkUrl(url)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-violet-800 hover:underline dark:text-violet-300"
            >
              <ExternalLink className="h-3 w-3" />
              Ziel im Browser testen
            </a>
          )}
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-600"
          >
            Abbrechen
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={submit}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-40"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Anlegen
          </button>
        </div>
      </div>
    </div>
  )
}
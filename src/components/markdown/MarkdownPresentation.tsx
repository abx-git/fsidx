import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react'
import type { FileSourceStore } from '../../lib/file-sources'
import { splitMarkdownIntoSlides } from '../../lib/markdown-presentation'
import { MarkdownContent } from './MarkdownContent'

type MarkdownPresentationProps = {
  content: string
  docPath?: string
  fileSources?: FileSourceStore | null
  onExit?: () => void
}

export function MarkdownPresentation({
  content,
  docPath,
  fileSources = null,
  onExit,
}: MarkdownPresentationProps) {
  const shellRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)

  const slides = useMemo(() => splitMarkdownIntoSlides(content), [content])

  useEffect(() => {
    setIndex((i) => Math.min(i, Math.max(0, slides.length - 1)))
  }, [slides.length])

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => Math.min(slides.length - 1, Math.max(0, i + delta)))
    },
    [slides.length],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        if (e.key === ' ') e.preventDefault()
        go(1)
        return
      }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        go(-1)
        return
      }
      if (e.key === 'Home') {
        setIndex(0)
        return
      }
      if (e.key === 'End') {
        setIndex(slides.length - 1)
        return
      }
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          void document.exitFullscreen()
        } else {
          onExit?.()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onExit, slides.length])

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const toggleFullscreen = () => {
    const el = shellRef.current
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void el.requestFullscreen?.()
  }

  const slide = slides[index] ?? ''

  return (
    <div ref={shellRef} className="flex min-h-0 flex-1 flex-col bg-zinc-900 text-zinc-100">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-700/80 bg-zinc-900/95 px-3 py-2 text-xs">
        <span className="text-zinc-400">
          Folie {index + 1} / {slides.length}
          {slides.length === 1 ? ' (kein --- Trenner)' : ''}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="rounded-md border border-zinc-600 px-2 py-1 hover:bg-zinc-800 disabled:opacity-40"
            disabled={index <= 0}
            onClick={() => go(-1)}
            aria-label="Vorherige Folie"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="rounded-md border border-zinc-600 px-2 py-1 hover:bg-zinc-800 disabled:opacity-40"
            disabled={index >= slides.length - 1}
            onClick={() => go(1)}
            aria-label="Nächste Folie"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="ml-1 inline-flex items-center gap-1 rounded-md border border-zinc-600 px-2 py-1 hover:bg-zinc-800"
            onClick={toggleFullscreen}
            title="Vollbild"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4 md:p-10">
        <article
          className="markdown-preview md-presentation-slide w-full max-w-5xl rounded-xl bg-white px-6 py-8 text-[17px] leading-relaxed text-zinc-900 shadow-2xl md:px-10 md:py-12"
          aria-live="polite"
        >
          {slide.trim() ? (
            <MarkdownContent content={slide} docPath={docPath} fileSources={fileSources} />
          ) : (
            <p className="text-center text-zinc-400">Leere Folie</p>
          )}
        </article>
      </div>

      <div className="shrink-0 border-t border-zinc-700/80 px-3 py-2 text-center text-[11px] text-zinc-500">
        ← → oder Leertaste · Esc zurück zur Vorschau · Folientrenner: eigene Zeile mit{' '}
        <span className="font-mono text-zinc-400">---</span>
      </div>
    </div>
  )
}
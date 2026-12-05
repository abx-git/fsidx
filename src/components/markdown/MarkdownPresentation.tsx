import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyStart,
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Type,
} from 'lucide-react'
import type { FileSourceStore } from '../../lib/file-sources'
import { splitMarkdownIntoSlides } from '../../lib/markdown-presentation'
import { presentationSlideVerticalClass } from '../../lib/markdown-presentation-layout'
import { useMarkdownPresentationLayout } from '../../hooks/useMarkdownPresentationLayout'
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
  const { settings, bumpFontSize, setHorizontalAlign, setVerticalAlign } =
    useMarkdownPresentationLayout()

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
      if (e.key === 'f' || e.key === 'F') {
        toggleFullscreenRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onExit, slides.length])

  useEffect(() => {
    const onFs = () => {
      const el = shellRef.current
      setFullscreen(Boolean(el && document.fullscreenElement === el))
    }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const toggleFullscreen = useCallback(() => {
    const el = shellRef.current
    if (!el) return
    if (document.fullscreenElement === el) void document.exitFullscreen()
    else void el.requestFullscreen?.()
  }, [])

  const toggleFullscreenRef = useRef(toggleFullscreen)
  toggleFullscreenRef.current = toggleFullscreen

  const slide = slides[index] ?? ''

  return (
    <div
      ref={shellRef}
      className={`md-presentation-root flex min-h-0 flex-1 flex-col bg-zinc-900 text-zinc-100 ${
        fullscreen ? 'md-presentation-root--fullscreen' : ''
      }`}
    >
      <div
        className={`md-presentation-toolbar flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-700/80 bg-zinc-900/95 px-3 py-2 text-xs ${
          fullscreen ? 'md-presentation-toolbar--overlay' : ''
        }`}
      >
        <span className="text-zinc-400">
          Folie {index + 1} / {slides.length}
          {slides.length === 1 ? ' (kein --- Trenner)' : ''}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <PresentationLayoutControls
            fontSizePx={settings.fontSizePx}
            horizontalAlign={settings.horizontalAlign}
            verticalAlign={settings.verticalAlign}
            onFontBump={bumpFontSize}
            onHorizontalAlign={setHorizontalAlign}
            onVerticalAlign={setVerticalAlign}
          />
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
            title="Vollbild (F)"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          </div>
        </div>
      </div>

      <div
        className={`md-presentation-stage relative flex min-h-0 w-full flex-1 flex-col overflow-y-auto ${
          fullscreen ? 'md-presentation-stage--fullscreen' : ''
        }`}
      >
        <article
          className={[
            'markdown-preview md-presentation-slide mx-auto box-border w-full max-w-none rounded-xl bg-white px-6 py-8 leading-relaxed text-zinc-900 shadow-2xl md:px-10 md:py-12',
            presentationSlideVerticalClass(settings.verticalAlign),
          ]
            .filter(Boolean)
            .join(' ')}
          style={{
            fontSize: `${settings.fontSizePx}px`,
            textAlign: settings.horizontalAlign,
          }}
          aria-live="polite"
        >
          {slide.trim() ? (
            <MarkdownContent content={slide} docPath={docPath} fileSources={fileSources} />
          ) : (
            <p className="text-center text-zinc-400">Leere Folie</p>
          )}
        </article>
      </div>

      {!fullscreen && (
        <div className="shrink-0 border-t border-zinc-700/80 px-3 py-2 text-center text-[11px] text-zinc-500">
          ← → oder Leertaste · F Vollbild · Esc zurück · Schrift & Ausrichtung in der Toolbar · Folientrenner:{' '}
          <span className="font-mono text-zinc-400">---</span>
        </div>
      )}
    </div>
  )
}

type LayoutControlsProps = {
  fontSizePx: number
  horizontalAlign: 'left' | 'center' | 'right'
  verticalAlign: 'top' | 'center' | 'bottom'
  onFontBump: (delta: number) => void
  onHorizontalAlign: (align: 'left' | 'center' | 'right') => void
  onVerticalAlign: (align: 'top' | 'center' | 'bottom') => void
}

function PresentationLayoutControls({
  fontSizePx,
  horizontalAlign,
  verticalAlign,
  onFontBump,
  onHorizontalAlign,
  onVerticalAlign,
}: LayoutControlsProps) {
  const btn =
    'rounded-md border border-zinc-600 px-1.5 py-1 hover:bg-zinc-800 disabled:opacity-40'
  const btnActive = 'bg-zinc-700 ring-1 ring-sky-500/50'

  return (
    <div
      className="flex flex-wrap items-center gap-1.5 border-r border-zinc-700/80 pr-2"
      role="group"
      aria-label="Folienlayout"
    >
      <span className="inline-flex items-center gap-0.5 text-zinc-500" title="Schriftgröße">
        <Type className="h-3.5 w-3.5" aria-hidden />
        <button type="button" className={btn} onClick={() => onFontBump(-1)} aria-label="Schrift kleiner">
          −
        </button>
        <span className="min-w-[2.25rem] text-center tabular-nums text-zinc-300">{fontSizePx}px</span>
        <button type="button" className={btn} onClick={() => onFontBump(1)} aria-label="Schrift größer">
          +
        </button>
      </span>
      <span className="text-zinc-600" aria-hidden>
        |
      </span>
      <span className="inline-flex items-center gap-0.5" title="Horizontale Ausrichtung">
        <button
          type="button"
          className={`${btn} ${horizontalAlign === 'left' ? btnActive : ''}`}
          onClick={() => onHorizontalAlign('left')}
          aria-label="Text links"
          aria-pressed={horizontalAlign === 'left'}
        >
          <AlignLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={`${btn} ${horizontalAlign === 'center' ? btnActive : ''}`}
          onClick={() => onHorizontalAlign('center')}
          aria-label="Text zentriert"
          aria-pressed={horizontalAlign === 'center'}
        >
          <AlignCenter className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={`${btn} ${horizontalAlign === 'right' ? btnActive : ''}`}
          onClick={() => onHorizontalAlign('right')}
          aria-label="Text rechts"
          aria-pressed={horizontalAlign === 'right'}
        >
          <AlignRight className="h-4 w-4" />
        </button>
      </span>
      <span className="inline-flex items-center gap-0.5" title="Vertikale Position auf der Folie">
        <button
          type="button"
          className={`${btn} ${verticalAlign === 'top' ? btnActive : ''}`}
          onClick={() => onVerticalAlign('top')}
          aria-label="Inhalt oben"
          aria-pressed={verticalAlign === 'top'}
        >
          <AlignVerticalJustifyStart className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={`${btn} ${verticalAlign === 'center' ? btnActive : ''}`}
          onClick={() => onVerticalAlign('center')}
          aria-label="Inhalt vertikal zentriert"
          aria-pressed={verticalAlign === 'center'}
        >
          <AlignVerticalJustifyCenter className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={`${btn} ${verticalAlign === 'bottom' ? btnActive : ''}`}
          onClick={() => onVerticalAlign('bottom')}
          aria-label="Inhalt unten"
          aria-pressed={verticalAlign === 'bottom'}
        >
          <ArrowDownToLine className="h-4 w-4" />
        </button>
      </span>
    </div>
  )
}
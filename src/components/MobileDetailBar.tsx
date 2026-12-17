import { Info } from 'lucide-react'

interface MobileDetailBarProps {
  label: string
  onOpen: () => void
  /** Platz für die Index-Statuszeile unterhalb (px). */
  stackAbovePx?: number
}

/** Fixed action bar on narrow viewports where the detail sidebar is hidden (`lg`). */
export function MobileDetailBar({ label, onOpen, stackAbovePx = 0 }: MobileDetailBarProps) {
  return (
    <div
      className="fixed inset-x-0 z-40 border-t border-zinc-200 bg-white/95 px-3 py-2 backdrop-blur-sm dark:border-zinc-700 dark:bg-zinc-950/95 lg:hidden"
      style={{
        bottom: stackAbovePx,
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
      >
        <Info className="size-4 shrink-0" aria-hidden />
        <span className="truncate">Details{label ? ` · ${label}` : ''}</span>
      </button>
    </div>
  )
}
import { useCallback, useState } from 'react'
import {
  clampPresentationFontSize,
  type PresentationHorizontalAlign,
  type PresentationLayoutSettings,
  type PresentationVerticalAlign,
  loadPresentationLayout,
  savePresentationLayout,
} from '../lib/markdown-presentation-layout'

export function useMarkdownPresentationLayout() {
  const [settings, setSettings] = useState<PresentationLayoutSettings>(() => loadPresentationLayout())

  const patchSettings = useCallback((patch: Partial<PresentationLayoutSettings>) => {
    setSettings((prev) => {
      const next: PresentationLayoutSettings = {
        ...prev,
        ...patch,
        fontSizePx: patch.fontSizePx != null ? clampPresentationFontSize(patch.fontSizePx) : prev.fontSizePx,
      }
      savePresentationLayout(next)
      return next
    })
  }, [])

  const setFontSizePx = useCallback(
    (fontSizePx: number) => patchSettings({ fontSizePx }),
    [patchSettings],
  )

  const bumpFontSize = useCallback(
    (delta: number) => {
      setSettings((prev) => {
        const next = {
          ...prev,
          fontSizePx: clampPresentationFontSize(prev.fontSizePx + delta),
        }
        savePresentationLayout(next)
        return next
      })
    },
    [],
  )

  const setHorizontalAlign = useCallback(
    (horizontalAlign: PresentationHorizontalAlign) => patchSettings({ horizontalAlign }),
    [patchSettings],
  )

  const setVerticalAlign = useCallback(
    (verticalAlign: PresentationVerticalAlign) => patchSettings({ verticalAlign }),
    [patchSettings],
  )

  return {
    settings,
    setFontSizePx,
    bumpFontSize,
    setHorizontalAlign,
    setVerticalAlign,
  }
}
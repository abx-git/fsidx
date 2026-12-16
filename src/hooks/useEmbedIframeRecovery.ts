import { useEffect, useRef } from 'react'

/** Nach längerer Tab-Hintergrundzeit kann das Embed-Iframe leer sein (Speicher). */
const MIN_HIDDEN_BEFORE_RECOVER_MS = 30_000

export function useEmbedIframeRecovery(onRecover: () => void): void {
  const onRecoverRef = useRef(onRecover)
  onRecoverRef.current = onRecover

  useEffect(() => {
    let hiddenAt: number | null = null

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
        return
      }
      const wasHiddenLong =
        hiddenAt !== null && Date.now() - hiddenAt >= MIN_HIDDEN_BEFORE_RECOVER_MS
      hiddenAt = null
      if (wasHiddenLong) onRecoverRef.current()
    }

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) onRecoverRef.current()
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [])
}
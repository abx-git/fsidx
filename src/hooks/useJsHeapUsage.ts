import { useEffect, useState } from 'react'
import { formatBytes } from '../lib/format'

type HeapMemory = {
  usedJSHeapSize: number
  jsHeapSizeLimit: number
}

function readHeap(): HeapMemory | null {
  const mem = (performance as Performance & { memory?: HeapMemory }).memory
  if (!mem?.usedJSHeapSize) return null
  return mem
}

/** Chromium: `performance.memory` — in anderen Browsern `null`. */
export function useJsHeapUsage(pollMs = 3_000): string | null {
  const [label, setLabel] = useState<string | null>(() => {
    const mem = readHeap()
    return mem ? formatBytes(mem.usedJSHeapSize) : null
  })

  useEffect(() => {
    const mem = readHeap()
    if (!mem) return

    const tick = () => {
      const next = readHeap()
      if (next) setLabel(formatBytes(next.usedJSHeapSize))
    }
    tick()
    const id = window.setInterval(tick, pollMs)
    return () => clearInterval(id)
  }, [pollMs])

  return label
}
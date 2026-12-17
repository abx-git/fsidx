import { describe, expect, it } from 'vitest'
import {
  formatScannedProgress,
  indexProgressPercent,
  indexStorageLabel,
  resolveIndexStorageMode,
} from './index-status'

describe('index-status', () => {
  it('klassifiziert Speicher vs. lokaler Index', () => {
    expect(resolveIndexStorageMode('paged', 'handles', null)).toBe('paged')
    expect(resolveIndexStorageMode('memory', 'handles', 'warn')).toBe('memory')
    expect(resolveIndexStorageMode('memory', 'files', null)).toBe('memory')
    expect(indexStorageLabel('paged')).toContain('fsidx')
  })

  it('berechnet Fortschritt nur mit bekannter Gesamtzahl', () => {
    expect(indexProgressPercent(50, 100)).toBe(50)
    expect(indexProgressPercent(200, 100)).toBe(100)
    expect(indexProgressPercent(10, undefined)).toBeNull()
  })

  it('formatiert gescannte Einträge', () => {
    expect(formatScannedProgress(1200, 5000)).toMatch(/1\.200.*5\.000/)
    expect(formatScannedProgress(42, undefined)).toMatch(/42/)
  })
})
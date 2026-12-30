import { describe, expect, it } from 'vitest'
import {
  inferFsmapRootsFromMarkerEntries,
  isFsmapMapConfigPath,
  scopeFsmapRoot,
} from './fsmap-paths'

describe('fsmap-paths', () => {
  it('erkennt _map/map.config.json', () => {
    expect(isFsmapMapConfigPath('_map/map.config.json')).toBe(true)
    expect(inferFsmapRootsFromMarkerEntries(['_map/map.config.json'])).toEqual([''])
  })

  it('erkennt verschachtelte Karten-Workspaces', () => {
    expect(inferFsmapRootsFromMarkerEntries(['flugplatz/_map/map.config.json'])).toEqual([
      'flugplatz',
    ])
  })

  it('scopeFsmapRoot wie R-Base', () => {
    expect(scopeFsmapRoot('', [''])).toBe('')
    expect(scopeFsmapRoot('flugplatz/SPL-A04', ['flugplatz'])).toBe('flugplatz')
  })
})
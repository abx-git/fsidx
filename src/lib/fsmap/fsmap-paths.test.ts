import { describe, expect, it } from 'vitest'
import {
  inferFsmapProjectDirsFromEntries,
  primaryGpkgNameForProjectDir,
  scopeFsmapRoot,
} from './fsmap-paths'

describe('fsmap-paths', () => {
  it('infers project dirs from sidecar', () => {
    expect(inferFsmapProjectDirsFromEntries(['lageplan.fsmap.json'])).toEqual([''])
    expect(inferFsmapProjectDirsFromEntries(['flugplatz/lageplan.fsmap.json'])).toEqual(['flugplatz'])
  })

  it('scopeFsmapRoot longest match', () => {
    const roots = ['', 'flugplatz']
    expect(scopeFsmapRoot('flugplatz', roots)).toBe('flugplatz')
    expect(scopeFsmapRoot('flugplatz/sub', roots)).toBe('flugplatz')
  })

  it('primaryGpkgNameForProjectDir', () => {
    const paths = ['flugplatz/lageplan.fsmap.json', 'flugplatz/lageplan.gpkg']
    expect(primaryGpkgNameForProjectDir('flugplatz', paths)).toBe('lageplan.gpkg')
  })
})
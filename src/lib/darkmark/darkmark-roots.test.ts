import { describe, expect, it } from 'vitest'
import { inferDarkmarkRootsFromMarkerEntries } from './darkmark-roots'

describe('darkmark-roots', () => {
  it('leitet Workspace-Stämme aus darkmark.project.json ab', () => {
    expect(
      inferDarkmarkRootsFromMarkerEntries(['notes/darkmark.project.json', 'a.md']),
    ).toEqual(['notes'])
    expect(inferDarkmarkRootsFromMarkerEntries(['darkmark.project.json'])).toEqual([''])
  })

  it('erkennt fsidx-Marker und .darkmark/project.json', () => {
    expect(
      inferDarkmarkRootsFromMarkerEntries([
        'vault/.fsidx-darkmark.json',
        'notes/.darkmark/project.json',
        'Other/Darkmark.Project.JSON',
      ]),
    ).toEqual(['vault', 'notes', 'Other'])
  })
})
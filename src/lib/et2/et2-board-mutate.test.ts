import { describe, expect, it } from 'vitest'
import { updateEt2BoardNodeTitle } from './et2-board-mutate'
import type { Et2BoardSnapshotV1 } from '../../types/et2-legacy'

const sample: Et2BoardSnapshotV1 = {
  format: 'hierarchical-task-manager',
  version: 1,
  scope: 'board',
  roots: [
    {
      id: 'a',
      title: 'Root',
      children: [{ id: 'b', title: 'Child', children: [] }],
    },
  ],
}

describe('updateEt2BoardNodeTitle', () => {
  it('updates nested node title', () => {
    const next = updateEt2BoardNodeTitle(sample, 'b', 'Updated')
    expect(next?.roots[0].children[0].title).toBe('Updated')
  })

  it('returns null when id missing', () => {
    expect(updateEt2BoardNodeTitle(sample, 'missing', 'x')).toBeNull()
  })
})
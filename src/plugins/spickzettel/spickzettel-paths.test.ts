import { describe, expect, it } from 'vitest'
import { isSpickzettelJsonPath, pickNewSpickzettelPath, spickzettelFileName } from './spickzettel-paths'

describe('spickzettel-paths', () => {
  it('detects suffix paths', () => {
    expect(isSpickzettelJsonPath('docs/Git.spickzettel.json')).toBe(true)
    expect(isSpickzettelJsonPath('spickzettel.json')).toBe(true)
    expect(isSpickzettelJsonPath('other.json')).toBe(false)
  })

  it('builds safe file names', () => {
    expect(spickzettelFileName('Git Flow')).toBe('Git Flow.spickzettel.json')
  })

  it('picks non-colliding paths', () => {
    const p = pickNewSpickzettelPath('a', ['a/Spickzettel.spickzettel.json'])
    expect(p).toBe('a/Spickzettel-2.spickzettel.json')
  })
})
import { describe, expect, it } from 'vitest'
import { isActiveIndexSearch } from './index-search-ui'

describe('isActiveIndexSearch', () => {
  it('erkennt nicht-leere Suchanfragen', () => {
    expect(isActiveIndexSearch('foo')).toBe(true)
    expect(isActiveIndexSearch('  x ')).toBe(true)
    expect(isActiveIndexSearch('')).toBe(false)
    expect(isActiveIndexSearch('   ')).toBe(false)
  })
})
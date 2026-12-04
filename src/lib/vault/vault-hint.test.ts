import { describe, expect, it } from 'vitest'
import { validateVaultPasswordHint } from './vault-hint'
import { parseVaultMarker, vaultMarkerContent } from './marker'

describe('validateVaultPasswordHint', () => {
  it('allows empty hint', () => {
    expect(validateVaultPasswordHint('secret', '')).toBeNull()
    expect(validateVaultPasswordHint('secret', '   ')).toBeNull()
  })

  it('rejects hint equal to or containing password', () => {
    expect(validateVaultPasswordHint('MyVault99', 'MyVault99')).not.toBeNull()
    expect(validateVaultPasswordHint('MyVault99', 'Tip: MyVault99!')).not.toBeNull()
    expect(validateVaultPasswordHint('MyVault99', 'vault')).not.toBeNull()
  })

  it('allows unrelated hints', () => {
    expect(validateVaultPasswordHint('xK9!mN2', 'Alter Hund, neues Jahr')).toBeNull()
  })
})

describe('vault marker passwordHint', () => {
  it('round-trips hint in marker json', () => {
    const text = vaultMarkerContent('Safe', 'Buchseite 42')
    const parsed = parseVaultMarker(text)
    expect(parsed?.passwordHint).toBe('Buchseite 42')
    expect(text).toContain('"passwordHint"')
  })
})
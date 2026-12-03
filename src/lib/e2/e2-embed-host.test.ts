import { describe, expect, it } from 'vitest'
import { shouldPushHostJsonToEmbed } from './e2-embed-host'

describe('shouldPushHostJsonToEmbed', () => {
  const base = {
    mode: 'follow-parent' as const,
    parentJson: 'a',
    lastPushedParentJson: null as string | null,
    sessionBootstrapped: false,
    embedDirty: false,
    ready: true,
  }

  it('blockiert session-modus nach erstem Push', () => {
    expect(
      shouldPushHostJsonToEmbed({
        ...base,
        mode: 'session',
        sessionBootstrapped: true,
        lastPushedParentJson: 'a',
        parentJson: 'b',
      }),
    ).toBe(false)
  })

  it('erlaubt follow-parent bei neuer parent-json', () => {
    expect(
      shouldPushHostJsonToEmbed({
        ...base,
        lastPushedParentJson: 'a',
        parentJson: 'b',
      }),
    ).toBe(true)
  })

  it('blockiert bei dirty', () => {
    expect(shouldPushHostJsonToEmbed({ ...base, embedDirty: true })).toBe(false)
  })
})
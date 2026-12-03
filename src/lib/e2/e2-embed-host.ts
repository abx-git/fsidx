/**
 * Steuert, wann fsidx erneut `e2/embed-load` an das Iframe schickt.
 * Nach Autosave driftet `lastSentJson` vom React-`json`-Prop — ohne diese
 * Logik würde ein erneutes Load den E2-Store zurücksetzen (WYSIWYG/Attribute).
 */
export type E2HostJsonPushMode = 'follow-parent' | 'session'

export function shouldPushHostJsonToEmbed(opts: {
  mode: E2HostJsonPushMode
  parentJson: string
  lastPushedParentJson: string | null
  sessionBootstrapped: boolean
  embedDirty: boolean
  ready: boolean
}): boolean {
  if (!opts.ready) return false
  if (opts.embedDirty) return false
  if (opts.mode === 'session' && opts.sessionBootstrapped) return false
  if (opts.lastPushedParentJson === opts.parentJson) return false
  return true
}
/**
 * Built-in fsidx plugins. Called once before the app shell mounts (see main.tsx).
 * No separate npm package or build — plugins ship in the same Vite bundle as fsidx.
 */
import { registerFsidxPlugin } from './registry'
import { spickzettelPlugin } from './spickzettel/plugin'

let loaded = false

export function loadFsidxPlugins(): void {
  if (loaded) return
  registerFsidxPlugin(spickzettelPlugin)
  loaded = true
}
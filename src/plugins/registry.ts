import type { FileViewerKind } from '../lib/file-viewers'
import type {
  FsidxCreatePlugin,
  FsidxFilenamePlugin,
  FsidxPlugin,
  FsidxViewerPlugin,
  FsidxViewerPluginProps,
} from './types'
import { createElement } from 'react'

const plugins: FsidxPlugin[] = []

export function registerFsidxPlugin(plugin: FsidxPlugin): void {
  if (plugins.some((p) => p.id === plugin.id)) {
    throw new Error(`fsidx plugin already registered: ${plugin.id}`)
  }
  plugins.push(plugin)
}

export function listFsidxPlugins(): readonly FsidxPlugin[] {
  return plugins
}

export function getViewerPlugins(): FsidxViewerPlugin[] {
  return plugins.map((p) => p.viewer).filter((v): v is FsidxViewerPlugin => Boolean(v))
}

export function getViewerPluginByKind(kind: FileViewerKind): FsidxViewerPlugin | undefined {
  return getViewerPlugins().find((v) => v.kind === kind)
}

export function pluginViewerMatchesPath(path: string): FsidxViewerPlugin[] {
  return getViewerPlugins()
    .filter((v) => v.matchesPath(path))
    .sort((a, b) => b.defaultPriority - a.defaultPriority)
}

export function pluginDefaultViewerKind(path: string): FileViewerKind | null {
  const matches = pluginViewerMatchesPath(path)
  return matches[0]?.kind ?? null
}

export function pluginViewerMenuOptions(path: string): { kind: FileViewerKind; label: string }[] {
  return pluginViewerMatchesPath(path).map((v) => ({ kind: v.kind, label: v.label }))
}

export function renderPluginViewer(
  kind: FileViewerKind,
  props: FsidxViewerPluginProps,
): ReturnType<typeof createElement> | null {
  const plugin = getViewerPluginByKind(kind)
  if (!plugin) return null
  return createElement(plugin.Viewer, props)
}

export function getCreatePlugins(): FsidxCreatePlugin[] {
  return plugins.map((p) => p.create).filter((c): c is FsidxCreatePlugin => Boolean(c))
}

export function getFilenamePlugins(): FsidxFilenamePlugin[] {
  return plugins.map((p) => p.filename).filter((f): f is FsidxFilenamePlugin => Boolean(f))
}
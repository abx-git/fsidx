# fsidx Plugins (built-in)

Plugins extend fsidx **inside the same Vite bundle**. There is no separate npm package, `npm install` step, or build pipeline for plugins.

## Registration and load order

1. `src/plugins/load.ts` — `loadFsidxPlugins()` registers all built-in plugins.
2. Called once from `src/main.tsx` **before** `createRoot(…).render(<App />)`.
3. Each plugin calls `registerFsidxPlugin(…)` in `src/plugins/registry.ts`.

Example (Spickzettel):

```typescript
// src/plugins/spickzettel/plugin.ts
export const spickzettelPlugin: FsidxPlugin = { id: 'spickzettel', viewer: …, create: …, filename: … }

// src/plugins/load.ts
registerFsidxPlugin(spickzettelPlugin)
```

## What a plugin can provide

| Hook | Used by |
|------|---------|
| `viewer` | `file-viewers.ts`, `FileViewerRouter` — path match, menu label, React viewer |
| `create` | Toolbar „Anlegen“ via `App` → `pluginCreateActions` |
| `filename` | `filename-prompt.ts` — rename dialog stems |

## Spickzettel module layout

```
src/plugins/spickzettel/
  plugin.ts           # registration entry
  catalog.ts, tree.ts, parse.ts, …
  examples/spickzettel.json   # Beispiel: Git-Workflow (fsidx-spickzettel-v1)
  components/         # catalog tree + list editor UI
  SpickzettelViewer.tsx
  useSpickzettelDocument.ts
```

## npm install

Only the **fsidx** project root:

```bash
npm install
npm run dev
```

Spickzettel is available immediately after start (no extra install or `npm run build` for a sub-app).
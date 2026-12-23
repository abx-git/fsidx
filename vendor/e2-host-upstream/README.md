# E2 `/host/` route (upstream patch reference)

fsidx opens **full E2** for editing via iframe → `VITE_E2_EMBED_ORIGIN/host/?parentOrigin=…` (not `/embed/`).

Upstream implementation lives in [abx-git/E2](https://github.com/abx-git/E2):

- `src/app/host/page.tsx`
- `src/components/storm-board-host.tsx`

Same postMessage protocol as embed — see E2 `docs/EMBED-HOST.md`.
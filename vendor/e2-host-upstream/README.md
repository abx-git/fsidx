# E2 `/host/` route (upstream patch reference)

fsidx opens **full E2** for editing via iframe → `VITE_E2_EMBED_ORIGIN/host/?parentOrigin=…` (not `/embed/`).

Patch files in this folder (copy into [abx-git/E2](https://github.com/abx-git/E2)):

- `page.tsx` → `src/app/host/page.tsx`
- `storm-board-host.tsx` → `src/components/storm-board-host.tsx`
- Extend `docs/EMBED-HOST.md` per `EMBED-HOST.md.snippet`
- Bump `package.json` version (fsidx expects ≥ **0.2.4** with `/host/` deployed)

Same postMessage protocol as embed — see E2 `docs/EMBED-HOST.md`.
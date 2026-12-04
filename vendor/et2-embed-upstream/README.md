# ET2 embed upstream patch

fsidx expects **abx-git/ET2** to expose `/embed/` with host protocol `et2/embed-*`
(mirror of E2 `e2/embed-*`).

The files in this folder match commit **aea39af** in a local ET2 clone. Merge them into
[abx-git/ET2](https://github.com/abx-git/ET2) and deploy static GitHub Pages before the
hosted ET2 iframe works in production.

Until then, override with a local/static ET2 build via `VITE_ET2_EMBED_ORIGIN`.
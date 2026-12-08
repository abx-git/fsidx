import { readBlobFromStore, type FileSourceStore } from './file-sources'
import { resolveAssetPathCandidates } from './markdown-assets'

/** Original Markdown-`![](…)`-Pfad, wenn `src` eine Blob-URL für die Anzeige ist. */
export const FSIDX_EDITABLE_IMG_SRC = 'data-fsidx-src'

export async function loadImageBlobForMarkdownRef(
  docPath: string,
  fileSources: FileSourceStore,
  markdownRef: string,
): Promise<Blob | null> {
  const candidates = resolveAssetPathCandidates(docPath, markdownRef)
  for (const resolved of candidates) {
    if (/^(https?:|data:|blob:)/i.test(resolved)) continue
    try {
      return await readBlobFromStore(fileSources, resolved)
    } catch {
      /* nächster Kandidat */
    }
  }
  return null
}

function revokeIfTracked(img: HTMLImageElement, objectUrls: Set<string>) {
  const prev = img.getAttribute('src')
  if (prev && prev.startsWith('blob:') && objectUrls.has(prev)) {
    URL.revokeObjectURL(prev)
    objectUrls.delete(prev)
  }
}

export async function hydrateEditableImages(
  root: HTMLElement,
  docPath: string,
  fileSources: FileSourceStore | null,
  objectUrls: Set<string>,
): Promise<void> {
  if (!fileSources) return

  const imgs = Array.from(root.querySelectorAll('img'))
  await Promise.all(
    imgs.map(async (img) => {
      let markdownRef = img.getAttribute(FSIDX_EDITABLE_IMG_SRC)
      if (!markdownRef) {
        const rawSrc = img.getAttribute('src') ?? ''
        if (!rawSrc || /^(blob:|https?:|data:)/i.test(rawSrc)) return
        markdownRef = rawSrc
      }

      const blob = await loadImageBlobForMarkdownRef(docPath, fileSources, markdownRef)
      if (!blob) return

      revokeIfTracked(img, objectUrls)
      const objectUrl = URL.createObjectURL(blob)
      objectUrls.add(objectUrl)
      img.setAttribute(FSIDX_EDITABLE_IMG_SRC, markdownRef)
      img.src = objectUrl
    }),
  )
}

export function revokeEditableImageUrls(objectUrls: Set<string>) {
  for (const url of objectUrls) URL.revokeObjectURL(url)
  objectUrls.clear()
}
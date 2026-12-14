/** Rich MDXEditor only accepts `markdown` on mount; wait until disk load bound this path. */
export function richMarkdownEditorReady(
  filePath: string,
  contentPath: string | null | undefined,
  loading: boolean,
): boolean {
  if (loading) return false
  return contentPath === filePath
}
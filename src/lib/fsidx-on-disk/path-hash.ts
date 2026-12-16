/** Stable 16-hex-char path hash (FNV-1a 64-bit) for shard filenames. */
export function pathHash(path: string): string {
  let h = 0xcbf29ce484222325n
  const prime = 0x100000001b3n
  for (let i = 0; i < path.length; i++) {
    h ^= BigInt(path.charCodeAt(i))
    h = (h * prime) & 0xffffffffffffffffn
  }
  return h.toString(16).padStart(16, '0')
}

export function dirShardFileName(dirPath: string): string {
  return `${pathHash(dirPath)}.json`
}

export function tokenShardKey(token: string): string {
  const c = token.charAt(0)
  if (c >= 'a' && c <= 'z') return c
  if (c >= '0' && c <= '9') return c
  return '_'
}

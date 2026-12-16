import { FSIDX_DIR_NAME } from './constants'

export function shouldIndexDirectoryName(name: string): boolean {
  return name !== FSIDX_DIR_NAME
}

export function isFsidxIndexPath(relativePath: string): boolean {
  const norm = relativePath.replace(/\\/g, '/')
  return norm === FSIDX_DIR_NAME || norm.startsWith(`${FSIDX_DIR_NAME}/`)
}

import { Et2BoardOutline } from './Et2BoardOutline'

/** @deprecated Use Et2BoardOutline — kept for imports. */
export function Et2BoardRootsPreview({ json }: { json: string }) {
  return <Et2BoardOutline json={json} readOnly />
}
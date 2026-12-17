/** Aktive Index-Suche: Trefferliste im Hauptbereich beibehalten, Vorschau in der Seitenleiste. */
export function isActiveIndexSearch(searchQuery: string): boolean {
  return searchQuery.trim().length > 0
}
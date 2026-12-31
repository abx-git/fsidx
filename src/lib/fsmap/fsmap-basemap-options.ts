/** Werte müssen zu fsmap `map.config.json` → `basemap` passen. */
export type FsmapBasemapChoice =
  | 'none'
  | 'osm'
  | 'cartoLight'
  | 'cartoDark'
  | 'opentopomap'
  | 'esriImagery'
  | 'esriStreet'

export const FSMAP_BASEMAP_PROMPT_LINES: { key: string; id: FsmapBasemapChoice; label: string }[] =
  [
    { key: '1', id: 'osm', label: 'OpenStreetMap' },
    { key: '2', id: 'cartoLight', label: 'Carto Positron (hell)' },
    { key: '3', id: 'cartoDark', label: 'Carto Dark Matter' },
    { key: '4', id: 'opentopomap', label: 'OpenTopoMap' },
    { key: '5', id: 'esriImagery', label: 'Esri Satellit' },
    { key: '6', id: 'esriStreet', label: 'Esri Straßenkarte' },
    { key: '7', id: 'none', label: 'Ohne Hintergrund' },
  ]

export function parseBasemapPromptInput(raw: string | null): FsmapBasemapChoice | null {
  if (raw === null) return null
  const t = raw.trim().toLowerCase()
  if (!t) return null
  const byKey = FSMAP_BASEMAP_PROMPT_LINES.find((o) => o.key === t)
  if (byKey) return byKey.id
  const byId = FSMAP_BASEMAP_PROMPT_LINES.find((o) => o.id.toLowerCase() === t)
  return byId?.id ?? null
}

export function basemapPromptText(): string {
  const lines = FSMAP_BASEMAP_PROMPT_LINES.map((o) => `${o.key} = ${o.label}`)
  return `Hintergrundkarte (Basemap):\n${lines.join('\n')}\n\nNummer eingeben (Standard: 1 = OpenStreetMap):`
}
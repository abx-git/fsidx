/** Workspace-side index directory (source of truth for large folders). */
export const FSIDX_DIR_NAME = '.fsidx'

export const FSIDX_FORMAT = 1
export const FSIDX_GENERATOR = 'fsidx'

/** In-memory full manifest is allowed at or below this many files+dirs. */
export const MEMORY_INDEX_MAX_ENTRIES = 5_000

/** Legacy `webkitdirectory` picker cannot hold arbitrary File objects. */
export const LEGACY_FILE_LIST_MAX_FILES = 5_000

export const SEARCH_FLUSH_EVERY = 20_000

/** Metadaten-Checkpoint während eines langen Erst-Walks (Tab-Absturz / Error 110). */
export const WALK_META_CHECKPOINT_EVERY = 2_500

/** Große Indizes: Hintergrund-Sync nach Reload höchstens in diesem Abstand. */
export const LARGE_INDEX_SYNC_MIN_INTERVAL_MS = 6 * 60 * 60 * 1000

export const FSIDX_META_FILE = 'meta.json'
export const FSIDX_JOURNAL_FILE = 'journal.jsonl'
export const FSIDX_ET2_COUNTS_FILE = 'et2-counts.json'
export const FSIDX_ET2_PATHS_FILE = 'et2-paths.json'
export const FSIDX_DIRS_SUBDIR = 'dirs'
export const FSIDX_SEARCH_SUBDIR = 'search'

export const LEGACY_FILE_LIST_CAP_MESSAGE =
  'Dieser Browser lädt den ganzen Ordner in den Speicher (kein File-System-Access). Maximal 5000 Dateien — bitte Chrome oder Edge nutzen für große Ordner.'

export const FSIDX_WRITE_DENIED_MESSAGE =
  'Kein Schreibzugriff für den Index-Ordner .fsidx/ — großer Index bleibt flüchtig und kann den Browser belasten.'

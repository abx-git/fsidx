import { ChevronRight, Database, Focus, FolderOpen, Lock, Map, Shield } from 'lucide-react'
import { scopeFsmapRoot } from '../lib/fsmap/fsmap-paths'
import { isFsmapEmbedDisabledForRoot } from '../lib/fsmap/fsmap-embed-prefs'
import { scopeAncestorCrumbs } from '../lib/workspace-scope'
import { scopeVaultRoot } from '../lib/vault/vault-paths'
import { isVaultUnlocked } from '../lib/vault/vault-session'
import { scopeRBaseRoot } from '../lib/r-base/rbase-roots'
import { isRBaseEmbedDisabledForRoot } from '../lib/r-base/rbase-embed-prefs'

interface ScopeBarProps {
  workspaceRootName: string
  scopePath: string
  onSelectScope: (path: string) => void
  variant?: 'default' | 'compact'
  vaultRoots?: string[]
  rbaseRoots?: string[]
  rbaseEmbedDisabledRoots?: string[]
  onSetRBaseEmbedEnabled?: (workspaceRoot: string, enabled: boolean) => void
  fsmapRoots?: string[]
  fsmapEmbedDisabledRoots?: string[]
  onSetFsmapEmbedEnabled?: (workspaceRoot: string, enabled: boolean) => void
}

export function ScopeBar({
  workspaceRootName,
  scopePath,
  onSelectScope,
  variant = 'default',
  vaultRoots = [],
  rbaseRoots = [],
  rbaseEmbedDisabledRoots = [],
  onSetRBaseEmbedEnabled,
  fsmapRoots = [],
  fsmapEmbedDisabledRoots = [],
  onSetFsmapEmbedEnabled,
}: ScopeBarProps) {
  const crumbs = scopeAncestorCrumbs(scopePath, workspaceRootName)
  const isCompact = variant === 'compact'
  const activeVaultRoot = scopeVaultRoot(scopePath, vaultRoots)
  const inVaultScope = vaultRoots.includes('') || activeVaultRoot !== null
  const vaultRootKey = vaultRoots.includes('') ? '' : activeVaultRoot ?? ''
  const vaultLocked = inVaultScope && !isVaultUnlocked(vaultRootKey)
  const activeRBaseRoot = scopeRBaseRoot(scopePath, rbaseRoots)
  const atRBaseRoot =
    activeRBaseRoot !== null &&
    scopePath.replace(/\\/g, '/') === activeRBaseRoot.replace(/\\/g, '/')
  const rbaseEmbedDisabled =
    atRBaseRoot && isRBaseEmbedDisabledForRoot(activeRBaseRoot, rbaseEmbedDisabledRoots)
  const activeFsmapRoot = scopeFsmapRoot(scopePath, fsmapRoots)
  const atFsmapRoot =
    activeFsmapRoot !== null &&
    scopePath.replace(/\\/g, '/') === activeFsmapRoot.replace(/\\/g, '/')
  const fsmapEmbedDisabled =
    atFsmapRoot && isFsmapEmbedDisabledForRoot(activeFsmapRoot, fsmapEmbedDisabledRoots)

  return (
    <div
      className={`flex flex-wrap items-center gap-1 border-b px-3 py-2 ${
        vaultLocked
          ? 'border-blue-200 bg-blue-50/80 dark:border-blue-900/50 dark:bg-blue-950/35'
          : 'border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-900/40'
      } ${isCompact ? 'text-xs' : 'text-sm'}`}
    >
      <Focus className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />
      <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Scope</span>
      {vaultLocked && (
        <span className="mr-1 inline-flex items-center gap-1 rounded bg-blue-200/90 px-1.5 py-0.5 text-[10px] font-semibold text-blue-950 dark:bg-blue-900 dark:text-blue-100">
          <Shield className="h-3 w-3" aria-hidden />
          <Lock className="h-3 w-3" aria-hidden />
          Tresor
        </span>
      )}
      {crumbs.map((crumb, i) => {
        const isLast = i === crumbs.length - 1
        const crumbIsVault = vaultRoots.includes(crumb.path)
        return (
          <span key={crumb.path} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3 w-3 text-zinc-400" />}
            <button
              type="button"
              disabled={isLast}
              onClick={() => onSelectScope(crumb.path)}
              className={`rounded px-1 font-medium ${
                crumbIsVault ? 'inline-flex items-center gap-0.5' : ''
              } ${
                isLast
                  ? 'cursor-default text-emerald-800 dark:text-emerald-200'
                  : 'text-zinc-600 hover:bg-zinc-200/80 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
              title={isLast ? 'Aktueller Scope' : `Scope auf „${crumb.label}“ setzen`}
            >
              {crumbIsVault && <Shield className="h-3 w-3 text-blue-800" aria-hidden />}
              {crumb.label}
            </button>
          </span>
        )
      })}
      <div className="ml-auto flex flex-wrap items-center gap-1">
        {atFsmapRoot && onSetFsmapEmbedEnabled && (
          <button
            type="button"
            onClick={() => onSetFsmapEmbedEnabled(activeFsmapRoot!, fsmapEmbedDisabled)}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-950 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
            title={
              fsmapEmbedDisabled
                ? 'Eingebetteten Lageplan (fsmap) für diesen Ordner aktivieren'
                : 'Statt fsmap die normale Ordneransicht anzeigen'
            }
          >
            {fsmapEmbedDisabled ? (
              <>
                <Map className="h-3 w-3" />
                Lageplan
              </>
            ) : (
              <>
                <FolderOpen className="h-3 w-3" />
                Ordneransicht
              </>
            )}
          </button>
        )}
        {atRBaseRoot && onSetRBaseEmbedEnabled && (
          <button
            type="button"
            onClick={() => onSetRBaseEmbedEnabled(activeRBaseRoot!, rbaseEmbedDisabled)}
            className="inline-flex items-center gap-1 rounded-md border border-sky-300 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-900 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100"
            title={
              rbaseEmbedDisabled
                ? 'Eingebettete R-Base-Oberfläche für diesen Ordner aktivieren'
                : 'Statt R-Base die normale Ordneransicht (Dateien/Tresor) anzeigen'
            }
          >
            {rbaseEmbedDisabled ? (
              <>
                <Database className="h-3 w-3" />
                R-Base-Oberfläche
              </>
            ) : (
              <>
                <FolderOpen className="h-3 w-3" />
                Ordneransicht
              </>
            )}
          </button>
        )}
      </div>
    </div>
  )
}
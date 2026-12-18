import type { FsidxLinkOpenIn } from '../../types/link-file'
import { normalizeLinkUrl } from './link-file'

export interface ParsedLinkInput {
  title: string
  url: string
  note: string
  openIn: FsidxLinkOpenIn
  /** Rohtext, der nicht in title/url/note ging (z. B. Restzeilen). */
  leftover: string
}

const URL_IN_TEXT =
  /https?:\/\/[^\s<>"')\]]+/i

const MARKDOWN_LINK = /^\s*\[([^\]]+)\]\(\s*(<?)(https?:\/\/[^>\s)]+)>?\s*\)\s*$/i

/** Hosts, die in fsidx meist nicht per Iframe funktionieren (SSO / frame-ancestors). */
const TAB_PREFERRED_HOSTS = [
  'miro.com',
  'figma.com',
  'notion.so',
  'notion.site',
  'atlassian.net',
  'sharepoint.com',
  'office.com',
  'google.com',
]

export function suggestLinkOpenIn(url: string): FsidxLinkOpenIn {
  try {
    const host = new URL(url).hostname.replace(/^www\./i, '').toLowerCase()
    if (TAB_PREFERRED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
      return 'tab'
    }
    if (host.includes('miro.') || host.endsWith('.miro.com')) return 'tab'
  } catch {
    /* ignore */
  }
  return 'iframe'
}

function defaultTitleFromUrl(url: string): string {
  try {
    const u = new URL(url)
    const parts = u.pathname.split('/').filter(Boolean)
    if (parts.length > 0) {
      const last = decodeURIComponent(parts[parts.length - 1]!)
        .replace(/[-_]+/g, ' ')
        .trim()
      if (last && last.length < 80) return last
    }
    return u.hostname.replace(/^www\./i, '')
  } catch {
    return 'Link'
  }
}

function firstUrlInText(text: string): string | null {
  const m = text.match(URL_IN_TEXT)
  return m ? m[0].replace(/[.,;:!?)]+$/, '') : null
}

function parseTitleUrlLine(line: string): { title: string; url: string } | null {
  const trimmed = line.trim()
  const md = trimmed.match(MARKDOWN_LINK)
  if (md) {
    return { title: md[1]!.trim(), url: md[3]!.trim() }
  }
  const autolink = trimmed.match(/^<\s*(https?:\/\/[^>]+)\s*>$/)
  if (autolink) {
    return { title: defaultTitleFromUrl(autolink[1]!), url: autolink[1]! }
  }

  const pipe = trimmed.split('|').map((s) => s.trim())
  if (pipe.length === 2 && pipe[0] && pipe[1]) {
    const a = pipe[0]!
    const b = pipe[1]!
    const urlA = firstUrlInText(a)
    const urlB = firstUrlInText(b)
    if (urlA && !urlB) return { title: b, url: urlA }
    if (urlB && !urlA) return { title: a, url: urlB }
    if (urlA && urlB) return { title: b, url: urlA }
  }

  const colon = trimmed.match(/^(.+?)\s*:\s*(https?:\/\/.+)$/i)
  if (colon) {
    return { title: colon[1]!.trim(), url: colon[2]!.trim() }
  }

  const dash = trimmed.match(/^(.+?)\s+[—–-]\s+(https?:\/\/.+)$/i)
  if (dash) {
    return { title: dash[1]!.trim(), url: dash[2]!.trim() }
  }

  const urlOnly = firstUrlInText(trimmed)
  if (urlOnly) {
    const before = trimmed.slice(0, trimmed.indexOf(urlOnly)).trim()
    const after = trimmed.slice(trimmed.indexOf(urlOnly) + urlOnly.length).trim()
    const titleBit = before || after
    return {
      title: titleBit || defaultTitleFromUrl(urlOnly),
      url: urlOnly,
    }
  }

  return null
}

/**
 * Wandelt Freitext (URL, Markdown-Link, Titel+URL, mehrzeilig) in Link-Felder um.
 */
export function parseLinkInput(raw: string): ParsedLinkInput | null {
  const text = raw.trim()
  if (!text) return null

  const lines = text.split(/\r?\n/).map((l) => l.trim())
  const nonEmpty = lines.filter(Boolean)

  let title = ''
  let url = ''
  const noteLines: string[] = []

  if (nonEmpty.length >= 2) {
    const urlLineIdx = nonEmpty.findIndex((l) => firstUrlInText(l))
    if (urlLineIdx >= 0) {
      const parsed = parseTitleUrlLine(nonEmpty[urlLineIdx]!)
      if (parsed) {
        url = parsed.url
        const titleFromParsed = parsed.title
        const before = nonEmpty.slice(0, urlLineIdx)
        const after = nonEmpty.slice(urlLineIdx + 1)
        if (before.length > 0) {
          title = before.join(' ').trim()
          if (titleFromParsed && titleFromParsed !== defaultTitleFromUrl(url)) {
            noteLines.push(titleFromParsed)
          }
        } else {
          title = titleFromParsed
        }
        noteLines.push(...after)
      }
    }
  }

  if (!url) {
    const single = parseTitleUrlLine(nonEmpty.join(' ')) ?? parseTitleUrlLine(text)
    if (single) {
      title = single.title
      url = single.url
    }
  }

  if (!url) {
    const bare = firstUrlInText(text)
    if (!bare) return null
    url = bare
    title = title || defaultTitleFromUrl(url)
    const withoutUrl = text.replace(url, ' ').replace(/\s+/g, ' ').trim()
    if (withoutUrl && !title) title = withoutUrl
  }

  try {
    url = normalizeLinkUrl(url)
  } catch {
    return null
  }

  if (!title.trim()) title = defaultTitleFromUrl(url)

  const note = noteLines.join('\n').trim()
  return {
    title: title.trim(),
    url,
    note,
    openIn: suggestLinkOpenIn(url),
    leftover: '',
  }
}
import { useMemo } from 'react'
import type { Components } from 'react-markdown'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { FileSourceStore } from '../../lib/file-sources'
import { preprocessObsidianEmbeds } from '../../lib/markdown-assets'
import { isDrawioSource } from '../../lib/drawio'
import { isMermaidSource, isPlantUmlSource } from '../../lib/plantuml'
import { highlightMarkdownCode, hljsCodeClass } from '../../lib/markdown-highlight'
import { reactNodeToPlainText } from '../../lib/markdown-react-children'
import { DrawioDiagram } from './diagrams/DrawioDiagram'
import { MermaidDiagram } from './diagrams/MermaidDiagram'
import { PlantUmlDiagram } from './diagrams/PlantUmlDiagram'
import { MarkdownAssetImage } from './MarkdownAssetImage'

function buildInlinePreviewComponents(
  docPath: string | undefined,
  fileSources: FileSourceStore | null,
  compact: boolean,
): Components {
  const pClass = compact ? 'cm-md-flow my-0' : undefined
  return {
    p({ children, ...props }) {
      return (
        <p className={pClass} {...props}>
          {children}
        </p>
      )
    },
    code({ className, children, ...props }) {
      const match = /language-([\w-]+)/.exec(className ?? '')
      const lang = match?.[1]?.toLowerCase()
      const text = reactNodeToPlainText(children)
      const isFence = Boolean(lang) || text.includes('\n')

      if (isFence) {
        if (lang === 'mermaid' || (!lang && isMermaidSource(text))) {
          return <MermaidDiagram source={text} />
        }
        if (lang === 'plantuml' || lang === 'puml' || (!lang && isPlantUmlSource(text))) {
          return <PlantUmlDiagram source={text} />
        }
        if (lang === 'drawio' || (!lang && isDrawioSource(text))) {
          return <DrawioDiagram source={text} />
        }

        const { html, hlLanguage } = highlightMarkdownCode(text, lang)
        return (
          <code
            className={[hljsCodeClass(hlLanguage), className].filter(Boolean).join(' ')}
            {...props}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        )
      }

      return (
        <code className={className} {...props}>
          {children}
        </code>
      )
    },
    img({ src, alt, title }) {
      if (docPath && fileSources && src && !/^(https?:|data:|blob:)/i.test(src)) {
        return (
          <MarkdownAssetImage
            src={src}
            alt={alt ?? undefined}
            title={title ?? undefined}
            docPath={docPath}
            fileSources={fileSources}
          />
        )
      }
      const lower = (src ?? '').toLowerCase()
      const isSvg = lower.endsWith('.svg') || lower.startsWith('data:image/svg')
      return (
        <img
          src={src}
          alt={alt ?? ''}
          title={title ?? undefined}
          className={isSvg ? 'diagram-svg-img max-w-full' : undefined}
        />
      )
    },
  }
}

export type MarkdownInlineBlockPreviewProps = {
  text: string
  docPath?: string
  fileSources?: FileSourceStore | null
  compact?: boolean
}

/** Gerenderte Vorschau eines einzelnen Markdown-Blocks (kein Inline-Edit-Rekursion). */
export function MarkdownInlineBlockPreview({
  text,
  docPath,
  fileSources = null,
  compact = false,
}: MarkdownInlineBlockPreviewProps) {
  const display = useMemo(() => preprocessObsidianEmbeds(text), [text])
  const components = useMemo(
    () => buildInlinePreviewComponents(docPath, fileSources, compact),
    [docPath, fileSources, compact],
  )
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {display}
    </ReactMarkdown>
  )
}
import { useMemo, type ReactNode } from 'react'
import type { Element as HastElement } from 'hast'
import type { Components } from 'react-markdown'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { FileSourceStore } from '../../lib/file-sources'
import { mdBlockDataAttrs } from '../../lib/markdown-view-click'
import { preprocessObsidianEmbeds } from '../../lib/markdown-assets'
import { isMermaidSource, isPlantUmlSource } from '../../lib/plantuml'
import { isDrawioSource } from '../../lib/drawio'
import { DrawioDiagram } from './diagrams/DrawioDiagram'
import { MermaidDiagram } from './diagrams/MermaidDiagram'
import { PlantUmlDiagram } from './diagrams/PlantUmlDiagram'
import { hljsCodeClass, highlightMarkdownCode } from '../../lib/markdown-highlight'
import { reactNodeToPlainText } from '../../lib/markdown-react-children'
import { MarkdownAssetImage } from './MarkdownAssetImage'
import {
  getBlockSourceSlice,
  isDiagramFenceBlockText,
} from '../../lib/markdown-diagram-fence'

function blockAttrs(
  node: HastElement | undefined,
  extras?: { noInlineEdit?: boolean },
): Record<string, string> | undefined {
  const start = node?.position?.start?.line
  const end = node?.position?.end?.line ?? start
  return mdBlockDataAttrs({ startLine: start, endLine: end, ...extras })
}

function buildMdComponents(
  docPath: string | undefined,
  fileSources: FileSourceStore | null,
  compact: boolean,
  highlightSourceLine: number | null | undefined,
  source: string,
): Components {
  const pClass = compact ? 'cm-md-flow my-0' : undefined
  const focus = (node: HastElement | undefined) => blockClassForLine(node, highlightSourceLine)

  const wrapBlock = (
    node: HastElement | undefined,
    className: string | undefined,
    child: ReactNode,
  ) => (
    <div className={className || undefined} {...blockAttrs(node)}>
      {child}
    </div>
  )

  return {
    p({ node, children, ...props }) {
      const className = [pClass, focus(node)].filter(Boolean).join(' ') || undefined
      return wrapBlock(
        node,
        className,
        <p className={className} {...props}>
          {children}
        </p>,
      )
    },
    h1: ({ node, children, ...props }) => {
      const className = focus(node)
      return wrapBlock(
        node,
        className,
        <h1 className={className} {...props}>
          {children}
        </h1>,
      )
    },
    h2: ({ node, children, ...props }) => {
      const className = focus(node)
      return wrapBlock(
        node,
        className,
        <h2 className={className} {...props}>
          {children}
        </h2>,
      )
    },
    h3: ({ node, children, ...props }) => {
      const className = focus(node)
      return wrapBlock(
        node,
        className,
        <h3 className={className} {...props}>
          {children}
        </h3>,
      )
    },
    h4: ({ node, children, ...props }) => {
      const className = focus(node)
      return wrapBlock(
        node,
        className,
        <h4 className={className} {...props}>
          {children}
        </h4>,
      )
    },
    h5: ({ node, children, ...props }) => {
      const className = focus(node)
      return wrapBlock(
        node,
        className,
        <h5 className={className} {...props}>
          {children}
        </h5>,
      )
    },
    h6: ({ node, children, ...props }) => {
      const className = focus(node)
      return wrapBlock(
        node,
        className,
        <h6 className={className} {...props}>
          {children}
        </h6>,
      )
    },
    ul({ node, children, className, ...props }) {
      const taskList = className?.includes('contains-task-list')
      const listClass = taskList ? 'list-none pl-1' : 'list-disc pl-6'
      return (
        <ul
          className={[listClass, focus(node), className].filter(Boolean).join(' ')}
          {...props}
          {...blockAttrs(node)}
        >
          {children}
        </ul>
      )
    },
    ol({ node, children, className, ...props }) {
      const taskList = className?.includes('contains-task-list')
      const listClass = taskList ? 'list-none pl-1' : 'list-decimal pl-6'
      return (
        <ol
          className={[listClass, focus(node), className].filter(Boolean).join(' ')}
          {...props}
          {...blockAttrs(node)}
        >
          {children}
        </ol>
      )
    },
    li: ({ node, children, className, ...props }) => {
      const liClass =
        [focus(node), className, className?.includes('task-list-item') ? 'list-none' : undefined]
          .filter(Boolean)
          .join(' ') || undefined
      return (
        <li className={liClass} {...props} {...blockAttrs(node)}>
          {children}
        </li>
      )
    },
    blockquote: ({ node, children, ...props }) =>
      wrapBlock(node, focus(node), <blockquote {...props}>{children}</blockquote>),
    pre: ({ node, children, ...props }) => {
      const start = node?.position?.start?.line
      const end = node?.position?.end?.line ?? start
      const slice =
        start && end ? getBlockSourceSlice(source, start, end) : ''
      const diagram = slice ? isDiagramFenceBlockText(slice) : false
      const wrapClass = ['markdown-pre-host', focus(node)].filter(Boolean).join(' ')
      if (diagram) {
        return (
          <div className={wrapClass} {...blockAttrs(node, { noInlineEdit: true })}>
            <pre className="markdown-pre" {...props}>
              {children}
            </pre>
          </div>
        )
      }
      return wrapBlock(
        node,
        wrapClass,
        <pre className="markdown-pre" {...props}>
          {children}
        </pre>,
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

const lineFocusClass =
  'md-preview-line-focus rounded-sm bg-blue-700/10 shadow-[inset_3px_0_0] shadow-blue-700 dark:bg-blue-400/10'

function blockClassForLine(
  node: HastElement | undefined,
  highlightSourceLine: number | null | undefined,
): string | undefined {
  if (!highlightSourceLine) return undefined
  const start = node?.position?.start?.line
  const end = node?.position?.end?.line ?? start
  if (!start) return undefined
  return highlightSourceLine >= start && highlightSourceLine <= (end ?? start)
    ? lineFocusClass
    : undefined
}

export interface MarkdownContentProps {
  content: string
  className?: string
  docPath?: string
  fileSources?: FileSourceStore | null
  /** Zeile im Quelltext, die in der Vorschau hervorgehoben wird. */
  highlightSourceLine?: number | null
}

export function MarkdownContent({
  content,
  className,
  docPath,
  fileSources = null,
  highlightSourceLine = null,
}: MarkdownContentProps) {
  const compact = className?.includes('cm-md-compact') ?? false
  const display = useMemo(() => preprocessObsidianEmbeds(content), [content])
  const components = useMemo(
    () =>
      buildMdComponents(
        docPath,
        fileSources ?? null,
        compact,
        highlightSourceLine,
        content,
      ),
    [docPath, fileSources, compact, highlightSourceLine, content],
  )

  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {display}
      </ReactMarkdown>
    </div>
  )
}
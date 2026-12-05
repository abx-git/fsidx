import { atxHeadingLevel } from '../../lib/markdown-block-edit'

export type MarkdownInlinePlainMirrorProps = {
  text: string
  compact?: boolean
}

/**
 * Spiegelt den Block-Quelltext 1:1 (inkl. Markdown-Syntax) für die Ghost-Textarea.
 * Kein ReactMarkdown — vermeidet abweichende Zeilenumbrüche gegenüber der Textarea.
 */
export function MarkdownInlinePlainMirror({ text, compact }: MarkdownInlinePlainMirrorProps) {
  const level = atxHeadingLevel(text)
  const headingClass = level != null ? `md-inline-plain-mirror-h${level}` : undefined
  return (
    <p
      className={[
        'md-inline-plain-mirror',
        compact ? 'cm-md-flow my-0' : undefined,
        headingClass,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {text || '\u00a0'}
    </p>
  )
}
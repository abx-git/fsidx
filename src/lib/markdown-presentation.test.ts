import { describe, expect, it } from 'vitest'
import { splitMarkdownIntoSlides } from './markdown-presentation'

describe('splitMarkdownIntoSlides', () => {
  it('returns single slide without separator', () => {
    expect(splitMarkdownIntoSlides('# Eins\n\nText')).toEqual(['# Eins\n\nText'])
  })

  it('splits on --- line', () => {
    const md = '# Titel\n\nA\n\n---\n\n# Folie 2\n\nB'
    expect(splitMarkdownIntoSlides(md)).toEqual(['# Titel\n\nA', '# Folie 2\n\nB'])
  })

  it('splits on *** and ignores empty segments', () => {
    expect(splitMarkdownIntoSlides('A\n\n***\n\nB\n\n***\n\n')).toEqual(['A', 'B'])
  })
})
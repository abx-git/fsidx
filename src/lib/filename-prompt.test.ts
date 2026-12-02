import { describe, expect, it } from 'vitest'
import { fileStemForPrompt, resolveRenamedFileName } from './filename-prompt'

describe('fileStemForPrompt', () => {
  it('entfernt Markdown-Endungen', () => {
    expect(fileStemForPrompt('notiz.md', 'x/notiz.md')).toBe('notiz')
  })

  it('entfernt .e2.json', () => {
    expect(fileStemForPrompt('Board.e2.json', 'Board.e2.json')).toBe('Board')
  })

  it('entfernt .drawio', () => {
    expect(fileStemForPrompt('Diag.drawio', 'a/Diag.drawio')).toBe('Diag')
  })

  it('entfernt .tsk.json', () => {
    expect(fileStemForPrompt('Aufgaben.tsk.json', 'p/Aufgaben.tsk.json')).toBe('Aufgaben')
  })
})

describe('resolveRenamedFileName', () => {
  it('hängt .md an', () => {
    expect(resolveRenamedFileName('a/old.md', 'old.md', 'neu')).toBe('neu.md')
  })

  it('hängt .e2.json an', () => {
    expect(resolveRenamedFileName('b/x.e2.json', 'x.e2.json', 'Modell')).toBe('Modell.e2.json')
  })

  it('behält draw.io-Suffix', () => {
    expect(resolveRenamedFileName('c/a.dio', 'a.dio', 'Plan')).toBe('Plan.dio')
  })

  it('hängt .tsk.json an', () => {
    expect(resolveRenamedFileName('d/t.tsk.json', 't.tsk.json', 'Sprint')).toBe('Sprint.tsk.json')
  })
})
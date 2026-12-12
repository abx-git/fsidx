import { describe, expect, it } from 'vitest'
import { buildSpickzettelStaticHtml } from './spickzettel-export-html'
import { loadBundledGitWorkflowExample } from './spickzettel-import-export'

describe('buildSpickzettelStaticHtml', () => {
  it('renders catalog without scripts or interactive controls', () => {
    const html = buildSpickzettelStaticHtml(loadBundledGitWorkflowExample())
    expect(html).toContain('<h1>Git-Workflow</h1>')
    expect(html).toContain('git clone https://github.com/ORG/REPO.git')
    expect(html).toContain('1. Repository klonen')
    expect(html.toLowerCase()).not.toContain('<script')
    expect(html).not.toContain('<button')
  })
})
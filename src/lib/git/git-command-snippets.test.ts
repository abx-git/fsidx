import { describe, expect, it } from 'vitest'
import { buildGitCommandSnippets } from './git-command-snippets'

describe('buildGitCommandSnippets', () => {
  it('includes core commands with absolute cd', () => {
    const list = buildGitCommandSnippets({
      workspaceRootName: 'fsidx',
      scopePath: 'docs',
      workspaceAbsPath: '/home/user/proj',
      isGitRepo: true,
    })
    const ids = list.map((s) => s.id)
    expect(ids).toContain('cd')
    expect(ids).toContain('status')
    expect(ids).toContain('push')
    expect(ids).toContain('pull')
    expect(ids).toContain('clone')
    const push = list.find((s) => s.id === 'push')!
    expect(push.command).toContain("cd '/home/user/proj/docs'")
    expect(push.command).toContain('git push')
  })

  it('adds git init when not a repo', () => {
    const list = buildGitCommandSnippets({
      workspaceRootName: 'x',
      scopePath: '',
      workspaceAbsPath: '',
      isGitRepo: false,
    })
    expect(list.some((s) => s.id === 'init')).toBe(true)
  })
})
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { CsvViewer } from './CsvViewer'

describe('CsvViewer', () => {
  it('renders table cells and switches to text mode', () => {
    const onViewModeChange = vi.fn()
    render(
      <CsvViewer
        fileName="demo.csv"
        filePath="demo.csv"
        content="a,b\n1,2"
        rows={[
          ['a', 'b'],
          ['1', '2'],
        ]}
        onContentChange={() => {}}
        onCellChange={() => {}}
        onAppendRow={() => {}}
        onAppendColumn={() => {}}
        onDeleteRows={() => {}}
        onDeleteColumns={() => {}}
        format={{ delimiter: ',', quote: '"' }}
        onFormatChange={() => {}}
        viewMode="table"
        onViewModeChange={onViewModeChange}
        loading={false}
        error={null}
        onClose={() => {}}
        canWrite
      />,
    )
    expect(screen.getByDisplayValue('a')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Text/i }))
    expect(onViewModeChange).toHaveBeenCalledWith('text')
  })
})
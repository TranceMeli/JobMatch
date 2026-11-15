import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import JobTypeSelect from './JobTypeSelect'

describe('JobTypeSelect', () => {
  it('spricht Bewerber und Unternehmen passend an', () => {
    const { unmount } = render(<JobTypeSelect role="User" onContinue={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Welche Stelle suchst du?' })).toBeInTheDocument()
    unmount()

    render(<JobTypeSelect role="Company" onContinue={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Für welche Stelle sucht ihr?' })).toBeInTheDocument()
  })

  it('zeigt die vorausgewählte Kategorie als gedrückt an', () => {
    render(<JobTypeSelect role="User" onContinue={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Junior Developer' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('übergibt die ausgewählte Kategorie beim Weiter', async () => {
    const onContinue = vi.fn()
    render(<JobTypeSelect role="User" onContinue={onContinue} />)

    await userEvent.click(screen.getByRole('button', { name: 'Junior Developer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Fragen beantworten →' }))

    expect(onContinue).toHaveBeenCalledTimes(1)
    expect(onContinue).toHaveBeenCalledWith('Junior Developer')
  })

  it('ist per Tastatur bedienbar', async () => {
    const onContinue = vi.fn()
    render(<JobTypeSelect role="Company" onContinue={onContinue} />)

    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Junior Developer' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Fragen beantworten →' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')

    expect(onContinue).toHaveBeenCalledWith('Junior Developer')
  })
})

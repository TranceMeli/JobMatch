import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import JobTypeSelect from './JobTypeSelect'
import { getJobTypes } from '../api'

vi.mock('../api', () => ({ getJobTypes: vi.fn() }))

const option = (name) => screen.findByRole('button', { name: new RegExp(`^${name}`) })

describe('JobTypeSelect', () => {
  beforeEach(() => {
    getJobTypes.mockResolvedValue([
      { name: 'Junior Developer', description: 'Programmieren, Web, Datenbanken' },
      { name: 'QA Engineer', description: 'Testen, Automatisierung, Qualität' },
    ])
  })

  it('spricht Bewerber und Unternehmen passend an', async () => {
    const { unmount } = render(<JobTypeSelect role="User" onContinue={vi.fn()} />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Welche Stelle suchst du?' })).toBeInTheDocument()
    await option('Junior Developer')
    unmount()

    render(<JobTypeSelect role="Company" onContinue={vi.fn()} />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Für welche Stelle sucht ihr?' })).toBeInTheDocument()
    await option('Junior Developer')
  })

  it('zeigt alle Kategorien mit Beschreibung, die erste ist vorausgewählt', async () => {
    render(<JobTypeSelect role="User" onContinue={vi.fn()} />)

    expect(await option('Junior Developer')).toHaveAttribute('aria-pressed', 'true')
    expect(await option('QA Engineer')).toHaveTextContent('Testen, Automatisierung, Qualität')
  })

  it('übergibt die ausgewählte Kategorie beim Weiter', async () => {
    const onContinue = vi.fn()
    render(<JobTypeSelect role="User" onContinue={onContinue} />)

    await userEvent.click(await option('QA Engineer'))
    await userEvent.click(screen.getByRole('button', { name: 'Fragen beantworten →' }))

    expect(onContinue).toHaveBeenCalledExactlyOnceWith('QA Engineer')
  })

  it('kennzeichnet beantwortete Kategorien und bietet dort die Antworten an', async () => {
    render(<JobTypeSelect role="User" answered={['QA Engineer']} onContinue={vi.fn()} />)

    await userEvent.click(await option('QA Engineer'))

    expect(await option('QA Engineer')).toHaveTextContent('Fragebogen beantwortet')
    expect(await option('Junior Developer')).not.toHaveTextContent('Fragebogen beantwortet')
    expect(screen.getByRole('button', { name: 'Antworten ansehen →' })).toBeInTheDocument()
  })

  it('ist per Tastatur bedienbar', async () => {
    const onContinue = vi.fn()
    render(<JobTypeSelect role="Company" onContinue={onContinue} />)
    await option('Junior Developer')

    await userEvent.tab()
    expect(await option('Junior Developer')).toHaveFocus()
    await userEvent.tab()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Fragen beantworten →' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')

    expect(onContinue).toHaveBeenCalledWith('Junior Developer')
  })

  it('meldet, wenn die Kategorien nicht geladen werden können', async () => {
    getJobTypes.mockRejectedValue(new Error('x'))
    render(<JobTypeSelect role="User" onContinue={vi.fn()} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('konnten nicht geladen werden')
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { forwardRef, useImperativeHandle, useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SwipeScreen from './SwipeScreen'
import { getMatchingCandidates, undoInterest } from '../api'

vi.mock('../api', () => ({ getMatchingCandidates: vi.fn(), undoInterest: vi.fn() }))

// Attrappe für react-tinder-card: gleiche Ref-Schnittstelle, ohne Animation
vi.mock('react-tinder-card', () => ({
  default: forwardRef(function TinderCardMock({ onSwipe, children }, ref) {
    const [gone, setGone] = useState(false)
    useImperativeHandle(ref, () => ({
      swipe: async (dir) => { setGone(true); onSwipe?.(dir) },
      restoreCard: async () => setGone(false),
    }))
    return <div data-gone={gone}>{children}</div>
  }),
}))

const techBau = {
  userId: 'company-1',
  name: 'TechBau GmbH',
  title: 'Frontend Developer (React)',
  location: 'Karlsruhe',
  tags: ['React'],
  description: 'Wir suchen Verstärkung.',
  matchScore: 83,
  matchReasons: ['Die Teamsprache passt'],
}

function renderScreen(onInterest = vi.fn().mockResolvedValue({ matched: false }), onShowMatches = vi.fn()) {
  render(<SwipeScreen role="User" jobType="Junior Developer" onInterest={onInterest} onShowMatches={onShowMatches} />)
  return { onInterest, onShowMatches }
}

describe('SwipeScreen', () => {
  beforeEach(() => vi.clearAllMocks())

  it('zeigt die Karte mit Score, Gründen und Position', async () => {
    getMatchingCandidates.mockResolvedValue([techBau])
    renderScreen()

    expect(await screen.findByText('TechBau GmbH')).toBeInTheDocument()
    expect(screen.getByText('83 % Match')).toBeInTheDocument()
    expect(screen.getByText(/Die Teamsprache passt/)).toBeInTheDocument()
    expect(screen.getByText('1 von 1')).toBeInTheDocument()
  })

  it('blendet die Aktionen aus, wenn keine Profile übrig sind', async () => {
    getMatchingCandidates.mockResolvedValue([])
    renderScreen()

    expect(await screen.findByRole('heading', { name: 'Alles gesehen' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Interesse zeigen/ })).not.toBeInTheDocument()
  })

  it('zeigt Ladefehler als Hinweis an', async () => {
    getMatchingCandidates.mockRejectedValue(new Error('Bitte erstelle zuerst dein Profil.'))
    renderScreen()

    expect(await screen.findByRole('alert')).toHaveTextContent('Bitte erstelle zuerst dein Profil.')
  })

  it('passt per Pfeiltaste und kann den Swipe rückgängig machen', async () => {
    getMatchingCandidates.mockResolvedValue([techBau])
    undoInterest.mockResolvedValue(null)
    const { onInterest } = renderScreen()
    await screen.findByText('TechBau GmbH')

    await userEvent.keyboard('{ArrowLeft}')

    expect(onInterest).toHaveBeenCalledWith('company-1', false)
    expect(await screen.findByRole('heading', { name: 'Alles gesehen' })).toBeInTheDocument()
    expect(screen.getByText('TechBau GmbH übersprungen.')).toBeInTheDocument() // Ansage für Screenreader

    await userEvent.click(screen.getByRole('button', { name: /Rückgängig/ }))

    expect(undoInterest).toHaveBeenCalledWith('company-1', 'Junior Developer')
    expect(await screen.findByText('1 von 1')).toBeInTheDocument()
  })

  it('zeigt ein Match direkt im Kartenbereich statt als Pop-up', async () => {
    getMatchingCandidates.mockResolvedValue([techBau])
    const { onShowMatches } = renderScreen(vi.fn().mockResolvedValue({ matched: true, matchScore: 83 }))
    await screen.findByText('TechBau GmbH')

    await userEvent.click(screen.getByRole('button', { name: /Interesse zeigen/ }))

    const heading = await screen.findByRole('heading', { name: 'Match mit TechBau GmbH' })
    expect(heading).toHaveFocus()
    expect(screen.getByText('83 % Übereinstimmung')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Rückgängig/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Kontakt ansehen' }))
    expect(onShowMatches).toHaveBeenCalledOnce()
  })
})

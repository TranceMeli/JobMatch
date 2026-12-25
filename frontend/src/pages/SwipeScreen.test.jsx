import { describe, it, expect, vi, beforeEach } from 'vitest'
import { forwardRef, useImperativeHandle, useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SwipeScreen from './SwipeScreen'
import { getMatchingCandidates, reportUser, undoInterest } from '../api'

vi.mock('../api', () => ({ getMatchingCandidates: vi.fn(), undoInterest: vi.fn(), reportUser: vi.fn(), blockUser: vi.fn() }))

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
  jobId: 7,
  name: 'TechBau GmbH',
  title: 'Frontend Developer (React)',
  location: 'Karlsruhe',
  workModel: 'Hybrid',
  salaryMin: 42000,
  salaryMax: 48000,
  tags: ['React'],
  description: 'Wir suchen Verstärkung.',
  matchScore: 83,
  matchReasons: ['Die Teamsprache passt'],
}

function renderScreen(onInterest = vi.fn().mockResolvedValue({ matched: false }), onShowMatches = vi.fn(), props = {}) {
  render(<SwipeScreen role="User" jobType="Junior Developer" onInterest={onInterest} onShowMatches={onShowMatches} {...props} />)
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
    expect(screen.getByRole('heading', { name: 'Frontend Developer (React)' })).toBeInTheDocument()
    expect(screen.getByText(/Karlsruhe · Hybrid · 42\.000–48\.000 € \/ Jahr/)).toBeInTheDocument()
  })

  it('zeigt Datenbasis, Hinweise und nicht erfüllte Muss beider Seiten', async () => {
    getMatchingCandidates.mockResolvedValue([{
      ...techBau, comparedCriteria: 19, totalCriteria: 44, hints: ['Dein Gehaltswunsch liegt 2.000 € über der Spanne'],
      mustConflicts: [
        { topic: 'Arbeitsmodell', ownMust: true, ownAnswer: 'Hybrid', otherAnswer: 'Vor Ort' },
        { topic: 'Deutschniveau', ownMust: false, ownAnswer: 'B1', otherAnswer: null },
      ],
    }])
    renderScreen()

    expect(await screen.findByText('19 von 44 Kriterien verglichen')).toBeInTheDocument()
    expect(screen.getByText('Dein Gehaltswunsch liegt 2.000 € über der Spanne')).toBeInTheDocument()
    expect(screen.getByText('2 Muss passen nicht')).toBeInTheDocument()
    expect(screen.getByText('Arbeitsmodell: Du möchtest Hybrid. Die Stelle bietet Vor Ort.')).toBeInTheDocument()
    expect(screen.getByText('Deutschniveau ist dem Unternehmen wichtig. Deine Angabe: B1.')).toBeInTheDocument()
  })

  it('zwei Stellen desselben Unternehmens sind zwei Karten', async () => {
    getMatchingCandidates.mockResolvedValue([techBau, { ...techBau, jobId: 8, title: 'Backend Developer' }])
    const { onInterest } = renderScreen()
    await screen.findByText('1 von 2')

    await userEvent.click(screen.getByRole('button', { name: /Interesse zeigen/ }))
    await screen.findByText('2 von 2')
    await userEvent.click(screen.getByRole('button', { name: /Passen/ }))

    expect(onInterest.mock.calls.map(([card, positive]) => [card.jobId, positive])).toEqual([[8, true], [7, false]])
  })

  it('lädt Unternehmen die Bewerber der gewählten Stelle und lässt die Stelle wechseln', async () => {
    getMatchingCandidates.mockResolvedValue([])
    const onChoose = vi.fn()
    renderScreen(undefined, undefined, {
      role: 'Company', job: { id: 7, title: 'QA Engineer' }, onChoose,
      choices: [{ value: 7, label: 'QA Engineer' }, { value: 9, label: 'Data Analyst' }],
    })

    expect(await screen.findByRole('heading', { name: 'Kandidaten für QA Engineer' })).toBeInTheDocument()
    expect(getMatchingCandidates).toHaveBeenCalledWith({ jobId: 7 })
    await userEvent.selectOptions(screen.getByLabelText('Stelle'), 'Data Analyst')
    expect(onChoose).toHaveBeenCalledWith('9')
  })

  it('meldet und blockiert von der Karte aus und lädt danach neu', async () => {
    getMatchingCandidates.mockResolvedValueOnce([techBau]).mockResolvedValue([])
    reportUser.mockResolvedValue(null)
    renderScreen()
    await userEvent.click(await screen.findByRole('button', { name: 'TechBau GmbH melden' }))
    const dialog = screen.getByRole('dialog', { name: 'TechBau GmbH melden' })

    // Ohne Grund wird nichts verschickt
    await userEvent.click(within(dialog).getByRole('button', { name: 'Melden' }))
    expect(within(dialog).getByText('Wähle aus, was das Problem ist.')).toBeInTheDocument()
    expect(reportUser).not.toHaveBeenCalled()

    await userEvent.click(within(dialog).getByLabelText('Spam oder Betrug'))
    await userEvent.click(within(dialog).getByLabelText(/Auch blockieren/))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Melden' }))
    expect(reportUser).toHaveBeenCalledWith({ targetUserId: 'company-1', jobId: 7, reason: 'Spam oder Betrug', description: '', block: true })

    await userEvent.click(await screen.findByRole('button', { name: 'Schließen' }))
    expect(await screen.findByRole('heading', { name: 'Alles gesehen' })).toBeInTheDocument()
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

    expect(onInterest).toHaveBeenCalledWith(expect.objectContaining({ userId: 'company-1', jobId: 7 }), false)
    expect(await screen.findByRole('heading', { name: 'Alles gesehen' })).toBeInTheDocument()
    expect(screen.getByText('TechBau GmbH übersprungen.')).toBeInTheDocument() // Ansage für Screenreader

    await userEvent.click(screen.getByRole('button', { name: /Rückgängig/ }))

    expect(undoInterest).toHaveBeenCalledWith(7, 'company-1')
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

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MirrorQuestions from './MirrorQuestions'
import MatchComparison from './MatchComparison'
import { getMirrorQuestions, getComparison } from '../api'

vi.mock('../api', () => ({
  getMirrorQuestions: vi.fn(),
  getComparison: vi.fn(),
}))

const pairs = [
  {
    category: 'Technik',
    applicant: { key: 'technologies', text: 'Mit welchen Technologien möchtest du gerne arbeiten?', type: 'multi', required: true, category: 'Technik' },
    company: { key: 'technologies', text: 'Welche Technologien werden in diesem Team tatsächlich eingesetzt?', type: 'multi', required: true, category: 'Technik' },
  },
  {
    category: 'Zusammenarbeit',
    applicant: { key: 'pairProgramming', text: 'Wie gern arbeitest du im Pair Programming?', type: 'scale', required: false, category: 'Zusammenarbeit' },
    company: { key: 'pairProgramming', text: 'Wie oft wird bei euch im Pair Programming gearbeitet?', type: 'scale', required: false, category: 'Zusammenarbeit' },
  },
]

describe('MirrorQuestions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getMirrorQuestions.mockResolvedValue(pairs)
  })

  it('zeigt die eigene Frage mit der Gegenfrage und markiert Pflichtfragen', async () => {
    render(<MirrorQuestions role="User" jobType="Junior Developer" />)

    expect(await screen.findByText('Mit welchen Technologien möchtest du gerne arbeiten?')).toBeInTheDocument()
    expect(screen.getByText('Welche Technologien werden in diesem Team tatsächlich eingesetzt?')).toBeInTheDocument()
    expect(screen.getByText('Deine Frage · Bewerber:in')).toBeInTheDocument()
    expect(screen.getByText('Pflichtfrage')).toBeInTheDocument()
    expect(screen.getByText('Mehrfachauswahl')).toBeInTheDocument()
  })

  it('wechselt die Perspektive und die Kategorie', async () => {
    const user = userEvent.setup()
    render(<MirrorQuestions role="User" jobType="Junior Developer" />)
    await screen.findByText('Deine Frage · Bewerber:in')

    await user.click(screen.getByRole('button', { name: 'Ich bin Unternehmen' }))
    expect(screen.getByText('Deine Frage · Unternehmen')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Zusammenarbeit \(1\)/ }))
    expect(screen.getByText('Wie oft wird bei euch im Pair Programming gearbeitet?')).toBeInTheDocument()
    expect(screen.queryByText(/Technologien/)).not.toBeInTheDocument()
  })

  it('zeigt eine Fehlermeldung, wenn die Fragen nicht geladen werden können', async () => {
    getMirrorQuestions.mockRejectedValue(new Error('Server nicht erreichbar'))
    render(<MirrorQuestions role="User" jobType="Junior Developer" />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Server nicht erreichbar')
  })
})

const comparison = {
  score: 83,
  matching: 2,
  partial: 1,
  differing: 1,
  open: 0,
  commonThemes: ['Mentoring'],
  items: [
    { category: 'Eckdaten', topic: 'Gehalt', ownAnswer: '45.000 €', otherAnswer: '42.000–48.000 €', status: 'match', weight: 12 },
    { category: 'Technik', topic: 'Technologien', ownAnswer: 'React', otherAnswer: 'React, Vue', status: 'match', weight: 17 },
    { category: 'Technik', topic: 'Werkzeuge', ownAnswer: 'Git', otherAnswer: 'Git, Docker', status: 'partial', weight: 4 },
    { category: 'Rahmenbedingungen', topic: 'Deutschniveau', ownAnswer: 'B1', otherAnswer: 'B2', status: 'mismatch', weight: 5, ownMust: false, otherMust: true },
  ],
}

describe('MatchComparison', () => {
  const match = { userId: 'u1', jobId: 7, jobType: 'Junior Developer', name: 'TechBau GmbH' }

  beforeEach(() => {
    vi.clearAllMocks()
    getComparison.mockResolvedValue(comparison)
  })

  it('fragt den Vergleich für das Match ab und zeigt Score, Antworten und Status mit Text', async () => {
    render(<MatchComparison match={match} onBack={vi.fn()} />)

    expect(await screen.findByText('83 % Match')).toBeInTheDocument()
    expect(getComparison).toHaveBeenCalledWith('u1', 7)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Dein Abgleich mit TechBau GmbH')
    expect(screen.getAllByText('Passt')).toHaveLength(2)
    expect(screen.getByText('Teilweise')).toBeInTheDocument()
    expect(screen.getByText('Weicht ab')).toBeInTheDocument()
    expect(screen.getByText('React, Vue')).toBeInTheDocument()
    expect(screen.getByText(/Mentoring\. Sie fließen/)).toBeInTheDocument()
  })

  it('beginnt mit den Eckdaten aus Profil und Stelle und kennzeichnet Muss-Kriterien', async () => {
    render(<MatchComparison match={match} onBack={vi.fn()} />)

    const facts = await screen.findByRole('region', { name: /Eckdaten/ })
    expect(screen.getAllByRole('region')[0]).toBe(facts)
    expect(facts).toHaveTextContent('aus Profil und Stelle')
    expect(facts).toHaveTextContent('42.000–48.000 €')
    expect(screen.getByText('Muss für TechBau GmbH')).toBeInTheDocument()
    expect(screen.queryByText('Muss für dich')).not.toBeInTheDocument()
  })

  it('zeigt mit dem Schalter nur Abweichungen', async () => {
    const user = userEvent.setup()
    render(<MatchComparison match={match} onBack={vi.fn()} />)
    await screen.findByText('83 % Match')

    await user.click(screen.getByRole('button', { name: 'Nur Abweichungen zeigen (2)' }))

    expect(screen.queryByText('Technologien')).not.toBeInTheDocument()
    expect(screen.getByText('Werkzeuge')).toBeInTheDocument()
    expect(screen.getByText('Deutschniveau')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Alle Fragen zeigen' })).toBeInTheDocument()
  })

  it('zeigt die Fehlermeldung, wenn der Vergleich nicht erlaubt ist', async () => {
    getComparison.mockRejectedValue(new Error('Ein Vergleich ist erst nach einem gegenseitigen Match möglich.'))
    render(<MatchComparison match={match} onBack={vi.fn()} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('gegenseitigen Match')
  })

  it('geht über „Zurück“ zu den Matches', async () => {
    const onBack = vi.fn()
    const user = userEvent.setup()
    render(<MatchComparison match={match} onBack={onBack} />)

    await user.click(screen.getByRole('button', { name: /Zurück zu den Matches/ }))

    expect(onBack).toHaveBeenCalled()
  })
})

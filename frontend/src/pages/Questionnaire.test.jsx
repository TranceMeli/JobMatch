import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import QuestionnairePage from './QuestionnairePage'
import QuestionnaireOverview from './QuestionnaireOverview'
import { getQuestionnaire, getQuestionnaireAnswers, getMyQuestionnaires, saveQuestionnaire } from '../api'

vi.mock('../api', () => ({
  getQuestionnaire: vi.fn(),
  getQuestionnaireAnswers: vi.fn(),
  getMyQuestionnaires: vi.fn(),
  saveQuestionnaire: vi.fn(),
}))

const questions = [
  { key: 'technologies', text: 'Mit welchen Technologien möchtest du gerne arbeiten?', type: 'multi', options: ['React', 'Vue'], required: true, category: 'Technik' },
  { key: 'pairProgramming', text: 'Wie gern arbeitest du im Pair Programming?', type: 'scale', options: [], required: false, category: 'Zusammenarbeit', scaleMin: 'gar nicht', scaleMax: 'sehr gern' },
  { key: 'feedbackFrequency', text: 'Wie oft wünschst du dir Feedback?', type: 'single', options: ['Täglich', 'Wöchentlich'], required: false, category: 'Zusammenarbeit' },
  { key: 'motivation', text: 'Warum hast du dich für die Softwareentwicklung entschieden?', type: 'text', options: [], required: true, category: 'Persönlich' },
]

describe('QuestionnairePage (Schritte pro Kategorie)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getQuestionnaire.mockResolvedValue({ questions })
    getQuestionnaireAnswers.mockResolvedValue({})
  })

  /** Beim ersten Mal fragt die Seite nach dem Umfang: „Alle Fragen“ oder „Schnellstart“ */
  async function renderPage(onSaved = vi.fn(), start = /Alle Fragen/) {
    render(<QuestionnairePage role="User" jobType="Junior Developer" onSaved={onSaved} />)
    await userEvent.click(await screen.findByRole('button', { name: start }))
    await screen.findByRole('heading', { level: 2, name: 'Technik' })
    return onSaved
  }

  it('zeigt Schritt 1 von 3 mit Fortschritt und Kategorie-Leiste', async () => {
    await renderPage()

    expect(screen.getByText('Schritt 1 von 3')).toBeInTheDocument()
    expect(screen.getByText('0 von 4 beantwortet')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Kategorien' })).getAllByRole('button')).toHaveLength(3)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
  })

  it('hält bei einer offenen Pflichtfrage an und nennt sie', async () => {
    await renderPage()

    await userEvent.click(screen.getByRole('button', { name: /Weiter: Zusammenarbeit/ }))

    expect(screen.getByRole('alert')).toHaveTextContent('Mit welchen Technologien möchtest du gerne arbeiten?')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Technik')
  })

  it('geht nach dem Beantworten weiter und beschriftet Skalen', async () => {
    await renderPage()

    await userEvent.click(screen.getByRole('button', { name: 'React' }))
    expect(screen.getByRole('button', { name: 'React' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: /Weiter: Zusammenarbeit/ }))

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Zusammenarbeit')
    expect(screen.getByRole('heading', { level: 2 })).toHaveFocus()
    expect(screen.getByText('1 = gar nicht · 5 = sehr gern')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1 von 5 (gar nicht)' })).toBeInTheDocument()
  })

  it('speichert am Ende alle Antworten', async () => {
    saveQuestionnaire.mockResolvedValue({})
    const onSaved = await renderPage()

    await userEvent.click(screen.getByRole('button', { name: 'React' }))
    await userEvent.click(screen.getByRole('button', { name: /Weiter: Zusammenarbeit/ }))
    await userEvent.click(screen.getByRole('button', { name: '4 von 5' }))
    await userEvent.click(screen.getByRole('button', { name: /Weiter: Persönlich/ }))
    await userEvent.type(screen.getByRole('textbox'), 'Ich lerne gern.')
    await userEvent.click(screen.getByRole('button', { name: 'Antworten speichern' }))

    expect(saveQuestionnaire).toHaveBeenCalledWith('Junior Developer', {
      technologies: ['React'],
      pairProgramming: 4,
      motivation: 'Ich lerne gern.',
    })
    expect(onSaved).toHaveBeenCalledWith('Junior Developer')
  })

  it('nennt im Einstieg den Umfang und führt im Schnellstart nur durch Pflichtfragen', async () => {
    render(<QuestionnairePage role="User" jobType="Junior Developer" onSaved={vi.fn()} />)

    expect(await screen.findByRole('heading', { name: 'Wie möchtest du starten?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Alle Fragen/ })).toHaveTextContent('4 Fragen in 3 Schritten')
    const quick = screen.getByRole('button', { name: /Schnellstart/ })
    expect(quick).toHaveTextContent('2 Pflichtfragen')
    await userEvent.click(quick)

    expect(screen.getByText('Schritt 1 von 2')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Technik' })).toHaveFocus()
    expect(screen.queryByText('Zusammenarbeit')).not.toBeInTheDocument()
  })

  it('zeigt mit gespeicherten Antworten gleich alle Fragen und die gesetzten Muss', async () => {
    getQuestionnaireAnswers.mockResolvedValue({ technologies: ['React'], mustHaves: ['technologies'] })
    render(<QuestionnairePage role="User" jobType="Junior Developer" onSaved={vi.fn()} />)

    expect(await screen.findByText('Schritt 1 von 3')).toBeInTheDocument()
    expect(screen.getByText('1 von 3 Muss vergeben')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Muss für mich/ })).toHaveAttribute('aria-pressed', 'true')

    // Ohne Antwort gibt es kein Muss
    await userEvent.click(screen.getByRole('button', { name: 'React' }))
    expect(screen.getByText('0 von 3 Muss vergeben')).toBeInTheDocument()
  })

  it('erlaubt höchstens drei Muss, nur für beantwortete Fragen, und speichert sie', async () => {
    saveQuestionnaire.mockResolvedValue({})
    const scale = (key) => ({ key, text: `Frage ${key}`, type: 'scale', options: [], required: false, category: 'Technik' })
    getQuestionnaire.mockResolvedValue({ questions: ['a', 'b', 'c', 'd'].map(scale) })
    await renderPage()
    const must = screen.getAllByRole('button', { name: /Muss für mich/ })

    await userEvent.click(must[0])
    expect(screen.getByRole('alert')).toHaveTextContent('Beantworte die Frage zuerst')

    for (const button of screen.getAllByRole('button', { name: '4 von 5' })) await userEvent.click(button)
    for (const button of must) await userEvent.click(button)
    expect(screen.getByRole('alert')).toHaveTextContent('Höchstens 3 Muss sind möglich')
    expect(must[3]).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(must[0])
    await userEvent.click(must[3])
    await userEvent.click(screen.getByRole('button', { name: 'Antworten speichern' }))
    expect(saveQuestionnaire).toHaveBeenCalledWith('Junior Developer', { a: 4, b: 4, c: 4, d: 4, mustHaves: ['b', 'c', 'd'] })
  })

  it('weist bei Freitexten auf sensible Angaben hin', async () => {
    await renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Persönlich' }))

    expect(screen.getByRole('textbox')).toHaveAccessibleDescription(/keine Angaben zu Gesundheit, Herkunft, Religion/)
  })
})

describe('QuestionnaireOverview (Antworten nach Kategorien)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getQuestionnaire.mockResolvedValue({ questions })
    getQuestionnaireAnswers.mockResolvedValue({ technologies: ['React', 'Vue'], pairProgramming: 4, motivation: 'Lernen.' })
    getMyQuestionnaires.mockResolvedValue([{ jobType: 'Junior Developer', updatedAt: '2026-10-07T10:00:00Z' }])
  })

  async function renderOverview() {
    render(<QuestionnaireOverview role="User" jobType="Junior Developer" onEdit={vi.fn()} onBack={vi.fn()} />)
    await screen.findByText(/3 von 4 Fragen beantwortet/)
  }

  it('gruppiert nach Kategorien und zeigt offene Fragen an', async () => {
    await renderOverview()

    const technik = screen.getByRole('region', { name: 'Technik' })
    expect(within(technik).getByText('React')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Zusammenarbeit' })).toHaveTextContent('1 offen')
    expect(screen.getByText('4 von 5')).toBeInTheDocument()
  })

  it('filtert auf offene Fragen', async () => {
    await renderOverview()

    await userEvent.click(screen.getByRole('button', { name: 'Offen (1)' }))

    expect(screen.getAllByRole('region')).toHaveLength(1)
    expect(screen.getByText('Wie oft wünschst du dir Feedback?')).toBeInTheDocument()
    expect(screen.getByText('Noch offen')).toBeInTheDocument()
  })

  it('erklärt bei persönlichen Fragen die lokale Auswertung und den API-Hinweis', async () => {
    await renderOverview()

    await userEvent.click(screen.getByRole('button', { name: /Persönlich.*15 %/ }))
    const personal = screen.getByRole('region', { name: 'Persönlich' })

    expect(personal).toHaveTextContent('Fließt über gemeinsame Themen mit 15 % ein.')
    expect(personal).toHaveTextContent('ohne externe Dienste')
    expect(personal).toHaveTextContent('bräuchte eine externe API')
  })
})

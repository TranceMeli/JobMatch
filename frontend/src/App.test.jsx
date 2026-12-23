import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { tryRestoreSession, loadProfile, getMyQuestionnaires, getMatches } from './api'

vi.mock('./api')
vi.mock('./pages/SwipeScreen', () => ({ default: () => <h1>Karten</h1> }))

describe('App – Einstieg nach der Anmeldung', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    tryRestoreSession.mockResolvedValue({ id: '1', firstName: 'Nele', lastName: 'Neumann', roles: ['User'] })
    getMyQuestionnaires.mockResolvedValue([])
    getMatches.mockResolvedValue([])
  })

  // Axios liefert für „kein Inhalt“ je nach Antwort null oder einen leeren Text
  it.each([[null], ['']])('führt neue Konten ohne Profil (%j) zuerst zum Profilformular', async (empty) => {
    loadProfile.mockResolvedValue(empty)
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Dein Bewerberprofil' })).toBeInTheDocument()
  })

  it('zeigt unter „Mein Profil“ das Formular statt einer leeren Seite, solange kein Profil existiert', async () => {
    loadProfile.mockResolvedValue(null)
    render(<App />)
    await screen.findByRole('heading', { name: 'Dein Bewerberprofil' })

    await userEvent.click(screen.getByRole('button', { name: /Nele Neumann/ }))
    await userEvent.click(screen.getByRole('menuitem', { name: /Mein Profil/ }))

    expect(screen.getByRole('heading', { name: 'Dein Bewerberprofil' })).toBeInTheDocument()
  })

  it('führt mit Profil, aber ohne Antworten zur Jobkategorie', async () => {
    loadProfile.mockResolvedValue({ name: 'Nele Neumann' })
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Welche Stelle suchst du?' })).toBeInTheDocument()
  })

  it('zeigt mit Profil und Antworten direkt die Karten', async () => {
    loadProfile.mockResolvedValue({ name: 'Nele Neumann' })
    getMyQuestionnaires.mockResolvedValue([{ jobType: 'Junior Developer' }])
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Karten' })).toBeInTheDocument()
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AccountPage from './AccountPage'
import DevMailbox from './DevMailbox'
import { CheckEmail, ForgotPassword, ResetPassword } from './EmailPages'
import JobForm from './JobForm'
import Jobs from './Jobs'
import Matches from './Matches'
import * as api from '../api'

vi.mock('../api')

beforeEach(() => {
  vi.resetAllMocks()
  api.getBlocks.mockResolvedValue([])
  api.getJobTypes.mockResolvedValue([{ name: 'QA Engineer', description: 'Testen' }])
})

describe('E-Mail-Seiten', () => {
  it('schickt den Bestätigungslink erneut und bietet das Test-Postfach nur an, wenn es eines gibt', async () => {
    api.resendConfirmation.mockResolvedValue(null)
    render(<CheckEmail email="nele@beispiel.de" onBack={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Link erneut senden' }))

    expect(api.resendConfirmation).toHaveBeenCalledWith('nele@beispiel.de')
    expect(await screen.findByText('Wir haben dir einen neuen Link geschickt.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Test-Postfach/ })).not.toBeInTheDocument()
  })

  it('antwortet bei vergessenem Passwort neutral', async () => {
    api.forgotPassword.mockResolvedValue(null)
    render(<ForgotPassword initialEmail="nele@beispiel.de" onBack={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Link anfordern' }))

    expect(await screen.findByText(/Falls es ein Konto mit dieser Adresse gibt/)).toBeInTheDocument()
  })

  it('zeigt am Feld, warum das neue Passwort abgelehnt wurde', async () => {
    api.resetPassword.mockRejectedValue(Object.assign(new Error('Dieser Link ist ungültig oder abgelaufen.'), { status: 400 }))
    render(<ResetPassword userId="u1" token="t" onContinue={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('Neues Passwort'), 'Sicher123!')
    await userEvent.click(screen.getByRole('button', { name: 'Passwort speichern' }))

    expect(await screen.findByText(/ungültig oder abgelaufen/)).toBeInTheDocument()
    expect(screen.getByLabelText('Neues Passwort')).toHaveAttribute('aria-invalid', 'true')
  })

  it('zeigt die E-Mails des Test-Postfachs mit ihrem Link', async () => {
    api.getDevMailbox.mockResolvedValue([{ id: 1, to: 'a@b.de', subject: 'Neues Match mit TechBau GmbH', body: 'Text', linkLabel: 'Match ansehen', link: 'http://localhost/#matches', sentAt: '2026-01-01T10:00:00Z' }])
    render(<DevMailbox onBack={vi.fn()} />)

    expect(await screen.findByRole('heading', { name: 'Neues Match mit TechBau GmbH' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Match ansehen' })).toHaveAttribute('href', 'http://localhost/#matches')
  })
})

describe('Daten und Konto', () => {
  const user = { email: 'nele@beispiel.de', role: 'User', notifyOnMatch: true }
  const renderPage = (props) => render(<AccountPage user={user} matchCount={2} onDeleted={vi.fn()} onSettingsSaved={vi.fn()} {...props} />)

  it('speichert die Benachrichtigung und setzt sie bei einem Fehler zurück', async () => {
    api.saveAccountSettings.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('x'))
    renderPage()
    const checkbox = screen.getByRole('checkbox', { name: 'E-Mail bei einem neuen Match' })

    await userEvent.click(checkbox)
    expect(api.saveAccountSettings).toHaveBeenCalledWith({ notifyOnMatch: false })
    expect(checkbox).not.toBeChecked()

    await userEvent.click(checkbox)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(checkbox).not.toBeChecked()
  })

  it('löscht erst nach Bestätigung mit Passwort', async () => {
    api.deleteAccount.mockRejectedValueOnce(new Error('Das Passwort stimmt nicht.')).mockResolvedValueOnce(null)
    const onDeleted = vi.fn()
    renderPage({ onDeleted })
    await userEvent.click(screen.getByRole('button', { name: /Konto löschen/ }))
    const dialog = screen.getByRole('dialog', { name: 'Konto endgültig löschen?' })
    expect(dialog).toHaveTextContent('deine 2 Matches')
    const confirm = within(dialog).getByRole('button', { name: 'Endgültig löschen' })

    await userEvent.click(confirm)
    expect(within(dialog).getByText('Gib dein Passwort ein.')).toBeInTheDocument()
    expect(api.deleteAccount).not.toHaveBeenCalled()

    await userEvent.type(within(dialog).getByLabelText('Passwort zur Bestätigung'), 'falsch')
    await userEvent.click(confirm)
    expect(await within(dialog).findByText('Das Passwort stimmt nicht.')).toBeInTheDocument()
    expect(onDeleted).not.toHaveBeenCalled()

    await userEvent.click(confirm)
    await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce())
  })

  it('hebt Blockierungen auf', async () => {
    api.getBlocks.mockResolvedValue([{ userId: 'u2', name: 'TechBau GmbH' }])
    api.unblockUser.mockResolvedValue(null)
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Blockierung von TechBau GmbH aufheben' }))

    expect(api.unblockUser).toHaveBeenCalledWith('u2')
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Blockiert' })).not.toBeInTheDocument())
  })
})

describe('Stellen', () => {
  const job = {
    id: 7, title: 'QA Engineer', jobType: 'QA Engineer', location: 'Berlin', workModel: 'Remote', salaryMin: 45000, salaryMax: null,
    skills: [], tasks: 'Testen', isActive: true, matchCount: 1, hasQuestionnaire: false,
  }

  it('führt ohne Stellen zum Anlegen der ersten', async () => {
    const onCreate = vi.fn()
    render(<Jobs jobs={[]} onCreate={onCreate} />)

    await userEvent.click(screen.getByRole('button', { name: 'Erste Stelle anlegen' }))
    expect(onCreate).toHaveBeenCalledOnce()
  })

  it('zeigt Status, Eckdaten, Matches und den fehlenden Fragebogen und pausiert', async () => {
    const paused = { ...job, isActive: false }
    api.setJobActive.mockResolvedValue(paused)
    const onChanged = vi.fn()
    render(<Jobs jobs={[job]} onChanged={onChanged} onAnswer={vi.fn()} onEdit={vi.fn()} onCreate={vi.fn()} />)

    expect(screen.getByText('Aktiv')).toBeInTheDocument()
    expect(screen.getByText('Berlin · Remote · ab 45.000 € / Jahr')).toBeInTheDocument()
    expect(screen.getByText(/1 Match$/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fragebogen für QA Engineer beantworten' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'QA Engineer pausieren' }))
    expect(api.setJobActive).toHaveBeenCalledWith(7, false)
    expect(onChanged).toHaveBeenCalledWith(paused)
  })

  it('prüft Pflichtfelder und Gehalt vor dem Veröffentlichen', async () => {
    api.createJob.mockResolvedValue(job)
    const onSaved = vi.fn()
    render(<JobForm onSaved={onSaved} onCancel={vi.fn()} />)
    await screen.findByRole('option', { name: /QA Engineer/ })
    const publish = screen.getByRole('button', { name: 'Veröffentlichen' })

    await userEvent.click(publish)
    expect(screen.getByLabelText('Titel *')).toHaveFocus()
    expect(screen.getByText('Wähle eine Jobkategorie.')).toBeInTheDocument()
    expect(screen.getByText('Wähle ein Arbeitsmodell.')).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Titel *'), 'QA Engineer')
    await userEvent.selectOptions(screen.getByLabelText('Jobkategorie *'), 'QA Engineer')
    await userEvent.type(screen.getByLabelText('Standort *'), 'Berlin')
    await userEvent.click(screen.getByRole('button', { name: 'Remote' }))
    await userEvent.click(screen.getByRole('button', { name: 'Junior' }))
    await userEvent.type(screen.getByLabelText('Aufgaben *'), 'Testen')
    await userEvent.type(screen.getByLabelText('Gehalt von (€ / Jahr)'), '60000')
    await userEvent.type(screen.getByLabelText('Gehalt bis (€ / Jahr)'), '50000')
    await userEvent.click(publish)
    expect(screen.getByText('Das Mindestgehalt darf nicht über dem Höchstgehalt liegen.')).toBeInTheDocument()
    expect(api.createJob).not.toHaveBeenCalled()

    await userEvent.clear(screen.getByLabelText('Gehalt bis (€ / Jahr)'))
    await userEvent.click(publish)
    expect(api.createJob).toHaveBeenCalledWith(expect.objectContaining({ workModel: 'Remote', experienceLevel: 'Junior', salaryMin: 60000, salaryMax: null }))
    expect(onSaved).toHaveBeenCalledWith(job)
  })
})

describe('Matches', () => {
  const match = { userId: 'u2', jobId: 7, jobTitle: 'QA Engineer', name: 'TechBau GmbH', title: 'QA Engineer', location: 'Berlin', matchScore: 80, matchReasons: [], email: 'a@b.de', isNew: true }

  it('hebt neue Matches hervor und markiert sie als gesehen', async () => {
    api.getMatches.mockResolvedValue([match, { ...match, jobId: 8, jobTitle: 'Data Analyst', isNew: false }])
    api.markMatchesSeen.mockResolvedValue(null)
    const onSeen = vi.fn()
    render(<Matches onSeen={onSeen} />)

    expect(within(await screen.findByRole('article', { name: 'QA Engineer, TechBau GmbH' })).getByText('Neu')).toBeInTheDocument()
    expect(within(screen.getByRole('article', { name: 'Data Analyst, TechBau GmbH' })).queryByText('Neu')).not.toBeInTheDocument()
    await waitFor(() => expect(onSeen).toHaveBeenCalledOnce())
  })

  it('blockiert erst nach Rückfrage', async () => {
    api.getMatches.mockResolvedValue([{ ...match, isNew: false }])
    api.blockUser.mockResolvedValue(null)
    const onBlocked = vi.fn()
    render(<Matches onBlocked={onBlocked} />)

    await userEvent.click(await screen.findByRole('button', { name: 'TechBau GmbH blockieren' }))
    expect(api.blockUser).not.toHaveBeenCalled()
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Blockieren' }))

    expect(api.blockUser).toHaveBeenCalledWith('u2')
    await waitFor(() => expect(onBlocked).toHaveBeenCalledOnce())
  })
})

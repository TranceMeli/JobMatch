import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AuthForm from './AuthForm'
import { login, register } from '../api'

vi.mock('../api', () => ({ login: vi.fn(), register: vi.fn() }))

function apiError(status, message = 'Anfrage fehlgeschlagen') {
  const error = new Error(message)
  error.status = status
  return error
}

describe('AuthForm', () => {
  beforeEach(() => vi.clearAllMocks())

  it('verknüpft Labels mit den Eingabefeldern', () => {
    render(<AuthForm onAuthenticated={vi.fn()} />)

    expect(screen.getByLabelText('E-Mail')).toHaveAttribute('type', 'email')
    expect(screen.getByLabelText('Passwort')).toHaveAttribute('type', 'password')
  })

  it('zeigt Fehler direkt an leeren Pflichtfeldern und fokussiert das erste', async () => {
    render(<AuthForm onAuthenticated={vi.fn()} />)

    await userEvent.click(document.querySelector('button[type=submit]'))

    expect(screen.getByText('Gib deine E-Mail-Adresse ein.')).toBeInTheDocument()
    expect(screen.getByText('Gib dein Passwort ein.')).toBeInTheDocument()
    expect(screen.getByLabelText('E-Mail')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('E-Mail')).toHaveFocus()
    expect(login).not.toHaveBeenCalled()
  })

  it('erklärt einen falschen Login verständlich statt "Anfrage fehlgeschlagen"', async () => {
    login.mockRejectedValue(apiError(401))
    render(<AuthForm onAuthenticated={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('E-Mail'), 'user@jobmatch.com')
    await userEvent.type(screen.getByLabelText('Passwort'), 'falsch12345')
    await userEvent.click(document.querySelector('button[type=submit]'))

    expect(await screen.findByText(/E-Mail oder Passwort stimmt nicht/)).toBeInTheDocument()
    expect(screen.queryByText('Anfrage fehlgeschlagen')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Passwort')).toHaveFocus()
  })

  it('meldet einen nicht erreichbaren Server', async () => {
    login.mockRejectedValue(apiError(null))
    render(<AuthForm onAuthenticated={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('E-Mail'), 'user@jobmatch.com')
    await userEvent.type(screen.getByLabelText('Passwort'), 'User123!')
    await userEvent.click(document.querySelector('button[type=submit]'))

    expect(await screen.findByText(/Server ist nicht erreichbar/)).toBeInTheDocument()
  })

  it('nennt nach zu vielen Versuchen die Wartezeit', async () => {
    login.mockRejectedValue(Object.assign(new Error('Zu viele Versuche. Warte 42 Sekunden und versuche es dann erneut.'), { status: 429 }))
    render(<AuthForm onAuthenticated={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('E-Mail'), 'user@jobmatch.com')
    await userEvent.type(screen.getByLabelText('Passwort'), 'falsch12345{Enter}')

    expect(await screen.findByText(/Warte 42 Sekunden/)).toBeInTheDocument()
    expect(screen.getByLabelText('Passwort')).toHaveAttribute('aria-invalid', 'true')
  })

  it('übergibt die Sitzung nach erfolgreichem Login', async () => {
    const session = { userId: '1', roles: ['User'] }
    login.mockResolvedValue(session)
    const onAuthenticated = vi.fn()
    render(<AuthForm onAuthenticated={onAuthenticated} />)

    await userEvent.type(screen.getByLabelText('E-Mail'), 'user@jobmatch.com')
    await userEvent.type(screen.getByLabelText('Passwort'), 'User123!{Enter}')

    expect(login).toHaveBeenCalledWith({ email: 'user@jobmatch.com', password: 'User123!' })
    expect(onAuthenticated).toHaveBeenCalledWith(session)
  })

  it('prüft bei der Registrierung Namen und Passwortlänge vor dem Absenden', async () => {
    render(<AuthForm onAuthenticated={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))
    await userEvent.type(screen.getByLabelText('E-Mail'), 'neu@beispiel.de')
    await userEvent.type(screen.getByLabelText('Passwort'), 'kurz')
    await userEvent.click(screen.getByRole('button', { name: 'Konto erstellen' }))

    expect(screen.getByText('Gib deinen Vornamen ein.')).toBeInTheDocument()
    expect(screen.getByText('Das Passwort muss mindestens 8 Zeichen lang sein.')).toBeInTheDocument()
    expect(register).not.toHaveBeenCalled()
  })
})

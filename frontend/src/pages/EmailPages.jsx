import { useEffect, useRef, useState } from 'react'
import { confirmEmail, forgotPassword, resendConfirmation, resetPassword } from '../api'
import Icon from '../components/Icon'
import { Field } from '../components/Form'
import { buttons, form } from '../components/formStyles'
import { PASSWORD_RULES } from './AuthForm'

function Page({ icon, title, children }) {
  const headingRef = useRef(null)
  // Neue Seite ansagen: Der auslösende Knopf ist verschwunden
  useEffect(() => headingRef.current?.focus(), [title])

  return (
    <main style={form.screen}>
      <div style={form.card}>
        <span style={{ color: 'var(--color-accent)' }}><Icon name={icon} size={40} /></span>
        <h1 ref={headingRef} tabIndex={-1} style={form.title}>{title}</h1>
        {children}
      </div>
    </main>
  )
}

function MailboxButton({ onOpenMailbox }) {
  if (!onOpenMailbox) return null
  return (
    <button type="button" style={buttons.primary} onClick={onOpenMailbox}>
      <Icon name="inbox" size={20} />
      Test-Postfach öffnen
    </button>
  )
}

export function CheckEmail({ email, onOpenMailbox, onBack }) {
  const [status, setStatus] = useState(null)
  const [error, setError] = useState(null)

  async function resend() {
    setStatus(null)
    setError(null)
    try {
      await resendConfirmation(email)
      setStatus('Wir haben dir einen neuen Link geschickt.')
    } catch (err) {
      setError(err.status === 429 ? err.message : 'Der Link konnte nicht verschickt werden. Versuche es gleich noch einmal.')
    }
  }

  return (
    <Page icon="mail" title="Bestätige deine E-Mail">
      <p style={form.text}>Wir haben einen Link an <strong>{email}</strong> geschickt. Er gilt 24 Stunden.</p>
      <div style={form.actions}>
        <MailboxButton onOpenMailbox={onOpenMailbox} />
        <button type="button" style={buttons.secondary} onClick={resend}>Link erneut senden</button>
      </div>
      <div role="status" style={form.text}>{status}</div>
      {error && <div role="alert" style={form.alert}>{error}</div>}
      <button type="button" style={{ ...buttons.link, alignSelf: 'flex-start' }} onClick={onBack}>Andere E-Mail-Adresse verwenden</button>
    </Page>
  )
}

export function ConfirmEmail({ userId, token, onContinue }) {
  const [state, setState] = useState('loading') // 'loading' | 'done' | 'error'
  const [error, setError] = useState(null)
  const started = useRef(false)

  useEffect(() => {
    // React ruft Effekte in der Entwicklung doppelt auf, der Link soll nur einmal eingelöst werden
    if (started.current) return
    started.current = true
    confirmEmail(userId, token)
      .then(() => setState('done'))
      .catch((err) => { setError(err.message); setState('error') })
  }, [userId, token])

  if (state === 'loading') {
    return <Page icon="mail" title="E-Mail-Adresse wird bestätigt …" />
  }
  return state === 'done' ? (
    <Page icon="check_circle" title="E-Mail-Adresse bestätigt">
      <p style={form.text}>Dein Konto ist bereit. Du kannst dich jetzt anmelden.</p>
      <button type="button" style={buttons.primary} onClick={onContinue}>Zur Anmeldung</button>
    </Page>
  ) : (
    <Page icon="error" title="Bestätigung nicht möglich">
      <p style={form.text}>{error} Melde dich dafür mit deinen Zugangsdaten an.</p>
      <button type="button" style={buttons.primary} onClick={onContinue}>Zur Anmeldung</button>
    </Page>
  )
}

export function ForgotPassword({ initialEmail = '', onOpenMailbox, onBack }) {
  const [email, setEmail] = useState(initialEmail)
  const [error, setError] = useState(null)
  const [sent, setSent] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!email.trim()) {
      setError('Gib deine E-Mail-Adresse ein.')
      document.getElementById('forgot-email')?.focus()
      return
    }
    setError(null)
    try {
      await forgotPassword(email.trim())
      setSent(true)
    } catch (err) {
      setError(err.status === 429 ? err.message : 'Das hat nicht geklappt. Versuche es gleich noch einmal.')
    }
  }

  return (
    <Page icon="lock_reset" title={sent ? 'Schau in dein Postfach' : 'Passwort zurücksetzen'}>
      {sent ? (
        <>
          <p style={form.text}>Falls es ein Konto mit dieser Adresse gibt, ist der Link unterwegs. Er gilt 24 Stunden.</p>
          <MailboxButton onOpenMailbox={onOpenMailbox} />
        </>
      ) : (
        <form noValidate onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p style={form.text}>Wir schicken dir einen Link, mit dem du ein neues Passwort festlegst.</p>
          <Field id="forgot-email" label="E-Mail" type="email" autoComplete="email" value={email} error={error}
            onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" style={buttons.primary}>Link anfordern</button>
        </form>
      )}
      <button type="button" style={{ ...buttons.link, alignSelf: 'flex-start' }} onClick={onBack}>Zurück zur Anmeldung</button>
    </Page>
  )
}

export function ResetPassword({ userId, token, onContinue }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (password.length < 8) {
      setError('Das Passwort muss mindestens 8 Zeichen lang sein.')
      document.getElementById('reset-password')?.focus()
      return
    }
    setError(null)
    try {
      await resetPassword(userId, token, password)
      setDone(true)
    } catch (err) {
      setError(err.status ? err.message : 'Der Server ist nicht erreichbar. Versuche es gleich noch einmal.')
    }
  }

  if (done) {
    return (
      <Page icon="check_circle" title="Neues Passwort gespeichert">
        <p style={form.text}>Du wurdest auf allen Geräten abgemeldet. Melde dich mit dem neuen Passwort an.</p>
        <button type="button" style={buttons.primary} onClick={onContinue}>Zur Anmeldung</button>
      </Page>
    )
  }
  return (
    <Page icon="lock_reset" title="Neues Passwort festlegen">
      <form noValidate onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <Field id="reset-password" label="Neues Passwort" type="password" autoComplete="new-password" value={password}
          error={error} hint={PASSWORD_RULES} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" style={buttons.primary}>Passwort speichern</button>
      </form>
      <button type="button" style={{ ...buttons.link, alignSelf: 'flex-start' }} onClick={onContinue}>Zur Anmeldung</button>
    </Page>
  )
}

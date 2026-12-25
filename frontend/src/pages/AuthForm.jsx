import { useState } from 'react'
import LogoMark from '../components/LogoMark'
import { register, login } from '../api'
import { useBreakpoint, widthFor } from '../hooks/useBreakpoint'
import Icon from '../components/Icon'
import { Field } from '../components/Form'
import { buttons } from '../components/formStyles'

const styles = {
  screen:    { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 24px', gap: '20px' },
  title:     { fontSize: 'var(--text-2xl)', fontWeight: '600', color: 'var(--color-text-primary)', textAlign: 'center' },
  tabs:      { display: 'flex', gap: '4px', background: 'var(--color-surface-subtle)', padding: '4px', borderRadius: 'var(--radius)' },
  tab: {
    padding: '8px 20px', borderRadius: 'var(--radius)', border: 'none',
    fontSize: 'var(--text-base)', cursor: 'pointer', background: 'transparent', color: 'var(--color-text-secondary)',
  },
  tabActive: { background: 'var(--color-surface)', color: 'var(--color-accent-hover)', fontWeight: '600', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
  form:      { width: '100%', display: 'flex', flexDirection: 'column', gap: '14px' },
  splitRow:  { display: 'flex', gap: '10px' },
  sides:     { border: 'none', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' },
  legend:    { fontSize: 'var(--text-lg)', fontWeight: '600', color: 'var(--color-text-primary)', marginBottom: '10px' },
  side: {
    position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '16px 10px', textAlign: 'center',
    borderRadius: '12px', border: '2px solid var(--color-border-strong)', background: 'var(--color-surface)',
    color: 'var(--color-text-primary)', fontSize: 'var(--text-base)', fontWeight: '600', cursor: 'pointer',
  },
  sideActive: { border: '2px solid var(--color-nav-bg)', background: 'var(--color-chip-bg)' },
  sideCheck: { position: 'absolute', top: '8px', right: '8px', color: 'var(--color-nav-bg)' },
  submitBtn: {
    width: '100%', padding: '12px', borderRadius: 'var(--radius)', border: 'none',
    background: 'var(--color-accent)', color: '#fff',
    fontSize: 'var(--text-base)', fontWeight: '600', cursor: 'pointer', transition: 'background-color var(--duration-fast)',
  },
}

export const PASSWORD_RULES = 'Das Passwort braucht mindestens 8 Zeichen, Groß- und Kleinbuchstaben, eine Zahl und ein Sonderzeichen.'

// Übersetzt API-Fehler in eine verständliche Meldung mit Lösungsvorschlag
function describeError(err, mode) {
  if (err.status === null) return 'Der Server ist nicht erreichbar. Prüfe deine Verbindung oder ob das Backend läuft.'
  if (err.status === 429) return err.message // nennt die Wartezeit in Sekunden
  if (mode === 'login' && err.status === 401) return 'E-Mail oder Passwort stimmt nicht. Prüfe deine Eingabe oder registriere dich.'
  if (mode === 'register' && /already registered/i.test(err.message)) return 'Für diese E-Mail gibt es schon ein Konto. Melde dich stattdessen an.'
  if (mode === 'register' && err.status === 400) {
    // Eigene Hinweise der API übernehmen; ohne Text liegt es an den Passwortregeln
    return err.message === 'Anfrage fehlgeschlagen' ? PASSWORD_RULES : err.message
  }
  return 'Das hat nicht geklappt. Versuche es gleich noch einmal.'
}

const SIDES = [
  { value: 'applicant', label: 'Ich suche einen Job', icon: 'person' },
  { value: 'company', label: 'Wir stellen ein', icon: 'apartment' },
]

export default function AuthForm({ onAuthenticated, onUnconfirmed, onForgotPassword }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [accountType, setAccountType] = useState('applicant')
  const [companyName, setCompanyName] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  const bp = useBreakpoint()
  const formWidth = widthFor(bp, { mobile: 340, tablet: 400, desktop: 420 })

  function validate() {
    const next = {}
    if (mode === 'register' && accountType === 'company' && !companyName.trim()) next.companyName = 'Gib den Namen des Unternehmens ein.'
    if (mode === 'register' && !firstName.trim()) next.firstName = 'Gib deinen Vornamen ein.'
    if (mode === 'register' && !lastName.trim()) next.lastName = 'Gib deinen Nachnamen ein.'
    if (!email.trim()) next.email = 'Gib deine E-Mail-Adresse ein.'
    if (!password) next.password = 'Gib dein Passwort ein.'
    else if (mode === 'register' && password.length < 8) next.password = 'Das Passwort muss mindestens 8 Zeichen lang sein.'
    return next
  }

  async function handleSubmit(e) {
    e.preventDefault()

    const next = validate()
    setErrors(next)
    if (Object.keys(next).length > 0) {
      document.getElementById(`auth-${Object.keys(next)[0]}`)?.focus()
      return
    }

    setLoading(true)
    try {
      if (mode === 'register') {
        await register({
          firstName, lastName, email, password, accountType,
          companyName: accountType === 'company' ? companyName : undefined,
        })
        onUnconfirmed(email)
        return
      }
      const session = await login({ email, password })
      onAuthenticated(session)
    } catch (err) {
      if (err.code === 'email_unconfirmed') {
        onUnconfirmed(email)
        return
      }
      // Login-Fehler gehören zum Passwort-Feld, Registrierungsfehler je nach Ursache
      const message = describeError(err, mode)
      const field = /E-Mail/.test(message) && mode === 'register' ? 'email' : 'password'
      setErrors({ [field]: message })
      document.getElementById(`auth-${field}`)?.focus()
    } finally {
      setLoading(false)
    }
  }

  function switchMode(next) {
    setMode(next)
    setErrors({})
  }

  function field(name, label, props) {
    return <Field id={`auth-${name}`} label={label} error={errors[name]} {...props} />
  }

  return (
    <div style={styles.screen}>
      <div style={{ color: 'var(--color-success)', lineHeight: 0 }}><LogoMark size={64} /></div>
      <h1 style={styles.title}>Job<span style={{ color: 'var(--color-success)' }}>Match</span></h1>

      <div style={styles.tabs}>
        <button type="button" aria-pressed={mode === 'login'} style={{ ...styles.tab, ...(mode === 'login' ? styles.tabActive : {}) }} onClick={() => switchMode('login')}>
          Anmelden
        </button>
        <button type="button" aria-pressed={mode === 'register'} style={{ ...styles.tab, ...(mode === 'register' ? styles.tabActive : {}) }} onClick={() => switchMode('register')}>
          Registrieren
        </button>
      </div>

      <form noValidate onSubmit={handleSubmit} style={{ ...styles.form, maxWidth: `${formWidth}px` }}>
        {mode === 'register' && (
          <fieldset style={styles.sides}>
            <legend style={styles.legend}>Was möchtest du tun?</legend>
            {SIDES.map(({ value, label, icon }) => (
              <label key={value} className="side-choice" style={{ ...styles.side, ...(accountType === value ? styles.sideActive : {}) }}>
                <input type="radio" name="accountType" className="sr-only" value={value}
                  checked={accountType === value} onChange={() => setAccountType(value)} />
                <Icon name={icon} size={28} />
                {label}
                {accountType === value && <span style={styles.sideCheck}><Icon name="check_circle" size={20} /></span>}
              </label>
            ))}
          </fieldset>
        )}

        {mode === 'register' && accountType === 'company' && field('companyName', 'Unternehmen', {
          type: 'text', autoComplete: 'organization', value: companyName,
          onChange: (e) => setCompanyName(e.target.value), placeholder: 'z.B. Nordlicht GmbH',
        })}

        {mode === 'register' && (
          <div style={styles.splitRow}>
            {field('firstName', 'Vorname', {
              type: 'text', autoComplete: 'given-name', value: firstName,
              onChange: (e) => setFirstName(e.target.value), placeholder: 'Anna',
            })}
            {field('lastName', 'Nachname', {
              type: 'text', autoComplete: 'family-name', value: lastName,
              onChange: (e) => setLastName(e.target.value), placeholder: 'Schmidt',
            })}
          </div>
        )}

        {field('email', 'E-Mail', {
          type: 'email', autoComplete: 'email', value: email,
          onChange: (e) => setEmail(e.target.value), placeholder: 'du@beispiel.de',
        })}

        {field('password', 'Passwort', {
          type: 'password', autoComplete: mode === 'register' ? 'new-password' : 'current-password', value: password,
          onChange: (e) => setPassword(e.target.value), hint: mode === 'register' ? 'Mindestens 8 Zeichen, mit Groß- und Kleinbuchstaben, Zahl und Sonderzeichen.' : undefined,
        })}

        <button type="submit" style={styles.submitBtn} disabled={loading} aria-busy={loading}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-accent-hover)')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-accent)')}>
          {loading
            ? (mode === 'register' ? 'Konto wird erstellt …' : 'Anmeldung läuft …')
            : (mode === 'login' ? 'Anmelden' : accountType === 'company' ? 'Unternehmenskonto erstellen' : 'Konto erstellen')}
        </button>

        {mode === 'login' && (
          <button type="button" style={{ ...buttons.link, alignSelf: 'center' }} onClick={() => onForgotPassword(email)}>
            Passwort vergessen?
          </button>
        )}
      </form>
    </div>
  )
}

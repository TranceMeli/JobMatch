import { useEffect, useState } from 'react'
import { getDevMailbox } from '../api'
import Icon from '../components/Icon'
import { buttons, form } from '../components/formStyles'

const styles = {
  notice: {
    display: 'flex', gap: '8px', alignItems: 'flex-start', padding: '12px', borderRadius: 'var(--radius)',
    background: 'var(--color-section-head)', color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', lineHeight: '1.5',
  },
  list: { listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' },
  mail: { padding: '16px', borderRadius: '12px', border: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: '8px' },
  meta: { fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', overflowWrap: 'anywhere' },
}

/** Nur lokal: zeigt die E-Mails, die JobMatch verschicken würde. */
export default function DevMailbox({ onBack }) {
  const [mails, setMails] = useState(null)
  const [error, setError] = useState(null)

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    getDevMailbox()
      .then((result) => { if (active) { setMails(result); setError(null) } })
      .catch(() => active && setError('Das Test-Postfach ist nicht erreichbar. Es läuft nur in der Entwicklungsumgebung.'))
    return () => { active = false }
  }, [reloadKey])

  return (
    <main style={form.screen}>
      <div style={{ ...form.card, maxWidth: '640px' }}>
        <h1 style={form.title}>Test-Postfach</h1>
        <div style={styles.notice}>
          <Icon name="info" size={18} />
          <span>Nur für die lokale Entwicklung: Es wird nichts wirklich verschickt. Nach einem Neustart des Backends ist das Postfach leer.</span>
        </div>

        {error && <div role="alert" style={form.alert}>{error}</div>}
        {!error && !mails && <p style={form.text}>E-Mails werden geladen …</p>}
        {mails?.length === 0 && <p style={form.text}>Noch keine E-Mails.</p>}

        {mails?.length > 0 && (
          <ul style={styles.list}>
            {mails.map((mail) => (
              <li key={mail.id} style={styles.mail}>
                <h2 style={{ fontSize: 'var(--text-base)', fontWeight: '600' }}>{mail.subject}</h2>
                <div style={styles.meta}>
                  An {mail.to} · {new Date(mail.sentAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr
                </div>
                <p style={form.text}>{mail.body}</p>
                <a href={mail.link} style={{ ...buttons.secondary, alignSelf: 'flex-start', textDecoration: 'none' }}>{mail.linkLabel}</a>
              </li>
            ))}
          </ul>
        )}

        <div style={form.actions}>
          <button type="button" style={buttons.secondary} onClick={onBack}>
            <Icon name="arrow_back" size={18} />
            Zurück
          </button>
          <button type="button" style={buttons.link} onClick={() => setReloadKey((k) => k + 1)}>Aktualisieren</button>
        </div>
      </div>
    </main>
  )
}

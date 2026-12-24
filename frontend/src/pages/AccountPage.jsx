import { useEffect, useState } from 'react'
import { deleteAccount, exportAccount, getBlocks, saveAccountSettings, unblockUser } from '../api'
import Dialog from '../components/Dialog'
import Icon from '../components/Icon'
import { Field } from '../components/Form'
import { buttons, form } from '../components/formStyles'

const styles = {
  section: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '10px', paddingTop: '16px', borderTop: '1px solid var(--color-border)' },
  h2: { fontSize: 'var(--text-lg)', fontWeight: '600', color: 'var(--color-text-primary)' },
  check: { display: 'flex', alignItems: 'center', gap: '10px', minHeight: '44px', fontSize: 'var(--text-base)', cursor: 'pointer' },
  blocked: { width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' },
}

function DeleteDialog({ matchCount, isCompany, onClose, onDeleted }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!password) {
      setError('Gib dein Passwort ein.')
      document.getElementById('delete-password')?.focus()
      return
    }
    setBusy(true)
    try {
      await deleteAccount(password)
      onDeleted()
    } catch (err) {
      setError(err.message)
      setBusy(false)
      document.getElementById('delete-password')?.focus()
    }
  }

  const matches = matchCount === 1 ? 'dein Match' : `deine ${matchCount} Matches`
  return (
    <Dialog title="Konto endgültig löschen?" onClose={onClose}>
      <p style={form.text}>
        Gelöscht werden dein Profil, {isCompany && 'eure Stellen, '}deine Antworten und Bewertungen
        {matchCount > 0 && <> und <strong>{matches}</strong></>}. Das lässt sich nicht rückgängig machen.
      </p>
      <form noValidate onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Field id="delete-password" label="Passwort zur Bestätigung" type="password" autoComplete="current-password"
          value={password} error={error} onChange={(e) => setPassword(e.target.value)} />
        <div style={{ ...form.actions, justifyContent: 'flex-end' }}>
          <button type="button" style={buttons.secondary} onClick={onClose}>Abbrechen</button>
          <button type="submit" style={buttons.danger} disabled={busy} aria-busy={busy}>Endgültig löschen</button>
        </div>
      </form>
    </Dialog>
  )
}

export default function AccountPage({ user, matchCount, onDeleted, onSettingsSaved, onUnblocked, onOpenMailbox }) {
  const [notify, setNotify] = useState(user.notifyOnMatch ?? true)
  const [blocks, setBlocks] = useState([])
  const [status, setStatus] = useState(null)
  const [error, setError] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    getBlocks().then((result) => active && setBlocks(result || [])).catch(() => {})
    return () => { active = false }
  }, [])

  async function run(action, success, failure) {
    setStatus(null)
    setError(null)
    try {
      await action()
      setStatus(success)
      return true
    } catch {
      setError(failure)
      return false
    }
  }

  async function changeNotify(value) {
    setNotify(value)
    const saved = await run(
      () => saveAccountSettings({ notifyOnMatch: value }),
      value ? 'Du bekommst eine E-Mail bei neuen Matches.' : 'Du bekommst keine E-Mails mehr zu Matches.',
      'Die Einstellung konnte nicht gespeichert werden. Versuche es erneut.',
    )
    if (saved) onSettingsSaved({ notifyOnMatch: value })
    else setNotify(!value)
  }

  function download() {
    return run(async () => {
      const data = await exportAccount()
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'jobmatch-daten.json'
      link.click()
      URL.revokeObjectURL(url)
    }, 'Deine Daten wurden heruntergeladen.', 'Deine Daten konnten nicht geladen werden. Versuche es erneut.')
  }

  async function unblock({ userId, name }) {
    const done = await run(() => unblockUser(userId), `${name} ist nicht mehr blockiert.`, 'Die Blockierung konnte nicht aufgehoben werden.')
    if (done) {
      setBlocks((previous) => previous.filter((b) => b.userId !== userId))
      onUnblocked?.()
    }
  }

  return (
    <main style={form.screen}>
      <div style={{ ...form.card, maxWidth: '640px' }}>
        <h1 style={form.title}>Daten und Konto</h1>
        <p style={form.text}>Angemeldet als {user.email}</p>
        <div role="status" style={{ ...form.text, fontWeight: '600' }}>{status}</div>
        {error && <div role="alert" style={form.alert}>{error}</div>}

        <section style={styles.section}>
          <h2 style={styles.h2}>Benachrichtigungen</h2>
          <label style={styles.check}>
            <input type="checkbox" className="checkbox" checked={notify} onChange={(e) => changeNotify(e.target.checked)} />
            E-Mail bei einem neuen Match
          </label>
          {onOpenMailbox && (
            <button type="button" style={buttons.link} onClick={onOpenMailbox}>Test-Postfach öffnen</button>
          )}
        </section>

        <section style={styles.section}>
          <h2 style={styles.h2}>Deine Daten</h2>
          <p style={form.text}>Lade alles herunter, was JobMatch über dich gespeichert hat: Konto, Profil, Antworten, Bewertungen und Matches (JSON-Datei).</p>
          <button type="button" style={buttons.secondary} onClick={download}>
            <Icon name="download" size={20} />
            Daten herunterladen
          </button>
        </section>

        {blocks.length > 0 && (
          <section style={styles.section}>
            <h2 style={styles.h2}>Blockiert</h2>
            {blocks.map((b) => (
              <div key={b.userId} style={styles.blocked}>
                <span>{b.name}</span>
                <button type="button" style={buttons.link} aria-label={`Blockierung von ${b.name} aufheben`} onClick={() => unblock(b)}>Aufheben</button>
              </div>
            ))}
          </section>
        )}

        <section style={styles.section}>
          <h2 style={styles.h2}>Konto löschen</h2>
          <p style={form.text}>Alle deine Daten werden sofort gelöscht.</p>
          <button type="button" style={buttons.dangerOutline} onClick={() => setDeleting(true)}>
            <Icon name="delete" size={20} />
            Konto löschen
          </button>
        </section>
      </div>

      {deleting && (
        <DeleteDialog matchCount={matchCount} isCompany={user.role === 'Company'} onClose={() => setDeleting(false)} onDeleted={onDeleted} />
      )}
    </main>
  )
}

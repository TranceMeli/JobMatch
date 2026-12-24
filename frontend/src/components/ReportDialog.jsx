import { useState } from 'react'
import { blockUser, reportUser } from '../api'
import Dialog from './Dialog'
import { Field, FieldError } from './Form'
import { buttons, form } from './formStyles'

// Dieselben Gründe prüft die API (SafetyController.Reasons)
const REASONS = ['Falsche oder irreführende Angaben', 'Beleidigend oder diskriminierend', 'Spam oder Betrug', 'Etwas anderes']

const styles = {
  reasons: { border: 'none', display: 'flex', flexDirection: 'column' },
  option: { display: 'flex', alignItems: 'center', gap: '10px', minHeight: '44px', fontSize: 'var(--text-base)', cursor: 'pointer' },
  actions: { ...form.actions, justifyContent: 'flex-end' },
}

/** target: { userId, name, jobId }; onDone(blocked) läuft nach dem Schließen der Bestätigung */
export function ReportDialog({ target, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [description, setDescription] = useState('')
  const [block, setBlock] = useState(false)
  const [error, setError] = useState(null)
  const [sent, setSent] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!reason) {
      setError('Wähle aus, was das Problem ist.')
      document.querySelector('input[name="report-reason"]')?.focus()
      return
    }
    setError(null)
    try {
      await reportUser({ targetUserId: target.userId, jobId: target.jobId, reason, description, block })
      setSent(true)
    } catch (err) {
      setError(err.message)
    }
  }

  if (sent) {
    const finish = () => { onClose(); onDone?.(block) }
    return (
      <Dialog key="sent" title="Danke für deine Meldung" onClose={finish}>
        <p style={form.text}>
          Deine Meldung zu {target.name} ist gespeichert.
          {block && ' Ihr seht euch nicht mehr. Unter „Daten und Konto“ kannst du das wieder aufheben.'}
        </p>
        <div style={styles.actions}>
          <button type="button" style={buttons.primary} onClick={finish}>Schließen</button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog key="form" title={`${target.name} melden`} onClose={onClose}>
      <form noValidate onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <fieldset style={styles.reasons} aria-describedby={error ? 'report-error' : undefined}>
          <legend style={form.label}>Was ist das Problem?</legend>
          {REASONS.map((option) => (
            <label key={option} style={styles.option}>
              <input type="radio" className="checkbox" name="report-reason" checked={reason === option} onChange={() => setReason(option)} />
              {option}
            </label>
          ))}
          <FieldError id="report-error" message={error} />
        </fieldset>

        <Field id="report-description" label="Beschreibung (freiwillig)" as="textarea" rows={3} maxLength={1000}
          style={{ resize: 'vertical' }} value={description} onChange={(e) => setDescription(e.target.value)} />

        <label style={styles.option}>
          <input type="checkbox" className="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} />
          <span>Auch blockieren: Ihr seht euch nicht mehr, ein Match wird aufgelöst.</span>
        </label>

        <div style={styles.actions}>
          <button type="button" style={buttons.secondary} onClick={onClose}>Abbrechen</button>
          <button type="submit" style={buttons.danger}>Melden</button>
        </div>
      </form>
    </Dialog>
  )
}

export function BlockDialog({ target, onClose, onDone }) {
  const [error, setError] = useState(null)

  async function block() {
    setError(null)
    try {
      await blockUser(target.userId)
      onClose()
      onDone?.()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Dialog title={`${target.name} blockieren?`} onClose={onClose}>
      <p style={form.text}>
        Ihr seht euch nicht mehr und euer Match wird aufgelöst. Die Blockierung kannst du unter „Daten und Konto“ aufheben, das Match kommt dadurch nicht zurück.
      </p>
      {error && <div role="alert" style={form.alert}>{error}</div>}
      <div style={styles.actions}>
        <button type="button" style={buttons.secondary} onClick={onClose}>Abbrechen</button>
        <button type="button" style={buttons.danger} onClick={block}>Blockieren</button>
      </div>
    </Dialog>
  )
}

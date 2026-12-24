import { useState } from 'react'
import { setJobActive } from '../api'
import Icon from '../components/Icon'
import { buttons, form } from '../components/formStyles'
import { jobFacts } from '../utils/format'

const styles = {
  screen: { flex: 1, padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: '14px' },
  head: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' },
  list: { listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' },
  job: {
    padding: '16px', borderRadius: '12px', border: '1px solid var(--color-border)', borderLeft: '6px solid var(--color-nav-bg)',
    background: 'var(--color-surface)', display: 'flex', flexDirection: 'column', gap: '8px',
  },
  paused: { borderLeft: '6px solid var(--color-border-strong)' },
  name: { fontSize: 'var(--text-lg)', fontWeight: '600', color: 'var(--color-text-primary)' },
  badge: { padding: '4px 10px', borderRadius: '20px', fontSize: 'var(--text-xs)', fontWeight: '700', color: 'var(--color-highlight-text)', background: 'var(--color-highlight)' },
  badgePaused: { background: 'var(--color-bg)', border: '1px solid var(--color-border-strong)' },
  missing: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px 12px', padding: '4px 12px',
    borderRadius: 'var(--radius)', background: 'var(--color-section-head)', color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)',
  },
  empty: { ...form.card, maxWidth: 'none', alignItems: 'center', textAlign: 'center', padding: '40px 24px' },
}

export default function Jobs({ jobs, onCreate, onEdit, onChanged, onAnswer }) {
  const [error, setError] = useState(null)

  async function toggle(job) {
    setError(null)
    try {
      onChanged(await setJobActive(job.id, !job.isActive))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <main style={styles.screen}>
      <div style={styles.head}>
        <h1 style={form.title}>Eure Stellen</h1>
        {jobs.length > 0 && (
          <button type="button" style={buttons.primary} onClick={onCreate}>
            <Icon name="add" size={20} />
            Neue Stelle
          </button>
        )}
      </div>

      {error && <div role="alert" style={form.alert}>{error}</div>}

      {jobs.length === 0 && (
        <div style={styles.empty}>
          <span style={{ color: 'var(--color-accent)' }}><Icon name="work" size={44} /></span>
          <h2 style={styles.name}>Noch keine Stelle</h2>
          <p style={form.text}>Legt eure erste Stelle an. Danach beantwortet ihr einmal den Fragebogen der Jobkategorie und seht passende Bewerber.</p>
          <button type="button" style={buttons.primary} onClick={onCreate}>Erste Stelle anlegen</button>
        </div>
      )}

      {jobs.length > 0 && (
        <ul style={styles.list}>
          {jobs.map((job) => (
            <li key={job.id} style={{ ...styles.job, ...(job.isActive ? {} : styles.paused) }}>
              <div style={{ ...styles.head, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                <h2 style={styles.name}>{job.title}</h2>
                <span style={{ ...styles.badge, ...(job.isActive ? {} : styles.badgePaused) }}>{job.isActive ? 'Aktiv' : 'Pausiert'}</span>
              </div>
              <div style={form.text}>{jobFacts(job)}</div>
              <div style={form.hint}>{job.jobType} · {job.matchCount} {job.matchCount === 1 ? 'Match' : 'Matches'}</div>
              {!job.hasQuestionnaire && (
                <div style={styles.missing}>
                  Bewerber sehen diese Stelle erst, wenn der Fragebogen beantwortet ist.
                  <button type="button" style={buttons.link} aria-label={`Fragebogen für ${job.title} beantworten`} onClick={() => onAnswer(job)}>
                    Fragebogen beantworten
                  </button>
                </div>
              )}
              <div style={form.actions}>
                <button type="button" style={buttons.secondary} aria-label={`${job.title} bearbeiten`} onClick={() => onEdit(job)}>Bearbeiten</button>
                <button type="button" style={buttons.secondary} aria-label={`${job.title} ${job.isActive ? 'pausieren' : 'aktivieren'}`} onClick={() => toggle(job)}>
                  {job.isActive ? 'Pausieren' : 'Aktivieren'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

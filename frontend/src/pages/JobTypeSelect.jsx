import { useEffect, useState } from 'react'
import { getJobTypes } from '../api'
import Icon from '../components/Icon'
import { form } from '../components/formStyles'

const styles = {
  screen: {
    flex: 1,
    padding: '32px 20px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '16px',
  },
  card: {
    width: '100%',
    maxWidth: '520px',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-card)',
    padding: '28px',
    boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
  },
  title: {
    fontSize: 'var(--text-xl)',
    fontWeight: '600',
    color: 'var(--color-text-primary)',
    marginBottom: '8px',
  },
  subtitle: {
    fontSize: 'var(--text-base)',
    color: 'var(--color-text-secondary)',
    lineHeight: '1.6',
    marginBottom: '22px',
  },
  option: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    marginBottom: '10px',
    padding: '15px',
    borderRadius: '12px',
    border: '2px solid var(--color-border-strong)',
    background: 'var(--color-surface)',
    color: 'var(--color-text-primary)',
    textAlign: 'left',
    fontSize: 'var(--text-base)',
    fontWeight: '600',
  },
  active: {
    border: '2px solid var(--color-nav-bg)',
    background: 'var(--color-chip-bg)',
  },
  description: { fontSize: 'var(--text-sm)', fontWeight: '400', color: 'var(--color-text-secondary)' },
  answered: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' },
  button: {
    width: '100%',
    marginTop: '20px',
    padding: '12px',
    borderRadius: 'var(--radius)',
    border: 'none',
    background: 'var(--color-accent)',
    color: '#fff',
    fontSize: 'var(--text-base)',
    fontWeight: '600',
  },
}

export default function JobTypeSelect({ role, answered = [], current, onContinue }) {
  const [jobTypes, setJobTypes] = useState([])
  const [selected, setSelected] = useState(current ?? null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    getJobTypes()
      .then((result) => {
        if (!active) return
        setJobTypes(result)
        setSelected((previous) => previous ?? result[0]?.name)
      })
      .catch(() => active && setError('Die Jobkategorien konnten nicht geladen werden. Lade die Seite neu.'))
    return () => { active = false }
  }, [])
  const isApplicant = role === 'User'

  return (
    <div style={styles.screen}>
      <div style={styles.card}>
        <h1 style={styles.title}>
          {isApplicant ? 'Welche Stelle suchst du?' : 'Für welche Stelle sucht ihr?'}
        </h1>

        <div style={styles.subtitle}>
          {isApplicant
            ? 'Wähle eine Jobkategorie. Danach beantwortest du Fragen, die für das spätere Matching relevant sind.'
            : 'Wähle die Jobkategorie, für die du deine Anforderungen und Erwartungen festlegen möchtest.'}
        </div>

        {error && <div role="alert" style={form.alert}>{error}</div>}

        {jobTypes.map(({ name, description }) => (
          <button
            key={name}
            type="button"
            aria-pressed={selected === name}
            style={{ ...styles.option, ...(selected === name ? styles.active : {}) }}
            onClick={() => setSelected(name)}
          >
            <span>{name}</span>
            <span style={styles.description}>{description}</span>
            {answered.includes(name) && (
              <span style={styles.answered}><Icon name="check_circle" size={16} /> Fragebogen beantwortet</span>
            )}
          </button>
        ))}

        <button
          type="button"
          style={styles.button}
          disabled={!selected}
          onClick={() => onContinue(selected)}
        >
          {answered.includes(selected) ? 'Antworten ansehen →' : 'Fragen beantworten →'}
        </button>
      </div>
    </div>
  )
}

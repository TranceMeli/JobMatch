import { useEffect, useMemo, useState } from 'react'
import { getMirrorQuestions } from '../api'

const TYPE_LABELS = { single: 'Einfachauswahl', multi: 'Mehrfachauswahl', scale: 'Skala 1–5', text: 'Freitext' }

const styles = {
  screen: { flex: 1, padding: '24px 16px 40px', display: 'flex', justifyContent: 'center' },
  card: {
    width: '100%',
    maxWidth: '980px',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-card)',
    padding: '28px',
  },
  title: { fontSize: 'var(--text-xl)', fontWeight: '600', color: 'var(--color-text-primary)', marginBottom: '6px' },
  lead: { fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: '1.6', marginBottom: '16px', maxWidth: '72ch' },
  toggle: { display: 'flex', marginBottom: '16px' },
  toggleBtn: {
    minHeight: '44px',
    padding: '0 18px',
    border: '1px solid var(--color-accent-hover)',
    background: 'var(--color-surface)',
    color: 'var(--color-text-secondary)',
    fontSize: 'var(--text-base)',
  },
  toggleOn: { background: 'var(--color-accent-hover)', color: '#fff', fontWeight: '600' },
  chips: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '16px', listStyle: 'none', padding: 0 },
  chip: {
    minHeight: '40px',
    padding: '0 14px',
    borderRadius: '20px',
    border: '1px solid var(--color-border-strong)',
    background: 'var(--color-surface)',
    color: 'var(--color-text-secondary)',
    fontSize: 'var(--text-sm)',
  },
  chipOn: { background: 'var(--color-accent)', borderColor: 'var(--color-accent)', color: '#fff', fontWeight: '600' },
  pair: {
    border: '1px solid var(--color-border)',
    borderRadius: '12px',
    padding: '14px',
    marginBottom: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  sides: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' },
  own: { border: '2px solid var(--color-accent)', background: 'var(--color-accent-bg)', borderRadius: '10px', padding: '10px 12px' },
  other: { border: '1px solid var(--color-border)', borderRadius: '10px', padding: '10px 12px' },
  sideLabel: { fontSize: 'var(--text-xs)', fontWeight: '700', color: 'var(--color-text-secondary)' },
  question: { fontSize: 'var(--text-base)', lineHeight: '1.45', marginTop: '4px', color: 'var(--color-text-primary)' },
  meta: { display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' },
  tag: { padding: '2px 10px', borderRadius: '12px', background: 'var(--color-bg)' },
  tagRequired: { background: 'var(--color-chip-bg)', fontWeight: '600' },
  note: { fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', lineHeight: '1.5', maxWidth: '80ch', marginTop: '8px' },
  back: {
    minHeight: '44px',
    padding: '0 4px',
    border: 'none',
    background: 'transparent',
    color: 'var(--color-accent-hover)',
    fontSize: 'var(--text-base)',
    fontWeight: '600',
    marginBottom: '8px',
  },
  error: { padding: '12px', borderRadius: 'var(--radius)', border: '1px solid var(--color-danger)', background: 'var(--color-danger-bg)', color: 'var(--color-danger-text)' },
}

export default function MirrorQuestions({ role, jobType, onBack }) {
  const [pairs, setPairs] = useState(null)
  const [error, setError] = useState(null)
  const [asApplicant, setAsApplicant] = useState(role !== 'Company' && role !== 'Admin')
  const [category, setCategory] = useState(null)

  useEffect(() => {
    let active = true
    getMirrorQuestions(jobType)
      .then((result) => active && setPairs(result))
      .catch((err) => active && setError(err.message))
    return () => {
      active = false
    }
  }, [jobType])

  const categories = useMemo(() => [...new Set((pairs || []).map((p) => p.category))], [pairs])
  const activeCategory = category ?? categories[0]
  const visible = (pairs || []).filter((p) => p.category === activeCategory)

  const ownSide = asApplicant ? 'applicant' : 'company'
  const otherSide = asApplicant ? 'company' : 'applicant'
  const ownName = asApplicant ? 'Bewerber:in' : 'Unternehmen'
  const otherName = asApplicant ? 'Unternehmen' : 'Bewerber:in'

  return (
    <div style={styles.screen}>
      <div style={styles.card}>
        {onBack && (
          <button type="button" style={styles.back} onClick={onBack}>
            ← Zurück zu deinen Antworten
          </button>
        )}
        <h1 style={styles.title}>Spiegelfragen</h1>
        <p style={styles.lead}>
          Bewerber:innen und Unternehmen beantworten dieselbe Frage aus ihrer Sicht. JobMatch vergleicht die
          Antworten Paar für Paar und zeigt bei jedem Match, wo es passt und wo nicht.
        </p>

        {error && <div role="alert" style={styles.error}>{error}</div>}
        {!error && !pairs && <div aria-busy="true">Spiegelfragen werden geladen ...</div>}

        {pairs && (
          <>
            <div role="group" aria-label="Perspektive" style={styles.toggle}>
              <button
                type="button"
                aria-pressed={asApplicant}
                style={{ ...styles.toggleBtn, borderRadius: '8px 0 0 8px', ...(asApplicant ? styles.toggleOn : {}) }}
                onClick={() => setAsApplicant(true)}
              >
                Ich bin Bewerber:in
              </button>
              <button
                type="button"
                aria-pressed={!asApplicant}
                style={{ ...styles.toggleBtn, borderRadius: '0 8px 8px 0', borderLeft: 0, ...(!asApplicant ? styles.toggleOn : {}) }}
                onClick={() => setAsApplicant(false)}
              >
                Ich bin Unternehmen
              </button>
            </div>

            <ul style={styles.chips} aria-label="Kategorie">
              {categories.map((name) => {
                const count = pairs.filter((p) => p.category === name).length
                const on = name === activeCategory
                return (
                  <li key={name}>
                    <button
                      type="button"
                      aria-pressed={on}
                      style={{ ...styles.chip, ...(on ? styles.chipOn : {}) }}
                      onClick={() => setCategory(name)}
                    >
                      {name} ({count})
                    </button>
                  </li>
                )
              })}
            </ul>

            <h2 style={{ fontSize: 'var(--text-lg)', margin: '0 0 12px' }} aria-live="polite">
              {visible.length} Fragenpaare in „{activeCategory}“
            </h2>

            {visible.map((pair) => {
              const own = pair[ownSide]
              const other = pair[otherSide]
              return (
                <article key={own.key + other.key} style={styles.pair}>
                  <div style={styles.sides}>
                    <div style={styles.own}>
                      <div style={styles.sideLabel}>Deine Frage · {ownName}</div>
                      <div style={styles.question}>{own.text}</div>
                    </div>
                    <div style={styles.other}>
                      <div style={styles.sideLabel}>↔ Gegenfrage · {otherName}</div>
                      <div style={styles.question}>{other.text}</div>
                    </div>
                  </div>
                  <div style={styles.meta}>
                    <span style={styles.tag}>{TYPE_LABELS[own.type] ?? own.type}</span>
                    {own.required && <span style={{ ...styles.tag, ...styles.tagRequired }}>Pflichtfrage</span>}
                  </div>
                </article>
              )
            })}

            <p style={styles.note}>
              Auswahlfragen bestimmen zusammen mit Eckdaten wie Gehalt und Ort 85 % des Match-Scores, Freitexte 15 %. Optionale Fragen, die eine Seite nicht
              beantwortet, werden beim Abgleich übersprungen und senken den Score nicht. Fragen zu Alter, Herkunft,
              Religion oder Gesundheit werden bewusst nicht gestellt.
            </p>
          </>
        )}
      </div>
    </div>
  )
}

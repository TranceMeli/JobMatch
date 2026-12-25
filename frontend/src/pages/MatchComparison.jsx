import { useEffect, useState } from 'react'
import { getComparison } from '../api'

const STATUS = {
  match: { label: 'Passt', symbol: '✓', bg: 'var(--color-success-bg)', color: '#1E694A' },
  partial: { label: 'Teilweise', symbol: '–', bg: 'var(--color-warning-bg)', color: 'var(--color-warning-text)' },
  mismatch: { label: 'Weicht ab', symbol: '✕', bg: 'var(--color-danger-bg)', color: 'var(--color-danger-text)' },
  open: { label: 'Offen', symbol: '?', bg: 'var(--color-bg)', color: 'var(--color-text-secondary)' },
}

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
  back: { minHeight: '44px', padding: '0 4px', border: 'none', background: 'transparent', color: 'var(--color-accent-hover)', fontSize: 'var(--text-base)', fontWeight: '600' },
  title: { fontSize: 'var(--text-xl)', fontWeight: '600', color: 'var(--color-text-primary)', margin: '4px 0' },
  lead: { fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: '1.6', maxWidth: '70ch', marginBottom: '14px' },
  summary: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', listStyle: 'none', padding: 0, marginBottom: '16px' },
  score: { padding: '6px 16px', borderRadius: '18px', background: 'var(--color-highlight)', color: 'var(--color-highlight-text)', fontWeight: '700', fontSize: 'var(--text-lg)' },
  badge: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 12px', borderRadius: '14px', fontSize: 'var(--text-sm)', fontWeight: '700' },
  toggle: { minHeight: '44px', padding: '0 18px', borderRadius: '8px', border: '1px solid var(--color-accent-hover)', fontSize: 'var(--text-base)', fontWeight: '600', marginBottom: '14px' },
  catHead: { background: 'var(--color-section-head)', padding: '10px 14px', borderRadius: '8px', fontWeight: '700', margin: '14px 0 0', fontSize: 'var(--text-base)' },
  row: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px 16px', overflowWrap: 'anywhere', padding: '12px 14px', borderBottom: '1px solid var(--color-border)', fontSize: 'var(--text-base)', lineHeight: '1.45' },
  hint: { fontWeight: '400', color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', marginLeft: '8px' },
  must: { display: 'block', fontSize: 'var(--text-xs)', fontWeight: '600', color: 'var(--color-text-secondary)' },
  label: { fontSize: 'var(--text-xs)', fontWeight: '700', color: 'var(--color-text-muted)', display: 'block' },
  themes: { marginTop: '16px', padding: '12px 14px', borderRadius: '10px', background: 'var(--color-chip-bg)', fontSize: 'var(--text-base)' },
  error: { padding: '12px', borderRadius: 'var(--radius)', border: '1px solid var(--color-danger)', background: 'var(--color-danger-bg)', color: 'var(--color-danger-text)' },
}

function Badge({ status }) {
  const s = STATUS[status]
  return (
    <span style={{ ...styles.badge, background: s.bg, color: s.color }}>
      <span aria-hidden="true">{s.symbol}</span>
      {s.label}
    </span>
  )
}

export default function MatchComparison({ match, onBack }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [onlyDiffs, setOnlyDiffs] = useState(false)

  useEffect(() => {
    let active = true
    getComparison(match.userId, match.jobId)
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err.message))
    return () => {
      active = false
    }
  }, [match.userId, match.jobId])

  const items = data?.items || []
  const shown = onlyDiffs ? items.filter((i) => i.status === 'partial' || i.status === 'mismatch') : items
  const categories = [...new Set(shown.map((i) => i.category))]
  const deviations = (data?.partial ?? 0) + (data?.differing ?? 0)

  return (
    <div style={styles.screen}>
      <div style={styles.card}>
        <button type="button" style={styles.back} onClick={onBack}>← Zurück zu den Matches</button>
        <h1 style={styles.title}>Dein Abgleich mit {match.name}</h1>
        <p style={styles.lead}>
          Oben stehen die Eckdaten aus Profil und Stelle, darunter die Fragenpaare: deine Antwort neben der Antwort
          der Gegenseite. Was eine Seite offen lässt, zählt nicht.
        </p>

        {error && <div role="alert" style={styles.error}>{error}</div>}
        {!error && !data && <div aria-busy="true">Abgleich wird geladen ...</div>}

        {data && (
          <>
            <ul style={styles.summary} aria-label="Zusammenfassung">
              <li style={styles.score}>{data.score} % Match</li>
              <li><span style={{ ...styles.badge, background: STATUS.match.bg, color: STATUS.match.color }}>✓ {data.matching} passen</span></li>
              <li><span style={{ ...styles.badge, background: STATUS.partial.bg, color: STATUS.partial.color }}>– {data.partial} teilweise</span></li>
              <li><span style={{ ...styles.badge, background: STATUS.mismatch.bg, color: STATUS.mismatch.color }}>✕ {data.differing} weicht ab</span></li>
              {data.open > 0 && <li><span style={{ ...styles.badge, background: STATUS.open.bg, color: STATUS.open.color }}>? {data.open} offen</span></li>}
            </ul>

            <button
              type="button"
              aria-pressed={onlyDiffs}
              style={{
                ...styles.toggle,
                background: onlyDiffs ? 'var(--color-accent-hover)' : 'var(--color-surface)',
                color: onlyDiffs ? '#fff' : 'var(--color-accent-hover)',
              }}
              onClick={() => setOnlyDiffs((v) => !v)}
            >
              {onlyDiffs ? 'Alle Fragen zeigen' : `Nur Abweichungen zeigen (${deviations})`}
            </button>

            {categories.map((category) => (
              <section key={category} aria-label={category}>
                <h2 style={styles.catHead}>{category}{category === 'Eckdaten' && <span style={styles.hint}>aus Profil und Stelle</span>}</h2>
                {shown.filter((i) => i.category === category).map((item) => (
                  <div key={item.topic} style={styles.row}>
                    <div style={{ fontWeight: 600 }}>
                      {item.topic}
                      {item.ownMust && <span style={styles.must}>Muss für dich</span>}
                      {item.otherMust && <span style={styles.must}>Muss für {match.name}</span>}
                    </div>
                    <div><span style={styles.label}>Du</span>{item.ownAnswer || '–'}</div>
                    <div><span style={styles.label}>{match.name}</span>{item.otherAnswer || '–'}</div>
                    <div><Badge status={item.status} /></div>
                  </div>
                ))}
              </section>
            ))}

            {shown.length === 0 && <p style={{ marginTop: '12px' }}>Keine Abweichungen. Alles passt zusammen.</p>}

            {data.commonThemes?.length > 0 && (
              <div style={styles.themes}>
                <b>Gemeinsame Themen in den Freitexten:</b> {data.commonThemes.join(', ')}. Sie fließen mit 15 % in den Score ein.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

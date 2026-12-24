import { useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon'
import { BlockDialog, ReportDialog } from '../components/ReportDialog'
import { buttons } from '../components/formStyles'
import { getMatches, markMatchesSeen } from '../api'

const styles = {
  screen: { flex: 1, padding: '24px 20px', overflowY: 'auto' },
  title: {
    fontSize: 'var(--text-xl)',
    fontWeight: '600',
    color: 'var(--color-text-primary)',
    marginBottom: '4px',
  },
  subtitle: {
    fontSize: 'var(--text-base)',
    color: 'var(--color-text-secondary)',
    marginBottom: '20px',
  },
  card: {
    padding: '16px',
    borderRadius: '12px',
    border: '1px solid var(--color-border)',
    background: 'var(--color-surface)',
    marginBottom: '10px',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
  },
  logo: {
    width: '44px',
    height: '44px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--color-accent)',
    background: 'var(--color-teal-tint)',
    flexShrink: 0,
  },
  info: { flex: 1, minWidth: 0 },
  cardNew: { border: '2px solid var(--color-nav-bg)', padding: '15px' },
  newBadge: {
    marginLeft: '8px', padding: '2px 8px', borderRadius: '20px', background: 'var(--color-nav-bg)', color: '#fff',
    fontSize: 'var(--text-xs)', fontWeight: '700', verticalAlign: 'middle',
  },
  partner: { fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)' },
  safety: { display: 'flex', gap: '16px', marginTop: '8px' },
  name: {
    fontSize: 'var(--text-base)',
    fontWeight: '600',
    color: 'var(--color-text-primary)',
    marginBottom: '2px',
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: 'var(--text-sm)',
    color: 'var(--color-text-secondary)',
  },
  match: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '4px 9px',
    borderRadius: '20px',
    background: 'var(--color-highlight)',
    color: 'var(--color-highlight-text)',
    fontSize: 'var(--text-xs)',
    fontWeight: '700',
  },
  reasons: {
    marginTop: '12px',
    paddingTop: '10px',
    borderTop: '1px solid var(--color-border)',
    fontSize: 'var(--text-xs)',
    color: 'var(--color-text-secondary)',
    lineHeight: '1.6',
  },
  contact: {
    marginTop: '12px',
    paddingTop: '10px',
    borderTop: '1px solid var(--color-border)',
    fontSize: 'var(--text-sm)',
    color: 'var(--color-text-secondary)',
  },
  compare: {
    marginTop: '12px',
    minHeight: '44px',
    padding: '0 16px',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--color-accent-hover)',
    background: 'var(--color-surface)',
    color: 'var(--color-accent-hover)',
    fontSize: 'var(--text-base)',
    fontWeight: '600',
  },
  empty: {
    textAlign: 'center',
    padding: '48px 0',
    color: 'var(--color-text-muted)',
    fontSize: 'var(--text-base)',
    lineHeight: '2',
  },
  error: {
    padding: '12px',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--color-danger)',
    background: 'var(--color-danger-bg)',
    color: 'var(--color-danger)',
    fontSize: 'var(--text-sm)',
  },
}

export default function Matches({ refreshKey = 0, onCompare, onSeen, onBlocked }) {
  const [dialog, setDialog] = useState(null) // { type: 'report' | 'block', target }
  const onSeenRef = useRef(onSeen)
  useEffect(() => { onSeenRef.current = onSeen })
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true

    async function load() {
      setLoading(true)
      setError(null)

      try {
        const result = await getMatches()
        if (!active) return
        setMatches(result || [])

        // Die „Neu“-Markierung bleibt auf dieser Seite stehen, der Zähler in der Navigation verschwindet
        if (result?.some((match) => match.isNew)) {
          markMatchesSeen().then(() => onSeenRef.current?.()).catch(() => {})
        }
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [refreshKey])

  return (
    <div style={styles.screen}>
      <h1 style={styles.title}>Deine Matches</h1>
      <div style={styles.subtitle}>
        {matches.length === 0
          ? 'Noch keine gegenseitigen Matches.'
          : `${matches.length} Match${matches.length !== 1 ? 'es' : ''} gefunden`}
      </div>

      {loading && <div style={styles.empty}>Matches werden geladen ...</div>}

      {!loading && error && <div style={styles.error}>{error}</div>}

      {!loading && !error && matches.length === 0 && (
        <div style={styles.empty}>
          <div><Icon name="handshake" size={36} /></div>
          Noch keine Matches.<br />
          Ein Match entsteht erst, wenn beide Seiten Interesse zeigen.
        </div>
      )}

      {!loading && !error && matches.map((match) => (
        <article key={`${match.userId}-${match.jobId}`} style={{ ...styles.card, ...(match.isNew ? styles.cardNew : {}) }}
          aria-label={`${match.jobTitle}, ${match.name}`}>
          <div style={styles.row}>
            <div style={styles.logo}>
              <Icon name="handshake" size={22} />
            </div>

            <div style={styles.info}>
              <h2 style={styles.name}>
                {match.jobTitle}
                {match.isNew && <span style={styles.newBadge}>Neu</span>}
              </h2>
              <div style={styles.partner}>{match.name}</div>
              <div style={styles.meta}>
                <Icon name="location_on" size={14} />
                {[match.title !== match.jobTitle && match.title, match.location || 'Standort nicht angegeben'].filter(Boolean).join(' · ')}
              </div>
            </div>

            <span style={styles.match}>
              <Icon name="check_circle" size={14} />
              {match.matchScore} %
            </span>
          </div>

          <div style={styles.reasons}>
            {match.matchReasons?.map((reason) => (
              <div key={reason}>✓ {reason}</div>
            ))}
          </div>

          {onCompare && (
            <button type="button" style={styles.compare} onClick={() => onCompare(match)}>
              Antworten Frage für Frage vergleichen
            </button>
          )}

          <div style={styles.contact}>
            <strong>Kontakt freigeschaltet:</strong>{' '}
            {match.email || 'Keine E-Mail-Adresse hinterlegt.'}
            {match.linkedIn && (
              <>
                {' · '}
                <a href={match.linkedIn} target="_blank" rel="noreferrer">
                  LinkedIn
                </a>
              </>
            )}
          </div>

          <div style={styles.safety}>
            <button type="button" style={{ ...buttons.link, textDecoration: 'none' }} aria-label={`${match.name} melden`} onClick={() => setDialog({ type: 'report', target: match })}>
              <Icon name="flag" size={18} />
              Melden
            </button>
            <button type="button" style={{ ...buttons.link, textDecoration: 'none' }} aria-label={`${match.name} blockieren`} onClick={() => setDialog({ type: 'block', target: match })}>
              <Icon name="block" size={18} />
              Blockieren
            </button>
          </div>
        </article>
      ))}

      {dialog?.type === 'report' && (
        <ReportDialog target={dialog.target} onClose={() => setDialog(null)} onDone={(blocked) => blocked && onBlocked?.()} />
      )}
      {dialog?.type === 'block' && (
        <BlockDialog target={dialog.target} onClose={() => setDialog(null)} onDone={onBlocked} />
      )}
    </div>
  )
}

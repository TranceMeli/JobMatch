import { forwardRef } from 'react'
import TinderCard from 'react-tinder-card'
import Icon from './Icon'
import { jobFacts } from '../utils/format'

const styles = {
  // Alle Karten liegen in derselben Grid-Zelle; der Stapel wächst mit der höchsten Karte
  tinderWrapper: { gridArea: '1 / 1', width: '100%' },
  card: {
    position: 'relative',
    borderRadius: 'var(--radius-card)',
    border: '1px solid var(--color-border)',
    borderTop: '6px solid var(--color-highlight)',
    background: 'var(--color-surface)',
    padding: '20px 24px 24px',
    minHeight: '400px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    userSelect: 'none',
    boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
  },
  iconWrap: {
    width: '56px',
    height: '56px',
    borderRadius: '14px',
    background: 'var(--color-accent-bg)',
    color: 'var(--color-accent)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  top: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' },
  report: {
    display: 'inline-flex', alignItems: 'center', gap: '4px', minHeight: '44px', padding: '0 4px', border: 'none',
    background: 'transparent', color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)',
  },
  title: { fontSize: 'var(--text-2xl)', fontWeight: '600', color: 'var(--color-text-primary)', lineHeight: '1.2' },
  subtitle: { fontSize: 'var(--text-base)', color: 'var(--color-success)', marginTop: '-4px' },
  tags: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' },
  tag: {
    padding: '3px 10px',
    borderRadius: '20px',
    border: '1px solid var(--color-border-strong)',
    fontSize: 'var(--text-xs)',
    color: 'var(--color-text-secondary)',
  },
  description: {
    fontSize: 'var(--text-base)',
    color: 'var(--color-text-secondary)',
    lineHeight: '1.6',
    flex: 1,
  },
  match: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    alignSelf: 'flex-start',
    padding: '5px 10px',
    borderRadius: '20px',
    background: 'var(--color-highlight)',
    color: 'var(--color-highlight-text)',
    fontSize: 'var(--text-xs)',
    fontWeight: '700',
  },
  reasons: {
    fontSize: 'var(--text-xs)',
    lineHeight: '1.5',
    color: 'var(--color-text-secondary)',
  },
  basis: { fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '-4px' },
  notice: { padding: '8px 12px', borderRadius: 'var(--radius)', fontSize: 'var(--text-sm)', lineHeight: '1.5' },
  hint: { display: 'flex', alignItems: 'flex-start', gap: '6px', background: 'var(--color-warning-bg)', color: 'var(--color-warning-text)' },
  conflict: { background: 'var(--color-danger-bg)', color: 'var(--color-danger-text)' },
  meta: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 'auto',
    paddingTop: '12px',
    borderTop: '1px solid var(--color-border)',
  },
  location: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: 'var(--text-sm)',
    color: 'var(--color-text-muted)',
  },
}

/** Eigenes Muss mit Wunsch und Angebot, beim Muss der Gegenseite nur Thema und eigene Angabe. */
function MustConflicts({ conflicts, isJob }) {
  const you = isJob ? 'Du möchtest' : 'Ihr möchtet'
  const own = isJob ? 'Deine Angabe' : 'Eure Angabe'
  const other = isJob ? 'dem Unternehmen' : 'dem Bewerber'

  return (
    <div style={{ ...styles.notice, ...styles.conflict }}>
      <strong>{conflicts.length === 1 ? 'Ein Muss passt nicht' : `${conflicts.length} Muss passen nicht`}</strong>
      {conflicts.map((c) => (
        <div key={c.topic}>
          {c.ownMust
            ? `${c.topic}: ${you} ${c.ownAnswer}. ${c.otherAnswer ? `Die Stelle bietet ${c.otherAnswer}.` : 'Die Gegenseite hat etwas anderes angegeben.'}`
            : `${c.topic} ist ${other} wichtig. ${own}: ${c.ownAnswer}.`}
        </div>
      ))}
    </div>
  )
}

const SwipeCard = forwardRef(function SwipeCard(
  { card, isJob, swiped = false, onReport },
  ref,
) {
  return (
    // Weggewischte Karten bleiben für „Rückgängig“ gemountet, dürfen aber keine Klicks abfangen
    <div style={{ ...styles.tinderWrapper, pointerEvents: swiped ? 'none' : undefined }} aria-hidden={swiped || undefined}>
      <TinderCard
        ref={ref}
        onSwipe={(dir) => {
          card.onSwipe?.(dir, card)
        }}
        preventSwipe={['up', 'down']}
      >
        <div style={styles.card}>
          <div style={styles.top}>
            <div style={styles.iconWrap}>
              <Icon name={isJob ? 'work' : 'person'} size={28} />
            </div>
            {onReport && (
              // „pressable“: react-tinder-card lässt Klicks und Tippen durch
              <button type="button" className="pressable" style={styles.report} tabIndex={swiped ? -1 : undefined}
                aria-label={`${card.name} melden`} onClick={() => onReport(card)}>
                <Icon name="flag" size={18} />
                <span>Melden</span>
              </button>
            )}
          </div>

          {/* Bei Stellen steht der Jobtitel vorn, bei Bewerbern der Name */}
          <h2 style={styles.title}>{isJob ? card.title : card.name}</h2>
          <div style={styles.subtitle}>{isJob ? card.name : card.title || card.jobType}</div>

          {card.matchScore != null && (
            <>
              <div style={{ ...styles.match, ...(card.mustConflicts?.length > 0 ? { background: 'var(--color-bg)' } : {}) }}>
                <Icon name="auto_awesome" size={14} />
                {card.matchScore} % Match
              </div>
              {card.totalCriteria > 0 && (
                <div style={styles.basis}>{card.comparedCriteria} von {card.totalCriteria} Kriterien verglichen</div>
              )}

              {card.mustConflicts?.length > 0 && <MustConflicts conflicts={card.mustConflicts} isJob={isJob} />}

              {card.matchReasons?.length > 0 && (
                <div style={styles.reasons}>
                  {card.matchReasons.map((reason) => (
                    <div key={reason}>✓ {reason}</div>
                  ))}
                </div>
              )}

              {card.hints?.map((hint) => (
                <div key={hint} style={{ ...styles.notice, ...styles.hint }}>
                  <Icon name="warning" size={18} />
                  {hint}
                </div>
              ))}
            </>
          )}

          <div style={styles.tags}>
            {(card.tags || []).map((tag) => (
              <span key={tag} style={styles.tag}>{tag}</span>
            ))}
          </div>

          <p style={styles.description}>{card.description || 'Noch keine Beschreibung vorhanden.'}</p>

          <div style={styles.meta}>
            <span style={styles.location}>
              <Icon name="location_on" size={14} />
              {jobFacts(card) || 'Standort nicht angegeben'}
            </span>
          </div>
        </div>
      </TinderCard>
    </div>
  )
})

export default SwipeCard

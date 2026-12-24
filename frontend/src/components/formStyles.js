/** Gemeinsame Formular- und Button-Styles */
export const form = {
  screen: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 16px 40px' },
  card: {
    width: '100%', maxWidth: '520px', display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px',
    background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderTop: '6px solid var(--color-highlight)',
    borderRadius: 'var(--radius-card)',
  },
  title: { fontSize: 'var(--text-xl)', fontWeight: '600', color: 'var(--color-text-primary)', lineHeight: '1.3' },
  text: { fontSize: 'var(--text-base)', lineHeight: '1.6', color: 'var(--color-text-secondary)' },
  hint: { fontSize: 'var(--text-sm)', lineHeight: '1.5', color: 'var(--color-text-muted)' },
  group: { display: 'flex', flexDirection: 'column', gap: '5px', flex: 1, minWidth: 0 },
  label: { fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', fontWeight: '500' },
  input: {
    width: '100%', padding: '10px 12px', borderRadius: 'var(--radius)', border: '1px solid var(--color-border-strong)',
    background: 'var(--color-surface)', color: 'var(--color-text-primary)', fontSize: 'var(--text-base)',
  },
  invalid: { border: '2px solid var(--color-danger-text)', padding: '9px 11px' },
  error: { display: 'flex', gap: '4px', alignItems: 'flex-start', fontSize: 'var(--text-sm)', lineHeight: '1.4', color: 'var(--color-danger-text)' },
  alert: {
    padding: '12px 14px', borderRadius: 'var(--radius)', border: '1px solid var(--color-danger)',
    background: 'var(--color-danger-bg)', color: 'var(--color-danger-text)', fontSize: 'var(--text-sm)',
  },
  actions: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
}

const button = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', minHeight: '44px', padding: '0 16px',
  borderRadius: 'var(--radius)', fontSize: 'var(--text-base)', fontWeight: '600',
}

export const buttons = {
  primary: { ...button, border: '1px solid var(--color-accent)', background: 'var(--color-accent)', color: '#fff' },
  secondary: { ...button, border: '1px solid var(--color-accent-hover)', background: 'var(--color-surface)', color: 'var(--color-accent-hover)' },
  danger: { ...button, border: '1px solid var(--color-danger-text)', background: 'var(--color-danger-text)', color: '#fff' },
  dangerOutline: { ...button, border: '1px solid var(--color-danger-text)', background: 'var(--color-surface)', color: 'var(--color-danger-text)' },
  link: {
    ...button, padding: '0 4px', border: 'none', background: 'transparent', color: 'var(--color-accent-hover)', textDecoration: 'underline',
  },
}

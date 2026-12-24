import { useEffect, useId, useRef } from 'react'
import { form } from './formStyles'

const style = {
  width: 'min(480px, calc(100vw - 32px))',
  maxHeight: 'calc(100vh - 32px)',
  overflowY: 'auto',
  margin: 'auto',
  padding: '24px',
  border: '1px solid var(--color-nav-bg)',
  borderRadius: 'var(--radius-card)',
  background: 'var(--color-surface)',
  color: 'var(--color-text-primary)',
}

/** Natives <dialog>: Fokusfalle, Escape und Rückgabe des Fokus übernimmt der Browser. */
export default function Dialog({ title, onClose, children }) {
  const ref = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} className="dialog" style={style} aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onKeyDown={(e) => e.stopPropagation()}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <h2 id={titleId} style={form.title}>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}

import Icon from './Icon'
import { form } from './formStyles'

export function FieldError({ id, message }) {
  if (!message) return null
  return (
    <div id={id} style={form.error}>
      <Icon name="error" size={16} />
      <span>{message}</span>
    </div>
  )
}

/** Feld mit Beschriftung, Hinweis und Fehlermeldung; as="textarea" oder "select" für andere Elemente */
export function Field({ id, label, error, hint, as: Element = 'input', style, children, ...props }) {
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined
  return (
    <div style={form.group}>
      <label htmlFor={id} style={form.label}>{label}</label>
      <Element
        id={id}
        style={{ ...form.input, ...style, ...(error ? form.invalid : {}) }}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        {...props}
      >
        {children}
      </Element>
      {hint && <div id={`${id}-hint`} style={form.hint}>{hint}</div>}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  )
}

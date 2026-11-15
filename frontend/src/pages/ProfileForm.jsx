import Icon from '../components/Icon'
import TagInput from '../components/TagInput'
import ToggleGroup from '../components/ToggleGroup'
import { useId, useRef, useState } from 'react'

const EXPERIENCE_LEVELS = ['Junior', 'Mid', 'Senior', 'Lead']
const REMOTE_OPTIONS = ['Remote', 'Hybrid', 'Vor Ort']
const AVAILABILITY_OPTIONS = ['Sofort', '1 Monat', '3 Monate', 'Nach Vereinbarung']
const COMPANY_SIZES = ['1-10', '11-50', '51-200', '200+']

const styles = {
  breakout: {
    width: '100vw',
    position: 'relative',
    left: '50%',
    right: '50%',
    marginLeft: '-50vw',
    marginRight: '-50vw',
    padding: '24px 16px',
    display: 'flex',
    justifyContent: 'center',
  },
  book: {
    width: '100%',
    maxWidth: '880px',
    display: 'flex',
    borderRadius: 'var(--radius-card)',
    overflow: 'hidden',
    boxShadow: '0 8px 40px rgba(0,0,0,0.10)',
    border: '1px solid var(--color-border)',
  },
  page: {
    flex: '1 1 0',
    minWidth: 0,
    background: 'var(--color-surface)',
    padding: '28px 24px',
  },
  pageLeft: { borderRight: '1px solid var(--color-border)' },
  title:     { margin: 0, fontSize: 'var(--text-xl)', fontWeight: '600', color: 'var(--color-text-primary)', marginBottom: '4px' },
  subtitle:  { fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', marginBottom: '24px' },
  section:      { marginTop: '28px', marginBottom: '14px' },
  sectionTitle: { margin: 0, fontSize: 'var(--text-sm)', fontWeight: '600', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' },
  group:     { marginBottom: '16px' },
  label:     { display: 'block', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', marginBottom: '5px', fontWeight: '500' },
  input: {
    width: '100%', padding: '10px 12px',
    borderRadius: 'var(--radius)', border: '1px solid var(--color-border-strong)',
    background: 'var(--color-surface)', color: 'var(--color-text-primary)',
    fontSize: 'var(--text-base)', outline: 'none',
  },
  textarea: {
    width: '100%', padding: '10px 12px',
    borderRadius: 'var(--radius)', border: '1px solid var(--color-border-strong)',
    background: 'var(--color-surface)', color: 'var(--color-text-primary)',
    fontSize: 'var(--text-base)', outline: 'none', resize: 'vertical', minHeight: '90px',
  },
  inputInvalid: { border: '2px solid var(--color-danger-text)', padding: '9px 11px' },
  fieldError: { display: 'flex', gap: '4px', alignItems: 'flex-start', marginTop: '5px', fontSize: 'var(--text-sm)', lineHeight: '1.4', color: 'var(--color-danger-text)' },
  visuallyHidden: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' },
  splitRow:  { display: 'flex', gap: '10px' },
  splitCol:  { flex: 1 },
  submitBtn: {
    width: '100%', padding: '12px', borderRadius: 'var(--radius)', border: 'none',
    background: 'var(--color-accent)', color: '#fff',
    fontSize: 'var(--text-base)', fontWeight: '600', cursor: 'pointer', marginTop: '24px', transition: 'opacity 0.15s',
  },
}

const INITIAL_FORM = {
  name: '',
  bio: '',
  desiredPosition: '',
  experienceLevel: '',
  education: '',
  skills: [],
  location: '',
  salaryExpectation: '',
  remotePreference: '',
  availability: '',
  languages: [],
  githubUrl: '',
  linkedinUrl: '',
  portfolioUrl: '',
  resumeUrl: '',
  industry: '',
  companySize: '',
  locations: [],
  requiredSkills: [],
  requiredExperience: '',
  salaryMin: '',
  salaryMax: '',
  remoteOptions: [],
  benefits: [],
  jobtitle: '',
}


export default function ProfileForm({ role, onSubmit, initialValues }) {
  const isApplicant = role === 'User'
  const [form, setForm] = useState(() => ({ ...INITIAL_FORM, ...(initialValues || {}) }))
  const [nameError, setNameError] = useState('')
  const nameRef = useRef(null)
  const uid = useId()
  const id = (key) => `${uid}-${key}`

  function update(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (key === 'name' && value.trim()) setNameError('')
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.name.trim()) {
      setNameError(isApplicant ? 'Gib deinen Namen ein.' : 'Gib den Namen des Unternehmens ein.')
      nameRef.current?.focus()
      return
    }
    onSubmit(form)
  }

  function textField(key, label, { type = 'text', placeholder } = {}) {
    return (
      <div style={styles.group}>
        <label htmlFor={id(key)} style={styles.label}>{label}</label>
        <input id={id(key)} style={styles.input} type={type} placeholder={placeholder}
          value={form[key]} onChange={(e) => update(key, e.target.value)} />
      </div>
    )
  }

  // Auswahlgruppen haben kein einzelnes Feld: das Label benennt die Gruppe
  function toggleField(key, label, options, multiple = false) {
    return (
      <div style={styles.group}>
        <div id={id(key)} style={styles.label}>{label}</div>
        <ToggleGroup options={options} value={form[key]} onChange={(v) => update(key, v)}
          multiple={multiple} labelledBy={id(key)} />
      </div>
    )
  }

  function tagField(key, label, placeholder) {
    return (
      <div style={styles.group}>
        <label htmlFor={id(key)} style={styles.label}>{label}</label>
        <TagInput id={id(key)} tags={form[key]} onChange={(tags) => update(key, tags)} placeholder={placeholder} />
      </div>
    )
  }

  const nameErrorId = id('name-error')

  return (
    <div style={styles.breakout}>
      <form style={styles.book} onSubmit={handleSubmit} noValidate>
        <div style={{ ...styles.page, ...styles.pageLeft }}>
          <h1 style={styles.title}>{isApplicant ? 'Dein Bewerberprofil' : 'Unternehmensprofil'}</h1>
          <div style={styles.subtitle}>{isApplicant ? 'Einmal ausfüllen, für jedes Match nutzen.' : 'Zeig, wofür ihr steht und wen ihr sucht.'}</div>

          <div style={styles.group}>
            <label htmlFor={id('name')} style={styles.label}>{isApplicant ? 'Vollständiger Name *' : 'Unternehmensname *'}</label>
            <input id={id('name')} ref={nameRef} required
              style={{ ...styles.input, ...(nameError ? styles.inputInvalid : {}) }}
              type="text" placeholder={isApplicant ? 'z.B. Anna Schmidt' : 'z.B. TechBau GmbH'}
              aria-invalid={nameError ? 'true' : undefined}
              aria-describedby={nameError ? nameErrorId : undefined}
              value={form.name} onChange={(e) => update('name', e.target.value)} />
            {nameError && (
              <div id={nameErrorId} style={styles.fieldError}>
                <Icon name="error" size={16} />
                <span>{nameError}</span>
              </div>
            )}
          </div>

          {isApplicant ? (
            <>
              <div style={styles.section}><h2 style={styles.sectionTitle}>Position</h2></div>
              {textField('desiredPosition', 'Gewünschte Position', { placeholder: 'z.B. Junior Frontend Developer' })}
              {toggleField('experienceLevel', 'Erfahrungslevel', EXPERIENCE_LEVELS)}
              {textField('education', 'Ausbildung', { placeholder: 'z.B. FIAE-Ausbildung, Lutz + Grub Academy' })}

              <div style={styles.section}><h2 style={styles.sectionTitle}>Skills & Sprachen</h2></div>
              {tagField('skills', 'Skills', 'z.B. React')}
              {tagField('languages', 'Sprachen', 'z.B. Deutsch')}
            </>
          ) : (
            <>
              <div style={styles.section}><h2 style={styles.sectionTitle}>Unternehmen</h2></div>
              {textField('industry', 'Branche', { placeholder: 'z.B. Software / FinTech / E-Commerce' })}
              {toggleField('companySize', 'Unternehmensgröße', COMPANY_SIZES)}
              {tagField('locations', 'Standorte', 'z.B. Karlsruhe')}

              <div style={styles.section}><h2 style={styles.sectionTitle}>Offene Stelle</h2></div>
              {textField('jobtitle', 'Gesuchte Stelle', { placeholder: 'z.B. Frontend Developer (React)' })}
              {toggleField('requiredExperience', 'Erforderliche Erfahrung', EXPERIENCE_LEVELS)}
              {tagField('requiredSkills', 'Gesuchte Skills', 'z.B. TypeScript')}
            </>
          )}
        </div>

        <div style={styles.page}>
          {isApplicant ? (
            <>
              <h2 style={{ ...styles.sectionTitle, marginBottom: '14px' }}>Präferenzen</h2>
              {textField('location', 'Standort', { placeholder: 'z.B. Karlsruhe' })}
              {toggleField('remotePreference', 'Remote-Präferenz', REMOTE_OPTIONS)}
              {textField('salaryExpectation', 'Gehaltsvorstellung (€ / Jahr)', { type: 'number', placeholder: 'z.B. 55000' })}
              {toggleField('availability', 'Verfügbarkeit', AVAILABILITY_OPTIONS)}

              <div style={styles.section}><h2 style={styles.sectionTitle}>Links</h2></div>
              {textField('githubUrl', 'GitHub', { type: 'url', placeholder: 'https://github.com/...' })}
              {textField('linkedinUrl', 'LinkedIn', { type: 'url', placeholder: 'https://linkedin.com/in/...' })}
              {textField('portfolioUrl', 'Portfolio', { type: 'url', placeholder: 'https://...' })}
              {textField('resumeUrl', 'Lebenslauf (Link)', { type: 'url', placeholder: 'Link zu PDF, Drive o.ä.' })}
            </>
          ) : (
            <>
              <h2 style={{ ...styles.sectionTitle, marginBottom: '14px' }}>Konditionen</h2>
              {toggleField('remoteOptions', 'Remote-Optionen', REMOTE_OPTIONS, true)}
              <div style={styles.group} role="group" aria-labelledby={id('salary')}>
                <div id={id('salary')} style={styles.label}>Gehaltsspanne (€ / Jahr)</div>
                <div style={styles.splitRow}>
                  <div style={styles.splitCol}>
                    <label htmlFor={id('salaryMin')} style={styles.visuallyHidden}>Gehalt minimum (€ / Jahr)</label>
                    <input id={id('salaryMin')} style={styles.input} type="number" placeholder="Min, z.B. 50000"
                      value={form.salaryMin} onChange={(e) => update('salaryMin', e.target.value)} />
                  </div>
                  <div style={styles.splitCol}>
                    <label htmlFor={id('salaryMax')} style={styles.visuallyHidden}>Gehalt maximum (€ / Jahr)</label>
                    <input id={id('salaryMax')} style={styles.input} type="number" placeholder="Max, z.B. 65000"
                      value={form.salaryMax} onChange={(e) => update('salaryMax', e.target.value)} />
                  </div>
                </div>
              </div>
              {tagField('benefits', 'Benefits', 'z.B. Homeoffice-Budget')}
            </>
          )}

          <div style={styles.section}><h2 style={styles.sectionTitle}>{isApplicant ? 'Über dich' : 'Unternehmenskultur'}</h2></div>
          <div style={styles.group}>
            <label htmlFor={id('bio')} style={styles.label}>{isApplicant ? 'Kurze Bio' : 'Unternehmens-Pitch'}</label>
            <textarea id={id('bio')} style={styles.textarea}
              placeholder={isApplicant ? 'Was macht dich besonders?' : 'Warum sollte jemand bei euch arbeiten?'}
              value={form.bio} onChange={(e) => update('bio', e.target.value)} />
          </div>

          <button type="submit" style={styles.submitBtn}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-accent-hover)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-accent)')}>
            {initialValues?.name ? 'Profil speichern →' : 'Profil erstellen →'}
          </button>
        </div>
      </form>
    </div>
  )
}

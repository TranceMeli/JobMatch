import { useEffect, useState } from 'react'
import { createJob, getJobTypes, updateJob } from '../api'
import TagInput from '../components/TagInput'
import ToggleGroup from '../components/ToggleGroup'
import { Field, FieldError } from '../components/Form'
import { buttons, form } from '../components/formStyles'

const WORK_MODELS = ['Remote', 'Hybrid', 'Vor Ort']
const EXPERIENCE_LEVELS = ['Junior', 'Mid', 'Senior', 'Lead']
const EMPTY = { title: '', jobType: '', location: '', workModel: '', salaryMin: '', salaryMax: '', experienceLevel: '', skills: [], tasks: '' }

const toNumber = (value) => (value === '' || value == null ? null : Math.round(Number(value)))

function validate(job) {
  const errors = {}
  if (!job.title.trim()) errors.title = 'Gib einen Titel ein.'
  if (!job.jobType) errors.jobType = 'Wähle eine Jobkategorie.'
  if (!job.location.trim()) errors.location = 'Gib einen Standort ein.'
  if (!job.workModel) errors.workModel = 'Wähle ein Arbeitsmodell.'
  const min = toNumber(job.salaryMin)
  const max = toNumber(job.salaryMax)
  if (min < 0 || max < 0) errors.salaryMin = 'Das Gehalt darf nicht negativ sein.'
  else if (min != null && max != null && min > max) errors.salaryMin = 'Das Mindestgehalt darf nicht über dem Höchstgehalt liegen.'
  if (!job.tasks.trim()) errors.tasks = 'Beschreibe kurz die Aufgaben.'
  return errors
}

export default function JobForm({ job, onSaved, onCancel }) {
  const [values, setValues] = useState(() => ({ ...EMPTY, ...job, salaryMin: job?.salaryMin ?? '', salaryMax: job?.salaryMax ?? '' }))
  const [jobTypes, setJobTypes] = useState([])
  const [errors, setErrors] = useState({})
  const [saveError, setSaveError] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    getJobTypes()
      .then((result) => active && setJobTypes(result))
      .catch(() => active && setSaveError('Die Jobkategorien konnten nicht geladen werden. Lade die Seite neu.'))
    return () => { active = false }
  }, [])

  function update(key, value) {
    setValues((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => ({ ...previous, [key]: undefined }))
  }

  async function submit(e) {
    e.preventDefault()
    setSaveError(null)
    const next = validate(values)
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) {
      const element = document.getElementById(`job-${first}`)
      ;(element?.matches('div') ? element.querySelector('button') : element)?.focus()
      return
    }

    setSaving(true)
    const { title, jobType, location, workModel, skills, tasks, experienceLevel } = values
    const data = { title, jobType, location, workModel, skills, tasks, experienceLevel: experienceLevel || null, salaryMin: toNumber(values.salaryMin), salaryMax: toNumber(values.salaryMax) }
    try {
      onSaved(job ? await updateJob(job.id, data) : await createJob(data))
    } catch (err) {
      setSaveError(err.message)
      setSaving(false)
    }
  }

  const field = (key, label, props) => (
    <Field id={`job-${key}`} label={label} error={errors[key]} value={values[key]} onChange={(e) => update(key, e.target.value)} {...props} />
  )

  return (
    <main style={form.screen}>
      <form noValidate onSubmit={submit} style={{ ...form.card, maxWidth: '640px' }}>
        <h1 style={form.title}>{job ? 'Stelle bearbeiten' : 'Neue Stelle'}</h1>
        <p style={form.hint}>Felder mit * sind Pflicht.</p>

        {field('title', 'Titel *', { maxLength: 100, placeholder: 'z.B. Junior Frontend Developer', required: true })}
        {field('jobType', 'Jobkategorie *', {
          as: 'select', hint: 'Bestimmt den Fragebogen für das Matching.', required: true,
          children: (
            <>
              <option value="">Bitte wählen</option>
              {jobTypes.map((t) => <option key={t.name} value={t.name}>{t.name} ({t.description})</option>)}
            </>
          ),
        })}
        {field('location', 'Standort *', { maxLength: 100, placeholder: 'z.B. Karlsruhe', required: true })}

        <div style={form.group}>
          <div id="job-workModel-label" style={form.label}>Arbeitsmodell *</div>
          <div id="job-workModel">
            <ToggleGroup options={WORK_MODELS} value={values.workModel} onChange={(v) => update('workModel', v)} labelledBy="job-workModel-label" />
          </div>
          <FieldError id="job-workModel-error" message={errors.workModel} />
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          {field('salaryMin', 'Gehalt von (€ / Jahr)', { type: 'number', min: 0, step: 1000, placeholder: 'z.B. 42000' })}
          {field('salaryMax', 'Gehalt bis (€ / Jahr)', { type: 'number', min: 0, step: 1000, placeholder: 'z.B. 48000' })}
        </div>

        <div style={form.group}>
          <div id="job-experience-label" style={form.label}>Erfahrungslevel</div>
          <ToggleGroup options={EXPERIENCE_LEVELS} value={values.experienceLevel || ''} onChange={(v) => update('experienceLevel', v)} labelledBy="job-experience-label" />
        </div>

        <div style={form.group}>
          <label htmlFor="job-skills" style={form.label}>Gesuchte Skills</label>
          <TagInput id="job-skills" tags={values.skills} onChange={(v) => update('skills', v)} placeholder="z.B. TypeScript" />
        </div>

        {field('tasks', 'Aufgaben *', { as: 'textarea', rows: 5, maxLength: 2000, required: true, style: { resize: 'vertical' }, placeholder: 'Was macht die Person bei euch?' })}

        {saveError && <div role="alert" style={form.alert}>{saveError}</div>}

        <div style={{ ...form.actions, justifyContent: 'flex-end' }}>
          <button type="button" style={buttons.secondary} onClick={onCancel}>Abbrechen</button>
          <button type="submit" style={buttons.primary} disabled={saving} aria-busy={saving}>{job ? 'Speichern' : 'Veröffentlichen'}</button>
        </div>
      </form>
    </main>
  )
}

// Direkter API-Zugriff und Beispielantworten, um Testdaten ohne Oberfläche anzulegen
import { API_URL } from './env.js'

export const JOB_NAME = 'Junior Developer'

/** Mit `body` ein POST, sonst ein GET. Wirft bei jedem Fehlerstatus. */
export async function api(path, { token, body } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  })
  const text = await response.text()
  if (!response.ok) throw new Error(`${path} fehlgeschlagen: ${response.status} ${text}`)
  return response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text
}

/** Link der neuesten E-Mail an diese Adresse aus dem Test-Postfach */
export async function mailLink(email) {
  const mail = (await api('/api/dev/mailbox')).find((m) => m.to === email)
  if (!mail) throw new Error(`Keine E-Mail an ${email}`)
  return mail.link
}

/** Legt ein bestätigtes Konto an und meldet es an. Mit `companyName` ein Unternehmen, sonst eine Bewerberin mit Profil. */
export async function createAccount({ email, password, name, companyName, profile }) {
  const [firstName, lastName] = name.split(' ')
  await api('/api/auth/register', { body: { firstName, lastName, email, password, companyName, accountType: companyName ? 'company' : 'applicant' } })
  const params = new URLSearchParams((await mailLink(email)).split('?')[1])
  await api('/api/auth/confirm-email', { body: { userId: params.get('uid'), token: params.get('token') } })
  const session = await api('/api/auth/login', { body: { email, password } })
  if (!companyName) await api('/api/profile', { token: session.accessToken, body: { name, ...profile } })
  return { token: session.accessToken, userId: session.userId }
}

export const saveAnswers = (token, jobType, answers) =>
  api(`/api/questionnaires/${encodeURIComponent(jobType)}`, { token, body: { answers } })

export const applicantAnswers = {
  technologies: ['React', 'JavaScript / TypeScript'], developmentFocus: ['Frontend'], tools: ['Git', 'Docker'],
  codeQuality: 4, teamStyle: 'Mischung aus beidem', autonomy: 3, pairProgramming: 4, feedbackFrequency: 'Wöchentlich',
  onboarding: 4, buddy: 5, careerDirection: ['Frontend', 'Full Stack'], workModel: 'Hybrid', officeDays: '2',
  germanLevel: 'C1', priorities: ['Mentoring', 'Gutes Team'],
  motivation: 'Ich möchte im Team lernen und mich weiterentwickeln.',
  problemSolving: 'Zunächst versuche ich, das Problem selbst zu verstehen, dann frage ich nach Hilfe.',
  expectations: 'Gute Einarbeitung, Feedback und Mentoring.',
}

export const companyAnswers = {
  technologies: ['React', 'JavaScript / TypeScript'], developmentFocus: ['Frontend'], tools: ['Git', 'CI/CD'],
  codeQuality: 4, teamStyle: 'Mischung aus beidem', autonomy: 3, pairProgramming: 4, feedbackFrequency: 'Täglich',
  onboarding: 4, buddy: 'Ja', careerSupport: ['Frontend', 'Full Stack'], workModel: ['Hybrid', 'Remote'], officeDays: '2',
  germanLevel: 'B2', offers: ['Mentoring', 'Gutes Team'],
  juniorReason: 'Wir wollen Nachwuchs aufbauen, der im Team lernt und sich weiterentwickelt.',
  support: 'Erfahrene Kollegen helfen, nachdem der Junior zunächst selbst versucht hat, das Problem zu verstehen.',
  expectations: 'Eigeninitiative, Feedback annehmen und eine gute Einarbeitung durchlaufen.',
}

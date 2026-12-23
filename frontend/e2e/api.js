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

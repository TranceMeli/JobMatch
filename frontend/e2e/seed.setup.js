// Füllt die Fragebögen beider Demo-Konten über die API, damit sich Bewerberin und Unternehmen sehen.
import { test } from '@playwright/test'
import { API_URL } from './env.js'

const JOB = 'Junior%20Developer'

async function login(email, password) {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok) throw new Error(`Login ${email} fehlgeschlagen: ${response.status}`)
  return (await response.json()).accessToken
}

async function saveAnswers(token, answers) {
  const response = await fetch(`${API_URL}/api/questionnaires/${JOB}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ answers }),
  })
  if (!response.ok) throw new Error(`Fragebogen speichern fehlgeschlagen: ${response.status} ${await response.text()}`)
}

test('Fragebögen beider Demo-Konten über die API füllen', async () => {
  const userToken = await login('user@jobmatch.com', 'User123!')
  await saveAnswers(userToken, {
    technologies: ['React', 'JavaScript / TypeScript'], developmentFocus: ['Frontend'], tools: ['Git', 'Docker'],
    codeQuality: 4, teamStyle: 'Mischung aus beidem', autonomy: 3, pairProgramming: 4, feedbackFrequency: 'Wöchentlich',
    onboarding: 4, buddy: 5, careerDirection: ['Frontend', 'Full Stack'], workModel: 'Hybrid', officeDays: '2',
    germanLevel: 'C1', priorities: ['Mentoring', 'Gutes Team'],
    motivation: 'Ich möchte im Team lernen und mich weiterentwickeln.',
    problemSolving: 'Zunächst versuche ich, das Problem selbst zu verstehen, dann frage ich nach Hilfe.',
    expectations: 'Gute Einarbeitung, Feedback und Mentoring.',
  })

  const companyToken = await login('admin@jobmatch.com', 'Admin123!')
  await saveAnswers(companyToken, {
    technologies: ['React', 'JavaScript / TypeScript'], developmentFocus: ['Frontend'], tools: ['Git', 'CI/CD'],
    codeQuality: 4, teamStyle: 'Mischung aus beidem', autonomy: 3, pairProgramming: 4, feedbackFrequency: 'Täglich',
    onboarding: 4, buddy: 'Ja', careerSupport: ['Frontend', 'Full Stack'], workModel: ['Hybrid', 'Remote'], officeDays: '2',
    germanLevel: 'B2', offers: ['Mentoring', 'Gutes Team'],
    juniorReason: 'Wir wollen Nachwuchs aufbauen, der im Team lernt und sich weiterentwickelt.',
    support: 'Erfahrene Kollegen helfen, nachdem der Junior zunächst selbst versucht hat, das Problem zu verstehen.',
    expectations: 'Eigeninitiative, Feedback annehmen und eine gute Einarbeitung durchlaufen.',
  })
})

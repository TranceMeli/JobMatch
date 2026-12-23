// Füllt die Fragebögen beider Demo-Konten über die API, damit sich Bewerberin und Unternehmen sehen.
import { test } from '@playwright/test'
import { api, applicantAnswers, companyAnswers, JOB_NAME } from './api.js'

async function saveAnswers(email, password, answers) {
  const { accessToken } = await api('/api/auth/login', { body: { email, password } })
  await api(`/api/questionnaires/${encodeURIComponent(JOB_NAME)}`, { token: accessToken, body: { answers } })
}

test('Fragebögen beider Demo-Konten über die API füllen', async () => {
  await saveAnswers('user@jobmatch.com', 'User123!', applicantAnswers)
  await saveAnswers('admin@jobmatch.com', 'Admin123!', companyAnswers)
})

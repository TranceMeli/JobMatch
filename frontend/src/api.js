import axios from 'axios'

const API_URL = import.meta.env?.VITE_API_URL || 'http://localhost:5254'

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

let accessToken = null

async function refreshAccessToken() {
  try {
    const response = await api.post('/api/auth/refresh')
    accessToken = response.data.accessToken
    return accessToken
  } catch {
    accessToken = null
    return null
  }
}

async function request(path, options = {}, allowRetry = true) {
  try {
    const response = await api.request({
      url: path,
      ...options,
      headers: {
        ...(options.headers || {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
    })

    return response.data
  } catch (err) {
    if (err.response?.status === 401 && allowRetry) {
      const refreshed = await refreshAccessToken()
      if (refreshed) {
        return request(path, options, false)
      }
    }

    const data = err.response?.data
    let message = 'Anfrage fehlgeschlagen'

    if (typeof data === 'string') {
      message = data
    } else if (data?.error) {
      message = data.error
    } else if (data?.title) {
      message = data.title
    }

    const error = new Error(message)
    error.status = err.response?.status ?? null // null = Server nicht erreichbar
    error.code = data?.code ?? null
    throw error
  }
}

export function register({ firstName, lastName, email, password, accountType = 'applicant', companyName }) {
  return request('/api/auth/register', {
    method: 'POST',
    data: { firstName, lastName, email, password, accountType, companyName },
  })
}

export async function login({ email, password }) {
  const result = await request('/api/auth/login', {
    method: 'POST',
    data: { email, password },
  })

  accessToken = result.accessToken
  return result
}

export async function logout() {
  try {
    await request('/api/auth/revoke', { method: 'POST' })
  } finally {
    accessToken = null
  }
}

export async function tryRestoreSession() {
  const refreshed = await refreshAccessToken()

  if (!refreshed) {
    return null
  }

  try {
    return await getMe()
  } catch {
    return null
  }
}

export function getMe() {
  return request('/api/auth/me')
}

export function saveProfile(profile) {
  return request('/api/profile', {
    method: 'POST',
    data: profile,
  })
}

export function loadProfile() {
  return request('/api/profile')
}

export function getJobTypes() {
  return request('/api/questionnaires/job-types')
}

export function getQuestionnaire(jobType) {
  return request(`/api/questionnaires/${encodeURIComponent(jobType)}`)
}

export function getQuestionnaireAnswers(jobType) {
  return request(`/api/questionnaires/${encodeURIComponent(jobType)}/answers`)
}

export function getMyQuestionnaires() {
  return request('/api/questionnaires/mine')
}

export function saveQuestionnaire(jobType, answers) {
  return request(`/api/questionnaires/${encodeURIComponent(jobType)}`, {
    method: 'POST',
    data: { answers },
  })
}

/** Bewerber fragen nach Stellen einer Kategorie ({ jobType }), Unternehmen nach Bewerbern für eine Stelle ({ jobId }) */
export function getMatchingCandidates(filter) {
  return request(`/api/matching/candidates?${new URLSearchParams(filter)}`)
}

export function setInterest(jobId, targetUserId, positive) {
  return request('/api/matching/interest', {
    method: 'POST',
    data: { jobId, targetUserId, positive },
  })
}

export function undoInterest(jobId, targetUserId) {
  return request(`/api/matching/interest?${new URLSearchParams({ targetUserId, jobId })}`, { method: 'DELETE' })
}

export function getMatches() {
  return request('/api/matching/matches')
}

export function getMirrorQuestions(jobType) {
  return request(`/api/questionnaires/${encodeURIComponent(jobType)}/mirror`)
}

export function getComparison(targetUserId, jobId) {
  return request(`/api/matching/compare?${new URLSearchParams({ targetUserId, jobId })}`)
}

export function markMatchesSeen() {
  return request('/api/matching/matches/seen', { method: 'POST' })
}

// ---- E-Mail bestätigen und neues Passwort ----

const post = (path, data) => request(path, { method: 'POST', data })

export const confirmEmail = (userId, token) => post('/api/auth/confirm-email', { userId, token })
export const resendConfirmation = (email) => post('/api/auth/resend-confirmation', { email })
export const forgotPassword = (email) => post('/api/auth/forgot-password', { email })
export const resetPassword = (userId, token, newPassword) => post('/api/auth/reset-password', { userId, token, newPassword })

/** Nur in der Entwicklungsumgebung vorhanden */
export const getDevMailbox = () => request('/api/dev/mailbox')

// ---- Daten und Konto ----

export const saveAccountSettings = (settings) => request('/api/account/settings', { method: 'PUT', data: settings })
export const exportAccount = () => request('/api/account/export')

export async function deleteAccount(password) {
  await post('/api/account/delete', { password })
  accessToken = null
}

// ---- Stellen des Unternehmens ----

export const getJobs = () => request('/api/jobs')
export const createJob = (job) => post('/api/jobs', job)
export const updateJob = (id, job) => request(`/api/jobs/${id}`, { method: 'PUT', data: job })
export const setJobActive = (id, isActive) => request(`/api/jobs/${id}/active`, { method: 'PUT', data: { isActive } })

// ---- Melden und Blockieren ----

export const reportUser = (report) => post('/api/safety/reports', report)
export const blockUser = (userId) => post('/api/safety/blocks', { userId })
export const getBlocks = () => request('/api/safety/blocks')
export const unblockUser = (userId) => request(`/api/safety/blocks/${encodeURIComponent(userId)}`, { method: 'DELETE' })

import { describe, it, expect, vi, beforeEach } from 'vitest'

// axios.create() liefert im Test diesen Mock – so lässt sich jeder Request genau prüfen
const http = vi.hoisted(() => ({ request: vi.fn(), post: vi.fn() }))
vi.mock('axios', () => ({ default: { create: () => http } }))

const api = await import('./api.js')

function httpError(status, data) {
  const error = new Error('Request failed')
  error.response = status === null ? undefined : { status, data }
  return error
}

function authHeaderOf(call) {
  return http.request.mock.calls[call][0].headers.Authorization
}

describe('api.js – Anmeldung und Token-Erneuerung', () => {
  beforeEach(async () => {
    http.request.mockReset()
    http.post.mockReset()
    // Token aus vorherigen Tests verwerfen
    http.request.mockResolvedValueOnce({ data: 'ok' })
    await api.logout()
    http.request.mockReset()
  })

  it('schickt nach dem Login das Access-Token mit', async () => {
    http.request.mockResolvedValueOnce({ data: { accessToken: 'token-1' } })
    await api.login({ email: 'a@b.de', password: 'x' })

    http.request.mockResolvedValueOnce({ data: { name: 'Anna' } })
    await api.loadProfile()

    expect(authHeaderOf(1)).toBe('Bearer token-1')
  })

  it('erneuert bei 401 das Token einmal und wiederholt die Anfrage', async () => {
    http.request
      .mockRejectedValueOnce(httpError(401))
      .mockResolvedValueOnce({ data: { name: 'Anna' } })
    http.post.mockResolvedValueOnce({ data: { accessToken: 'neu' } })

    const profile = await api.loadProfile()

    expect(profile).toEqual({ name: 'Anna' })
    expect(http.post).toHaveBeenCalledWith('/api/auth/refresh')
    expect(http.request).toHaveBeenCalledTimes(2)
    expect(authHeaderOf(1)).toBe('Bearer neu')
  })

  it('versucht es nur einmal erneut – keine Endlosschleife bei dauerhaftem 401', async () => {
    http.request.mockRejectedValue(httpError(401))
    http.post.mockResolvedValue({ data: { accessToken: 'neu' } })

    await expect(api.loadProfile()).rejects.toMatchObject({ status: 401 })

    expect(http.post).toHaveBeenCalledTimes(1)
    expect(http.request).toHaveBeenCalledTimes(2)
  })

  it('gibt 401 weiter, wenn die Erneuerung scheitert, und verwirft das Token', async () => {
    http.request.mockResolvedValueOnce({ data: { accessToken: 'alt' } })
    await api.login({ email: 'a@b.de', password: 'x' })
    http.request.mockReset()
    http.request.mockRejectedValue(httpError(401))
    http.post.mockRejectedValueOnce(httpError(401))

    await expect(api.loadProfile()).rejects.toMatchObject({ status: 401 })

    // Nächste Anfrage geht ohne das verworfene Token raus
    http.request.mockReset()
    http.request.mockResolvedValueOnce({ data: [] })
    await api.getJobTypes()
    expect(authHeaderOf(0)).toBeUndefined()
  })

  it('erneuert bei anderen Fehlern als 401 nichts', async () => {
    http.request.mockRejectedValueOnce(httpError(403))

    await expect(api.loadProfile()).rejects.toMatchObject({ status: 403 })
    expect(http.post).not.toHaveBeenCalled()
  })

  it('stellt eine Sitzung nur mit gültigem Refresh-Cookie wieder her', async () => {
    http.post.mockRejectedValueOnce(httpError(401))
    expect(await api.tryRestoreSession()).toBeNull()

    http.post.mockResolvedValueOnce({ data: { accessToken: 'wieder-da' } })
    http.request.mockResolvedValueOnce({ data: { email: 'a@b.de' } })
    expect(await api.tryRestoreSession()).toEqual({ email: 'a@b.de' })
    expect(authHeaderOf(0)).toBe('Bearer wieder-da')
  })

  it('meldet ab und vergisst das Token, auch wenn der Server nicht antwortet', async () => {
    http.request.mockResolvedValueOnce({ data: { accessToken: 'token-1' } })
    await api.login({ email: 'a@b.de', password: 'x' })
    http.request.mockRejectedValueOnce(httpError(null))

    await expect(api.logout()).rejects.toBeTruthy()

    http.request.mockResolvedValueOnce({ data: [] })
    await api.getJobTypes()
    expect(authHeaderOf(2)).toBeUndefined()
  })
})

describe('api.js – Fehlermeldungen', () => {
  beforeEach(() => {
    http.request.mockReset()
    http.post.mockReset()
  })

  it.each([
    ['Fehlerobjekt der API', { error: 'Bitte erstelle zuerst dein Profil.' }, 'Bitte erstelle zuerst dein Profil.'],
    ['Text der API', 'Email already registered.', 'Email already registered.'],
    ['ProblemDetails', { title: 'One or more validation errors occurred.' }, 'One or more validation errors occurred.'],
    ['unbekanntes Format', { foo: 1 }, 'Anfrage fehlgeschlagen'],
  ])('übernimmt die Meldung aus: %s', async (_, data, message) => {
    http.request.mockRejectedValueOnce(httpError(400, data))

    await expect(api.getJobTypes()).rejects.toMatchObject({ message, status: 400 })
  })

  it('kennzeichnet einen nicht erreichbaren Server mit status null', async () => {
    http.request.mockRejectedValueOnce(httpError(null))

    await expect(api.getJobTypes()).rejects.toMatchObject({ status: null, message: 'Anfrage fehlgeschlagen' })
  })

  it('kodiert Jobkategorien in der URL', async () => {
    http.request.mockResolvedValueOnce({ data: {} })

    await api.getQuestionnaire('Junior Developer')

    expect(http.request.mock.calls[0][0].url).toBe('/api/questionnaires/Junior%20Developer')
  })
})

describe('api.js – Jobkategorien mit Schrägstrich', () => {
  beforeEach(() => http.request.mockReset())

  it('kodiert den Schrägstrich, damit er kein Pfadtrenner wird', async () => {
    http.request.mockResolvedValue({ data: {} })

    await api.saveQuestionnaire('UX/UI Designer', {})
    await api.getMatchingCandidates({ jobType: 'UX/UI Designer' })

    expect(http.request.mock.calls[0][0].url).toBe('/api/questionnaires/UX%2FUI%20Designer')
    expect(http.request.mock.calls[1][0].url).toBe('/api/matching/candidates?jobType=UX%2FUI+Designer')
  })
})

describe('api.js – Spiegelfragen und Abgleich', () => {
  beforeEach(() => http.request.mockReset())

  it('lädt die Spiegelfragen der Jobkategorie', async () => {
    http.request.mockResolvedValueOnce({ data: [] })

    await api.getMirrorQuestions('Junior Developer')

    expect(http.request.mock.calls[0][0].url).toBe('/api/questionnaires/Junior%20Developer/mirror')
  })

  it('kodiert Ziel und Stelle beim Abgleich', async () => {
    http.request.mockResolvedValueOnce({ data: {} })

    await api.getComparison('a b', 7)

    expect(http.request.mock.calls[0][0].url).toBe('/api/matching/compare?targetUserId=a+b&jobId=7')
  })
})

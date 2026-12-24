import { useEffect, useRef, useState } from 'react'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import LegalPage from './pages/LegalPage'
import AuthForm from './pages/AuthForm'
import ProfileForm from './pages/ProfileForm'
import ProfileCard from './pages/ProfileCard'
import SwipeScreen from './pages/SwipeScreen'
import Matches from './pages/Matches'
import JobTypeSelect from './pages/JobTypeSelect'
import QuestionnairePage from './pages/QuestionnairePage'
import QuestionnaireOverview from './pages/QuestionnaireOverview'
import MirrorQuestions from './pages/MirrorQuestions'
import MatchComparison from './pages/MatchComparison'
import Jobs from './pages/Jobs'
import JobForm from './pages/JobForm'
import AccountPage from './pages/AccountPage'
import DevMailbox from './pages/DevMailbox'
import { CheckEmail, ConfirmEmail, ForgotPassword, ResetPassword } from './pages/EmailPages'
import { clearHashRoute, readHashRoute } from './utils/hashRoute'
import {
  tryRestoreSession,
  getMe,
  saveProfile,
  loadProfile,
  logout as apiLogout,
  getMyQuestionnaires,
  setInterest,
  getMatches,
  getJobs,
} from './api'

function normalizeUser(raw) {
  if (!raw) return null
  return { ...raw, role: raw.roles?.[0] ?? raw.role ?? null }
}

// Das Test-Postfach gibt es nur mit einem Backend in der Entwicklungsumgebung
const HAS_DEV_MAILBOX = import.meta.env.DEV || import.meta.env.VITE_DEV_MAILBOX === 'true'

// Ohne Anmeldung erreichbar, ohne Navigationsleiste
const PUBLIC_VIEWS = ['auth', 'check-email', 'confirm-email', 'forgot-password', 'reset-password']

export default function App() {
  const [view, setView] = useState('auth')
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [jobType, setJobType] = useState(null)
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [saveError, setSaveError] = useState(null)
  const [returnView, setReturnView] = useState('auth')
  const [comparing, setComparing] = useState(null)
  const [answered, setAnswered] = useState([]) // Jobkategorien mit beantwortetem Fragebogen
  const [jobs, setJobs] = useState([]) // Stellen des Unternehmens
  const [jobId, setJobId] = useState(null) // Stelle, für die gerade Bewerber angezeigt werden
  const [editingJob, setEditingJob] = useState(null)
  const [pendingEmail, setPendingEmail] = useState('')
  const [mailLink, setMailLink] = useState(null)
  const [initialRoute] = useState(() => readHashRoute()) // einmal lesen: Effekte laufen in der Entwicklung doppelt
  const openMatchesNext = useRef(false) // Link „Match ansehen“ vor der Anmeldung geöffnet

  const isCompany = user?.role === 'Company'
  // Bewerber sieht ein Unternehmen nur für aktive Stellen mit beantwortetem Fragebogen
  const searchableJobs = jobs.filter((j) => j.isActive && answered.includes(j.jobType))
  const currentJob = searchableJobs.find((j) => j.id === jobId) ?? searchableJobs[0]

  async function reloadMatches() {
    try {
      setMatches((await getMatches()) || [])
    } catch {
      setMatches([])
    }
  }

  // Neue Matches der Gegenseite beim Wechseln der Seite mitnehmen; „Matches“ lädt selbst
  function navigate(next) {
    setView(next)
    if (next !== 'matches') reloadMatches()
    if (next === 'jobs') getJobs().then((result) => setJobs(result || [])).catch(() => {})
  }

  function openMailLink(route) {
    clearHashRoute()
    if (route.page === 'matches') {
      openMatchesNext.current = true
      return
    }
    setMailLink(route)
    setView(route.page === 'email-bestaetigen' ? 'confirm-email' : 'reset-password')
  }

  async function loadUserData(authedUser) {
    // Die API liefert bei neuen Konten eine leere Antwort statt eines Fehlers
    const saved = (await loadProfile()) || null
    setProfile(saved)

    const types = ((await getMyQuestionnaires()) || []).map((q) => q.jobType)
    setAnswered(types)
    if (types.length > 0) setJobType(types[0])

    const company = authedUser.role === 'Company'
    const ownJobs = company ? (await getJobs()) || [] : []
    setJobs(ownJobs)

    // Ohne Profil gibt es keine Vorschläge, deshalb kommt es zuerst
    if (!saved) setView('profile-form')
    else if (company) setView(ownJobs.some((j) => j.isActive && types.includes(j.jobType)) ? 'swipe' : 'jobs')
    else setView(types.length > 0 ? 'swipe' : 'questionnaire-select')

    await reloadMatches()
    if (openMatchesNext.current && saved) setView('matches')
    openMatchesNext.current = false
  }

  useEffect(() => {
    async function restoreSession() {
      // Links aus E-Mails gehen vor der letzten Sitzung
      const route = initialRoute
      if (route) openMailLink(route)

      try {
        const me = await tryRestoreSession()

        if (!me) {
          if (!route || route.page === 'matches') setView('auth')
          return
        }

        const restored = normalizeUser(me)
        setUser(restored)
        if (route && route.page !== 'matches') return

        try {
          await loadUserData(restored)
        } catch {
          setView('profile-form')
        }
      } catch {
        setUser(null)
        setProfile(null)
        setJobType(null)
        setView('auth')
      } finally {
        setLoading(false)
      }
    }

    restoreSession()
    // Nur einmal beim Start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Im Test-Postfach angeklickte Links ändern nur den Teil nach „#“, die Seite lädt dabei nicht neu
  useEffect(() => {
    function onHashChange() {
      const route = readHashRoute()
      if (!route) return
      openMailLink(route)
      if (route.page === 'matches') {
        if (user) { openMatchesNext.current = false; reloadMatches(); setView('matches') }
        else setView('auth')
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [user])

  async function onAuthenticated(authedUser) {
    const normalized = normalizeUser(authedUser)
    setUser(normalized)

    try {
      // Die Anmeldung liefert keine Namen und Einstellungen
      const me = normalizeUser(await getMe())
      if (me) setUser(me)
      await loadUserData(me ?? normalized)
    } catch {
      setView('profile-form')
    }
  }

  async function onSubmitProfile(formData) {
    setSaveError(null)

    try {
      const saved = await saveProfile(formData)
      setProfile(saved)
      setView('profile-card')
    } catch {
      setSaveError('Profil konnte nicht gespeichert werden.')
      setProfile(formData)
      setView('profile-card')
    }
  }

  // Gibt das Ergebnis zurück, damit die Swipe-Ansicht ein Match direkt anzeigen kann
  async function onInterest(card, positive) {
    try {
      const result = await setInterest(card.jobId, card.userId, positive)

      if (result.matched) await reloadMatches()

      return result
    } catch (err) {
      setSaveError(err.message || 'Deine Bewertung konnte nicht gespeichert werden. Versuche es erneut.')
      return null
    }
  }

  function clearSession() {
    setUser(null)
    setProfile(null)
    setJobType(null)
    setAnswered([])
    setJobs([])
    setJobId(null)
    setMatches([])
    setView('auth')
  }

  async function onLogout() {
    try {
      await apiLogout()
    } finally {
      clearSession()
    }
  }

  // Nach Bestätigung oder neuem Passwort: falls noch jemand angemeldet ist, sauber neu beginnen
  async function toLogin() {
    setMailLink(null)
    if (user) await onLogout().catch(() => {})
    else setView('auth')
  }

  function goHome() {
    if (isCompany) setView(searchableJobs.length > 0 ? 'swipe' : 'jobs')
    else setView(jobType ? 'swipe' : 'questionnaire-select')
  }

  function onJobSaved(saved) {
    setJobs((previous) => previous.some((j) => j.id === saved.id)
      ? previous.map((j) => (j.id === saved.id ? saved : j))
      : [saved, ...previous])
    setEditingJob(null)
    if (saved.hasQuestionnaire) {
      setView('jobs')
    } else {
      setJobType(saved.jobType)
      setView('questionnaire')
    }
  }

  if (loading) {
    return (
      <div aria-busy="true" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-secondary)', fontSize: 'var(--text-base)' }}>
        JobMatch wird geladen …
      </div>
    )
  }

  // Rechtsseiten sind auch ohne Login erreichbar
  const showNav = Boolean(user) && !PUBLIC_VIEWS.includes(view)
  const openMailbox = HAS_DEV_MAILBOX ? () => { setReturnView(view); setView('mailbox') } : undefined

  function showLegal(page) {
    if (!view.startsWith('legal-')) setReturnView(view)
    setView(`legal-${page}`)
  }

  return (
    <>
      {showNav && (
        <Navbar
          view={view}
          setView={navigate}
          newMatches={matches.filter((m) => m.isNew).length}
          isCompany={isCompany}
          onAccount={() => setView('account')}
          userName={profile?.name || [user?.firstName, user?.lastName].filter(Boolean).join(' ')}
          onLogout={onLogout}
          onHome={() => { goHome(); reloadMatches() }}
          onQuestions={() => setView(jobType ? 'questionnaire-overview' : 'questionnaire-select')}
        />
      )}

      {view === 'auth' && (
        <AuthForm
          onAuthenticated={onAuthenticated}
          onUnconfirmed={(email) => { setPendingEmail(email); setView('check-email') }}
          onForgotPassword={(email) => { setPendingEmail(email); setView('forgot-password') }}
        />
      )}

      {view === 'check-email' && (
        <CheckEmail email={pendingEmail} onOpenMailbox={openMailbox} onBack={() => setView('auth')} />
      )}

      {view === 'forgot-password' && (
        <ForgotPassword initialEmail={pendingEmail} onOpenMailbox={openMailbox} onBack={() => setView('auth')} />
      )}

      {view === 'confirm-email' && mailLink && (
        <ConfirmEmail key={mailLink.token} userId={mailLink.userId} token={mailLink.token} onContinue={toLogin} />
      )}

      {view === 'reset-password' && mailLink && (
        <ResetPassword key={mailLink.token} userId={mailLink.userId} token={mailLink.token} onContinue={toLogin} />
      )}

      {view === 'mailbox' && <DevMailbox onBack={() => setView(returnView)} />}

      {view === 'account' && user && (
        <AccountPage
          user={user}
          matchCount={matches.length}
          onDeleted={clearSession}
          onSettingsSaved={(settings) => setUser((previous) => ({ ...previous, ...settings }))}
          onOpenMailbox={openMailbox}
        />
      )}

      {view === 'jobs' && isCompany && (
        <Jobs
          jobs={jobs}
          onCreate={() => { setEditingJob(null); setView('job-form') }}
          onEdit={(job) => { setEditingJob(job); setView('job-form') }}
          onChanged={(saved) => setJobs((previous) => previous.map((j) => (j.id === saved.id ? saved : j)))}
          onAnswer={(job) => { setJobType(job.jobType); setView('questionnaire') }}
        />
      )}

      {view === 'job-form' && isCompany && (
        <JobForm job={editingJob} onSaved={onJobSaved} onCancel={() => setView('jobs')} />
      )}

      {view.startsWith('legal-') && (
        <LegalPage
          page={view.slice('legal-'.length)}
          onBack={() => setView(user ? returnView : 'auth')}
        />
      )}

      {(view === 'profile-form' || (view === 'profile-card' && !profile)) && (
        <ProfileForm
          role={user?.role}
          onSubmit={onSubmitProfile}
          initialValues={profile}
        />
      )}

      {view === 'profile-card' && (
        <ProfileCard
          role={user?.role}
          profile={profile}
          onContinue={goHome}
          onEdit={() => setView('profile-form')}
        />
      )}

      {view === 'questionnaire-select' && (
        <JobTypeSelect
          role={user?.role}
          answered={answered}
          current={jobType}
          onContinue={(selectedJobType) => {
            setJobType(selectedJobType)
            setView(answered.includes(selectedJobType) ? 'questionnaire-overview' : 'questionnaire')
          }}
        />
      )}

      {view === 'questionnaire' && jobType && (
        <QuestionnairePage
          role={user?.role}
          jobType={jobType}
          onSaved={async (savedJobType) => {
            setJobType(savedJobType)
            setAnswered((previous) => previous.includes(savedJobType) ? previous : [...previous, savedJobType])
            await reloadMatches()

            if (!isCompany) {
              setView('swipe')
              return
            }
            setJobs((previous) => previous.map((j) => (j.jobType === savedJobType ? { ...j, hasQuestionnaire: true } : j)))
            const job = jobs.find((j) => j.isActive && j.jobType === savedJobType)
            if (job) setJobId(job.id)
            setView(job ? 'swipe' : 'jobs')
          }}
        />
      )}

      {view === 'questionnaire-overview' && jobType && (
        <QuestionnaireOverview
          role={user?.role}
          jobType={jobType}
          onEdit={() => setView('questionnaire')}
          onBack={goHome}
          onMirror={() => setView('mirror')}
          onChangeType={() => setView('questionnaire-select')}
        />
      )}

      {view === 'mirror' && jobType && (
        <MirrorQuestions
          role={user?.role}
          jobType={jobType}
          onBack={() => setView('questionnaire-overview')}
        />
      )}

      {view === 'compare' && comparing && (
        <MatchComparison match={comparing} onBack={() => setView('matches')} />
      )}

      {view === 'swipe' && (isCompany ? currentJob : jobType) && (
        <SwipeScreen
          key={isCompany ? currentJob.id : jobType}
          role={user?.role}
          jobType={jobType}
          job={isCompany ? currentJob : undefined}
          choices={isCompany
            ? searchableJobs.map((j) => ({ value: j.id, label: j.title }))
            : answered.map((type) => ({ value: type, label: type }))}
          onChoose={(value) => (isCompany ? setJobId(Number(value)) : setJobType(value))}
          onBlocked={reloadMatches}
          onInterest={onInterest}
          onShowMatches={() => setView('matches')}
        />
      )}

      {view === 'matches' && (
        <Matches
          refreshKey={matches.length}
          onSeen={() => setMatches((previous) => previous.map((m) => ({ ...m, isNew: false })))}
          onBlocked={reloadMatches}
          onCompare={(match) => {
            setComparing(match)
            setView('compare')
          }}
        />
      )}

      <Footer onShowLegal={showLegal} />

      {saveError && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            background: 'var(--color-danger-bg)',
            color: 'var(--color-danger-text)',
            padding: '8px 8px 8px 16px',
            borderRadius: 'var(--radius)',
            fontSize: 'var(--text-sm)',
            border: '1px solid var(--color-danger)',
            maxWidth: '90%',
            zIndex: 30,
          }}
        >
          {saveError}
          <button
            type="button"
            onClick={() => setSaveError(null)}
            style={{
              border: 'none',
              background: 'transparent',
              color: 'inherit',
              fontSize: 'var(--text-sm)',
              fontWeight: '600',
              padding: '6px 8px',
            }}
          >
            Schließen
          </button>
        </div>
      )}
    </>
  )
}
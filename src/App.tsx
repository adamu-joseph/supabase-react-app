import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import About from './components/About'
import Account from './components/Account'
import AppShell, { type AppView } from './components/AppShell'
import Auth from './components/Auth'
import Dashboard from './components/Dashboard'
import NewPrediction from './components/NewPrediction'
import PredictionHistory from './components/PredictionHistory'
import PredictionResultView from './components/PredictionResultView'
import Profile from './components/Profile'
import { clearAllLocalData } from './profileCache'
import { supabase } from './supabaseClient'
import type {
  NormalizedPredictionResult,
  PredictionHistoryRecord,
  StudentPredictionInput,
} from './types/prediction'
import { resolveLetterGrade } from './utils/grade'
import { reportError } from './utils/reportError'
import './App.css'

const VIEW_PATHS: Record<Exclude<AppView, 'result'>, string> = {
  dashboard: '/',
  predict: '/predict',
  history: '/history',
  profile: '/profile',
  account: '/account',
  about: '/about',
}

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  predict: 'New Prediction',
  result: 'Prediction Results',
  history: 'Prediction History',
  profile: 'Profile',
  account: 'Account Settings',
  about: 'About',
}

function isNavView(value: unknown): value is Exclude<AppView, 'result'> {
  return (
    value === 'dashboard' ||
    value === 'predict' ||
    value === 'history' ||
    value === 'profile' ||
    value === 'account' ||
    value === 'about'
  )
}

function readViewFromLocation(): Exclude<AppView, 'result'> {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  if (path === '/predict') return 'predict'
  if (path === '/history') return 'history'
  if (path === '/profile') return 'profile'
  if (path === '/account') return 'account'
  if (path === '/about') return 'about'

  const state = window.history.state as { appView?: unknown } | null
  if (isNavView(state?.appView)) return state.appView
  return 'dashboard'
}

interface ActivePredictionView {
  input: StudentPredictionInput
  result: NormalizedPredictionResult
  saveWarning: string | null
  fromHistory: boolean
}

function recordToActivePrediction(
  record: PredictionHistoryRecord
): ActivePredictionView {
  const reservedKeys = new Set([
    'predicted_exam_score',
    'predicted_score',
    'prediction',
    'score',
    'predicted_grade',
    'grade',
    'classification',
  ])
  const additionalFields: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(record.raw_response ?? {})) {
    if (reservedKeys.has(key)) continue
    if (
      typeof value === 'string' ||
      (typeof value === 'number' && Number.isFinite(value)) ||
      typeof value === 'boolean'
    ) {
      additionalFields[key] = value
    }
  }

  const rawModelVersion =
    additionalFields.model_version ?? additionalFields.modelVersion

  return {
    input: record.input_data,
    result: {
      predictedScore: record.predicted_score,
      predictedGrade: resolveLetterGrade(
        record.predicted_grade,
        record.predicted_score
      ),
      modelVersion:
        typeof rawModelVersion === 'string' ? rawModelVersion : null,
      additionalFields,
      rawResponse: record.raw_response ?? {},
      receivedAt: record.created_at,
      endpoint: record.api_endpoint,
    },
    saveWarning: null,
    fromHistory: true,
  }
}

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [view, setView] = useState<AppView>(readViewFromLocation)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const [profileNotice, setProfileNotice] = useState('')
  const [activeResult, setActiveResult] = useState<ActivePredictionView | null>(null)

  const navigateToView = useCallback(
    (nextView: Exclude<AppView, 'result'>) => {
      if (nextView !== 'profile') {
        setProfileNotice('')
      }
      const nextPath = VIEW_PATHS[nextView]
      if (window.location.pathname !== nextPath || view !== nextView) {
        window.history.pushState(
          { ...(window.history.state ?? {}), appView: nextView },
          '',
          nextPath
        )
      }
      setView(nextView)
    },
    [view]
  )

  const handleProfileSaved = useCallback(
    (message: string) => {
      setProfileNotice(message)
      navigateToView('profile')
    },
    [navigateToView]
  )

  const dismissProfileNotice = useCallback(() => setProfileNotice(''), [])

  const handlePredictionComplete = useCallback(
    (payload: {
      input: StudentPredictionInput
      result: NormalizedPredictionResult
      saveWarning: string | null
    }) => {
      setActiveResult({ ...payload, fromHistory: false })
      window.history.pushState(
        { ...(window.history.state ?? {}), appView: 'result' },
        '',
        '/predict'
      )
      setView('result')
    },
    []
  )

  const handleViewRecord = useCallback((record: PredictionHistoryRecord) => {
    setActiveResult(recordToActivePrediction(record))
    window.history.pushState(
      { ...(window.history.state ?? {}), appView: 'result' },
      '',
      '/history'
    )
    setView('result')
  }, [])

  useEffect(() => {
    const initialView = readViewFromLocation()
    const currentState = window.history.state as Record<string, unknown> | null
    window.history.replaceState(
      { ...(currentState ?? {}), appView: initialView },
      '',
      window.location.pathname + window.location.search + window.location.hash
    )

    const handlePopState = () => {
      const nextView = readViewFromLocation()
      setView(nextView)
      if (nextView !== 'profile') setProfileNotice('')
    }

    window.addEventListener('popstate', handlePopState)

    let active = true

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return
        if (error) reportError('Loading saved session failed', error)
        setUser(data.session?.user ?? null)
        setAuthReady(true)
      })
      .catch((error: unknown) => {
        if (!active) return
        reportError('Loading saved session failed', error)
        setAuthReady(true)
      })

    if (navigator.onLine) {
      supabase.auth.getUser().then(({ data, error }) => {
        if (!active) return
        if (error) {
          reportError('Refreshing authenticated user failed', error)
          return
        }
        setUser(data.user)
      }).catch((error: unknown) => {
        if (active) reportError('Refreshing authenticated user failed', error)
      })
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      setAuthReady(true)
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      if (event === 'SIGNED_OUT') {
        setPasswordRecovery(false)
        setProfileNotice('')
        setActiveResult(null)
        setView('dashboard')
        window.history.replaceState(
          { ...(window.history.state ?? {}), appView: 'dashboard' },
          '',
          '/'
        )
        void clearAllLocalData().catch((error: unknown) => {
          reportError('Clearing local profile data after sign out failed', error)
        })
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const signOut = async () => {
    await clearAllLocalData()
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) {
      reportError('Signing out failed', error)
      throw new Error('Sign out failed.')
    }
    setUser(null)
    setPasswordRecovery(false)
    setActiveResult(null)
  }

  if (!authReady) {
    return (
      <main className="screen-shell">
        <section className="screen-card loading-card" aria-live="polite">
          <span className="loading-spinner" aria-hidden="true" />
          <p className="loading-label">Checking your session...</p>
        </section>
      </main>
    )
  }

  if (passwordRecovery && user) {
    return (
      <Auth
        key="password-recovery"
        initialMode="updatePassword"
        onPasswordUpdated={() => setPasswordRecovery(false)}
      />
    )
  }

  if (!user) {
    return <Auth />
  }

  const userLabel = user.email?.split('@')[0] ?? 'Account'

  return (
    <AppShell
      activeView={view}
      pageTitle={VIEW_TITLES[view]}
      userLabel={userLabel}
      userEmail={user.email}
      onNavigate={navigateToView}
      onSignOut={signOut}
    >
      {view === 'dashboard' && (
        <Dashboard
          user={user}
          onNewPrediction={() => navigateToView('predict')}
          onViewHistory={() => navigateToView('history')}
          onViewRecord={handleViewRecord}
          onViewProfile={() => navigateToView('profile')}
          onCompleteProfile={() => navigateToView('account')}
        />
      )}

      {view === 'predict' && (
        <NewPrediction
          user={user}
          onPredictionComplete={handlePredictionComplete}
          onCancel={() => navigateToView('dashboard')}
        />
      )}

      {view === 'result' && activeResult && (
        <PredictionResultView
          input={activeResult.input}
          result={activeResult.result}
          saveWarning={activeResult.saveWarning}
          fromHistory={activeResult.fromHistory}
          onNewPrediction={() => navigateToView('predict')}
          onBackToDashboard={() => navigateToView('dashboard')}
          onBackToHistory={() => navigateToView('history')}
        />
      )}

      {view === 'result' && !activeResult && (
        <div className="panel panel-narrow">
          <h1 className="page-title">No prediction selected</h1>
          <p className="screen-description">
            Start a new prediction or select a record from your prediction
            history.
          </p>
          <div className="inline-actions">
            <button
              type="button"
              className="button"
              onClick={() => navigateToView('predict')}
            >
              New Prediction
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => navigateToView('history')}
            >
              Prediction History
            </button>
          </div>
        </div>
      )}

      {view === 'history' && (
        <PredictionHistory
          user={user}
          onViewRecord={handleViewRecord}
          onNewPrediction={() => navigateToView('predict')}
        />
      )}

      {view === 'profile' && (
        <Profile
          user={user}
          onEdit={() => navigateToView('account')}
          onBackToDashboard={() => navigateToView('dashboard')}
          onSignOut={signOut}
          notice={profileNotice}
          onNoticeDismiss={dismissProfileNotice}
        />
      )}

      {view === 'account' && (
        <Account
          user={user}
          onSignOut={signOut}
          onProfileSaved={handleProfileSaved}
          onViewProfile={() => navigateToView('profile')}
        />
      )}

      {view === 'about' && <About />}
    </AppShell>
  )
}

export default App

import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import Account from './components/Account'
import Auth from './components/Auth'
import Dashboard from './components/Dashboard'
import Profile from './components/Profile'
import { clearAllLocalData } from './profileCache'
import { supabase } from './supabaseClient'
import './App.css'

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [view, setView] = useState<'dashboard' | 'profile' | 'account'>('dashboard')
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const [profileNotice, setProfileNotice] = useState('')

  const handleProfileSaved = useCallback((message: string) => {
    setProfileNotice(message)
    setView('profile')
  }, [])
  const dismissProfileNotice = useCallback(() => setProfileNotice(''), [])
  const goToDashboard = useCallback(() => {
    setProfileNotice('')
    setView('dashboard')
  }, [])
  const editProfile = useCallback(() => {
    setProfileNotice('')
    setView('account')
  }, [])

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setUser(data.session?.user ?? null)
      setAuthReady(true)
    })

    if (navigator.onLine) {
      supabase.auth.getUser().then(({ data, error }) => {
        if (!active) return
        if (!error) setUser(data.user)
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
        setView('dashboard')
        void clearAllLocalData()
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const signOut = async () => {
    await clearAllLocalData()
    await supabase.auth.signOut({ scope: 'local' })
    setUser(null)
    setPasswordRecovery(false)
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

  if (view === 'dashboard') {
    return (
      <Dashboard
        user={user}
        onViewProfile={() => setView('profile')}
        onCompleteProfile={() => setView('account')}
      />
    )
  }

  if (view === 'profile') {
    return (
      <Profile
        user={user}
        onEdit={editProfile}
        onBackToDashboard={goToDashboard}
        onSignOut={signOut}
        notice={profileNotice}
        onNoticeDismiss={dismissProfileNotice}
      />
    )
  }

  return (
    <Account
      user={user}
      onSignOut={signOut}
      onProfileSaved={handleProfileSaved}
      onViewProfile={() => setView('profile')}
    />
  )
}

export default App

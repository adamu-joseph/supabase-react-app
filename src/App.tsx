import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import Avatar from './components/Avatar'
import Auth from './components/Auth'
import CompleteProfile from './components/CompleteProfile'
import {
  clearAllLocalData,
  loadProfileForUser,
  type ProfileLoadResult,
} from './profileCache'
import { supabase } from './supabaseClient'
import './App.css'

function LoadingScreen({ message }: { message: string }) {
  return (
    <main className="screen-shell">
      <section className="screen-card loading-card" aria-live="polite">
        <span className="loading-spinner" aria-hidden="true" />
        <p className="loading-label">{message}</p>
      </section>
    </main>
  )
}

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [profileState, setProfileState] = useState<ProfileLoadResult | null>(null)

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
      if (event === 'SIGNED_OUT') {
        setProfileState(null)
        void clearAllLocalData()
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!user) {
      setProfileState(null)
      return
    }

    let cancelled = false
    setProfileState(null)

    loadProfileForUser(user.id).then((result) => {
      if (!cancelled) setProfileState(result)
    })

    return () => {
      cancelled = true
    }
  }, [user])

  const signOut = async () => {
    await clearAllLocalData()
    await supabase.auth.signOut({ scope: 'local' })
    setProfileState(null)
    setUser(null)
  }

  if (!authReady) {
    return <LoadingScreen message="Checking your session..." />
  }

  if (!user) {
    return <Auth />
  }

  if (!profileState) {
    return <LoadingScreen message="Loading your profile..." />
  }

  if (profileState.status === 'needs-registration') {
    return (
      <CompleteProfile
        userId={user.id}
        onComplete={(profile) =>
          setProfileState({ status: 'ready', profile, stale: false })
        }
      />
    )
  }

  if (profileState.status === 'offline-empty') {
    return (
      <main className="screen-shell">
        <section className="screen-card" aria-labelledby="offline-title">
          <div className="brand-lockup" aria-label="Student Portal">
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
            <span>STUDENT PORTAL</span>
          </div>
          <p className="screen-kicker">Connection needed</p>
          <h1 id="offline-title" className="screen-title">
            You’re offline
          </h1>
          <p className="screen-description">
            Reconnect to the internet once to finish setting up your profile.
            You can sign out in the meantime.
          </p>
          <button className="button block" type="button" onClick={signOut}>
            Sign out
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className="screen-shell">
      <section className="screen-card" aria-labelledby="signed-in-title">
        <div className="brand-lockup" aria-label="Student Portal">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>STUDENT PORTAL</span>
        </div>
        <p className="screen-kicker">Your account</p>
        <h1 id="signed-in-title" className="screen-title">
          Welcome, {profileState.profile.full_name}
        </h1>
        <Avatar
          profile={profileState.profile}
          onProfileUpdated={(profile) =>
            setProfileState({ status: 'ready', profile, stale: false })
          }
        />
        <div className="account-details">
          <span className="account-detail-label">Username</span>
          <span className="account-detail-value">
            @{profileState.profile.username}
          </span>
          <span className="account-detail-label">Email</span>
          <span className="account-detail-value">{user.email}</span>
        </div>
        {profileState.stale && (
          <p className="auth-message" role="status">
            Offline mode — showing your saved profile.
          </p>
        )}
        {!profileState.stale && (
          <p className="status-pill" role="status">
            Signed in
          </p>
        )}
        <button className="button block" type="button" onClick={signOut}>
          Sign out
        </button>
      </section>
    </main>
  )
}

export default App

import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import Auth from './components/auth'
import CompleteProfile from './components/CompleteProfile'
import {
  clearAllLocalData,
  loadProfileForUser,
  type ProfileLoadResult,
} from './profileCache'
import { supabase } from './supabaseClient'
import './App.css'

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
    return <p>Loading...</p>
  }

  if (!user) {
    return <Auth />
  }

  if (!profileState) {
    return <p>Loading profile...</p>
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
      <main className="auth-container" id="center">
        <section className="auth-card">
          <h1 className="header">You're offline</h1>
          <p className="description">
            Reconnect once to finish registration and cache your profile.
          </p>
          <button className="button block" type="button" onClick={signOut}>
            Sign out
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className="auth-container" id="center">
      <section className="auth-card" aria-labelledby="signed-in-title">
        <h1 id="signed-in-title" className="header">
          Welcome, {profileState.profile.full_name}
        </h1>
        <p className="description">
          @{profileState.profile.username} · {user.email}
        </p>
        {profileState.stale && (
          <p className="description">Offline mode — showing cached profile.</p>
        )}
        <button className="button block" type="button" onClick={signOut}>
          Sign out
        </button>
      </section>
    </main>
  )
}

export default App

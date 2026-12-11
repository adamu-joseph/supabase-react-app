import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import Account from './components/Account'
import Auth from './components/Auth'
import Profile from './components/Profile'
import { clearAllLocalData } from './profileCache'
import { supabase } from './supabaseClient'
import './App.css'

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [view, setView] = useState<'profile' | 'account'>('profile')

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

  if (!user) {
    return <Auth />
  }

  if (view === 'profile') {
    return (
      <Profile
        user={user}
        onEdit={() => setView('account')}
        onSignOut={signOut}
      />
    )
  }

  return (
    <Account
      user={user}
      onSignOut={signOut}
      onViewProfile={() => setView('profile')}
    />
  )
}

export default App

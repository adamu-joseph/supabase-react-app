import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import Auth from './components/auth'
import { supabase } from './supabaseClient'
import './App.css'

function App() {
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  if (!user) {
    return <Auth />
  }

  return (
    <main className="auth-container" id="center">
      <section className="auth-card" aria-labelledby="signed-in-title">
        <h1 id="signed-in-title" className="header">
          You're signed in
        </h1>
        <p className="description">{user.email}</p>
        <button className="button block" type="button" onClick={signOut}>
          Sign out
        </button>
      </section>
    </main>
  )
}

export default App

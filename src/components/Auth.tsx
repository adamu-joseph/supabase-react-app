import { useState, type FormEvent } from 'react'
import { supabase } from '../supabaseClient'

export default function Auth() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    setError('')

    const { error: signInError } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    })

    if (signInError) {
      setError(signInError.message)
    } else {
      setMessage('Check your email for the login link!')
      setEmail('')
    }

    setLoading(false)
  }

  return (
    <main className="auth-container" id="center">
      <section className="auth-card" aria-labelledby="auth-title">
        <h1 id="auth-title" className="header">
          Supabase + React
        </h1>
        <p className="description">
          Sign in with a magic link sent to your email.
        </p>

        <form className="auth-form" onSubmit={handleLogin}>
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            className="inputField"
            type="email"
            name="email"
            placeholder="you@example.com"
            value={email}
            required
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
          />

          {error && (
            <p className="auth-message auth-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}

          <button className="button block" type="submit" disabled={loading}>
            {loading ? 'Sending link...' : 'Send magic link'}
          </button>
        </form>
      </section>
    </main>
  )
}
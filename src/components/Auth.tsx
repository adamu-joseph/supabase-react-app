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
    <main className="screen-shell">
      <section className="screen-card" aria-labelledby="auth-title">
        <div className="brand-lockup" aria-label="Student Portal">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>STUDENT PORTAL</span>
        </div>
        <p className="screen-kicker">Welcome back</p>
        <h1 id="auth-title" className="screen-title">
          Sign in to your account
        </h1>
        <p className="screen-description">
          Enter your email and we’ll send you a secure sign-in link. No password
          needed.
        </p>

        <form className="auth-form" onSubmit={handleLogin}>
          <label className="field-label" htmlFor="email">
            Email address
          </label>
          <input
            id="email"
            className="inputField"
            type="email"
            name="email"
            placeholder="name@example.com"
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
        <p className="screen-footer">
          Secure, password-free access to your student account.
        </p>
      </section>
    </main>
  )
}
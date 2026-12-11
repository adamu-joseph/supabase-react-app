import { useState, type FormEvent } from 'react'
import { supabase } from '../supabaseClient'

export default function Auth() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage('')
    setError('')

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

        if (signInError) setError(signInError.message)
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })

        if (signUpError) {
          setError(signUpError.message)
        } else if (!data.session) {
          setMessage(
            'Signup successful. Check your email and confirm your account. You’ll then be taken to complete your profile.'
          )
          setPassword('')
          setConfirmPassword('')
        }
      }
    } catch (submitError: unknown) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Unable to continue. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const switchMode = () => {
    setMode((currentMode) => currentMode === 'signin' ? 'signup' : 'signin')
    setMessage('')
    setError('')
    setPassword('')
    setConfirmPassword('')
  }

  const isSignup = mode === 'signup'

  return (
    <main className="screen-shell">
      <section className="screen-card" aria-labelledby="auth-title">
        <div className="brand-lockup" aria-label="Student Portal">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>STUDENT PORTAL</span>
        </div>
        <p className="screen-kicker">{isSignup ? 'Get started' : 'Welcome back'}</p>
        <h1 id="auth-title" className="screen-title">
          {isSignup ? 'Create your account' : 'Sign in to your account'}
        </h1>
        <p className="screen-description">
          {isSignup
            ? 'Create an account to get started.'
            : 'Enter your email and password.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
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
          
          <label className="field-label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            className="inputField"
            type="password"
            name="password"
            placeholder="Enter your password"
            value={password}
            required
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            onChange={(event) => setPassword(event.target.value)}
          />

          {isSignup && (
            <>
              <label className="field-label" htmlFor="confirm-password">
                Confirm password
              </label>
              <input
                id="confirm-password"
                className="inputField"
                type="password"
                name="confirm-password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                required
                autoComplete="new-password"
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </>
          )}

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
            {loading
              ? isSignup ? 'Creating account...' : 'Signing in...'
              : isSignup ? 'Sign up' : 'Sign in'}
          </button>
        </form>
        <p className="screen-footer" id="auth-mode-prompt">
          {isSignup ? 'Already have an account? ' : 'Don’t have an account? '}
          <button
            className="auth-mode-button"
            type="button"
            aria-describedby="auth-mode-prompt"
            onClick={switchMode}
          >
            {isSignup ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </section>
    </main>
  )
}
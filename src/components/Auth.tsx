import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../supabaseClient'
import { reportError } from '../utils/reportError'
import { useTimedMessage } from '../useTimedMessage'

type AuthMode = 'signin' | 'signup' | 'forgotPassword' | 'updatePassword'

function isAuthMode(value: unknown): value is AuthMode {
  return value === 'signin' ||
    value === 'signup' ||
    value === 'forgotPassword' ||
    value === 'updatePassword'
}

interface AuthProps {
  initialMode?: AuthMode
  onPasswordUpdated?: () => void
}

export default function Auth({
  initialMode = 'signin',
  onPasswordUpdated,
}: AuthProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useTimedMessage()
  const [error, setError] = useTimedMessage()

  useEffect(() => {
    window.history.replaceState(
      { ...(window.history.state ?? {}), authMode: initialMode },
      ''
    )

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as { authMode?: unknown } | null
      setMode(isAuthMode(state?.authMode) ? state.authMode : initialMode)
      setMessage('')
      setError('')
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [initialMode, setError, setMessage])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage('')
    setError('')

    if (
      (mode === 'signup' || mode === 'updatePassword') &&
      password !== confirmPassword
    ) {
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

        if (signInError) {
          reportError('Sign in failed', signInError)
          setError('We couldn’t sign you in. Check your email and password, then try again.')
        }
      } else if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })

        if (signUpError) {
          reportError('Account creation failed', signUpError)
          setError('We couldn’t create your account. Please check your details and try again.')
        } else if (!data.session) {
          setMessage(
            'Signup successful. Check your email and confirm your account. You’ll then be taken to complete your profile.'
          )
          setPassword('')
          setConfirmPassword('')
        }
      } else if (mode === 'forgotPassword') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo: window.location.origin }
        )

        if (resetError) {
          reportError('Password reset request failed', resetError)
          setError('We couldn’t send the reset link. Please try again shortly.')
        } else {
          setMessage(
            'If an account exists for this email, you’ll receive a password reset link shortly.'
          )
        }
      } else {
        const { error: updateError } = await supabase.auth.updateUser({
          password,
        })

        if (updateError) {
          reportError('Password update failed', updateError)
          setError('We couldn’t update your password. Please try again.')
        } else {
          onPasswordUpdated?.()
        }
      }
    } catch (submitError: unknown) {
      reportError('Authentication request failed', submitError)
      setError('Something went wrong. Please try again shortly.')
    } finally {
      setLoading(false)
    }
  }

  const switchMode = (nextMode: AuthMode) => {
    window.history.pushState(
      { ...(window.history.state ?? {}), authMode: nextMode },
      ''
    )
    setMode(nextMode)
    setMessage('')
    setError('')
    setPassword('')
    setConfirmPassword('')
  }

  const isSignup = mode === 'signup'
  const isForgotPassword = mode === 'forgotPassword'
  const isUpdatePassword = mode === 'updatePassword'
  const needsPassword = !isForgotPassword
  const needsEmail = !isUpdatePassword

  return (
    <main className="screen-shell">
      <section className="screen-card" aria-labelledby="auth-title">
        <div className="brand-lockup" aria-label="Superdb – Student Grade Prediction System">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>Superdb · Grade Prediction</span>
        </div>
        <p className="screen-kicker">
          {isSignup
            ? 'Get started'
            : isForgotPassword
              ? 'Account recovery'
              : isUpdatePassword
                ? 'Secure your account'
                : 'Welcome back'}
        </p>
        <h1 id="auth-title" className="screen-title">
          {isSignup
            ? 'Create your account'
            : isForgotPassword
              ? 'Reset your password'
              : isUpdatePassword
                ? 'Set a new password'
                : 'Sign in to your account'}
        </h1>
        <p className="screen-description">
          {isSignup
            ? 'Create an account to get started.'
            : isForgotPassword
              ? 'Enter your email and we’ll send you a secure password reset link.'
              : isUpdatePassword
                ? 'Choose a new password for your account.'
                : 'Enter your email and password.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {needsEmail && (
            <>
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
            </>
          )}

          {needsPassword && (
            <>
              <label className="field-label" htmlFor="password">
                {isUpdatePassword ? 'New password' : 'Password'}
              </label>
              <input
                id="password"
                className="inputField"
                type="password"
                name="password"
                placeholder={isUpdatePassword ? 'Enter a new password' : 'Enter your password'}
                value={password}
                required
                autoComplete={isSignup || isUpdatePassword ? 'new-password' : 'current-password'}
                onChange={(event) => setPassword(event.target.value)}
              />
            </>
          )}

          {(isSignup || isUpdatePassword) && (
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
              ? isSignup
                ? 'Creating account...'
                : isForgotPassword
                  ? 'Sending reset link...'
                  : isUpdatePassword
                    ? 'Updating password...'
                    : 'Signing in...'
              : isSignup
                ? 'Sign up'
                : isForgotPassword
                  ? 'Send reset link'
                  : isUpdatePassword
                    ? 'Update password'
                    : 'Sign in'}
          </button>
        </form>

        {mode === 'signin' && (
          <button
            className="auth-mode-button auth-forgot-button"
            type="button"
            onClick={() => switchMode('forgotPassword')}
          >
            Forgot password?
          </button>
        )}

        {!isUpdatePassword && (
          <p className="screen-footer">
            {isSignup
              ? 'Already have an account? '
              : isForgotPassword
                ? 'Remembered your password? '
                : 'Don’t have an account? '}
            <button
              className="auth-mode-button"
              type="button"
              onClick={() => switchMode(isSignup || isForgotPassword ? 'signin' : 'signup')}
            >
              {isSignup || isForgotPassword ? 'Sign in' : 'Sign up'}
            </button>
          </p>
        )}
      </section>
    </main>
  )
}
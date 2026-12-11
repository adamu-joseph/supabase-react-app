import { useEffect, useState, type SubmitEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import Avatar from './Avatar'
import CompleteProfile from './CompleteProfile'
import {
  loadProfileForUser,
  type CachedProfile,
  type ProfileLoadResult,
  writeCachedProfile,
} from '../profileCache'
import { supabase } from '../supabaseClient'
import { useTimedMessage } from '../useTimedMessage'

interface AccountProps {
  user: User
  onSignOut: () => Promise<void>
  onProfileSaved: (message: string) => void
  onViewProfile?: () => void
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

export default function Account({
  user,
  onSignOut,
  onProfileSaved,
  onViewProfile,
}: AccountProps) {
  const [profileState, setProfileState] = useState<ProfileLoadResult | null>(null)
  const [loadError, setLoadError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [website, setWebsite] = useState('')
  const [saving, setSaving] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [formError, setFormError] = useTimedMessage()

  useEffect(() => {
    let ignore = false
    setProfileState(null)
    setLoadError('')

    loadProfileForUser(user.id).then(
      (result) => {
        if (!ignore) setProfileState(result)
      },
      (error: unknown) => {
        if (!ignore) setLoadError(getErrorMessage(error))
      }
    )

    return () => {
      ignore = true
    }
  }, [user.id, retryCount])

  useEffect(() => {
    if (profileState?.status !== 'ready') return

    setUsername(profileState.profile.username)
    setFullName(profileState.profile.full_name)
    setWebsite(profileState.profile.website ?? '')
  }, [profileState])

  const handleProfileUpdated = (profile: CachedProfile) => {
    setProfileState({ status: 'ready', profile, stale: false })
  }

  const handleSave = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')

    if (profileState?.status !== 'ready' || profileState.stale) return

    const cleanUsername = username.trim()
    const cleanFullName = fullName.trim()
    if (cleanUsername.length < 3) {
      setFormError('Username must be at least 3 characters.')
      return
    }
    if (!cleanFullName) {
      setFormError('Full name is required.')
      return
    }

    setSaving(true)
    let savedMessage = ''
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          username: cleanUsername,
          full_name: cleanFullName,
          website: website.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id)
        .select('id, username, full_name, website, avatar_url, updated_at')
        .single()

      if (error) {
        setFormError(
          error.code === '23505'
            ? 'That username is already taken. Try another.'
            : error.message
        )
        return
      }

      handleProfileUpdated(data)
      try {
        await writeCachedProfile(data)
        savedMessage = 'Your profile has been saved.'
      } catch (cacheError: unknown) {
        savedMessage =
          `Your profile was saved, but could not be cached for offline use: ${getErrorMessage(cacheError)}`
      }
    } catch (error: unknown) {
      setFormError(`Could not save your profile: ${getErrorMessage(error)}`)
    } finally {
      setSaving(false)
    }

    if (savedMessage) onProfileSaved(savedMessage)
  }

  const handleSignOut = async () => {
    setFormError('')
    setSigningOut(true)
    try {
      await onSignOut()
    } catch (error: unknown) {
      setFormError(`Could not sign out: ${getErrorMessage(error)}`)
      setSigningOut(false)
    }
  }

  if (loadError) {
    return (
      <main className="screen-shell">
        <section className="screen-card" aria-labelledby="account-error-title">
          <div className="brand-lockup" aria-label="Student Portal">
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
            <span>STUDENT PORTAL</span>
          </div>
          <p className="screen-kicker">Account</p>
          <h1 id="account-error-title" className="screen-title">
            Could not load your profile
          </h1>
          <p className="screen-description">{loadError}</p>
          <button
            className="button block"
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
          <button
            className="text-button"
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
          >
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </section>
      </main>
    )
  }

  if (!profileState) {
    return (
      <main className="screen-shell">
        <section className="screen-card loading-card" aria-live="polite">
          <span className="loading-spinner" aria-hidden="true" />
          <p className="loading-label">Loading your account...</p>
        </section>
      </main>
    )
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
            Reconnect once to load your profile. You can sign out in the
            meantime.
          </p>
          {formError && (
            <p className="auth-message auth-error" role="alert">
              {formError}
            </p>
          )}
          <button
            className="button block"
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
          >
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className="screen-shell">
      <section className="screen-card" aria-labelledby="account-title">
        <div className="brand-lockup" aria-label="Student Portal">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>STUDENT PORTAL</span>
        </div>
        <p className="screen-kicker">Your account</p>
        <h1 id="account-title" className="screen-title">
          {profileState.profile.full_name}
        </h1>
        <Avatar
          profile={profileState.profile}
          disabled={profileState.stale}
          onProfileUpdated={handleProfileUpdated}
        />
        <div className="account-details">
          <span className="account-detail-label">Email</span>
          <span className="account-detail-value">{user.email}</span>
        </div>
        {profileState.stale && (
          <p className="auth-message" role="status">
            Offline mode — showing your saved profile. Reconnect to edit it.
          </p>
        )}
        <form className="account-form" onSubmit={handleSave}>
          <label className="field-label" htmlFor="account-username">
            Username
          </label>
          <input
            id="account-username"
            className="inputField"
            type="text"
            autoComplete="username"
            minLength={3}
            required
            value={username}
            disabled={saving || profileState.stale}
            onChange={(event) => setUsername(event.target.value)}
          />
          <label className="field-label" htmlFor="account-full-name">
            Full name
          </label>
          <input
            id="account-full-name"
            className="inputField"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            disabled={saving || profileState.stale}
            onChange={(event) => setFullName(event.target.value)}
          />
          <label className="field-label" htmlFor="account-website">
            Website <span className="optional-note">(optional)</span>
          </label>
          <input
            id="account-website"
            className="inputField"
            type="url"
            autoComplete="url"
            placeholder="https://example.com"
            value={website}
            disabled={saving || profileState.stale}
            onChange={(event) => setWebsite(event.target.value)}
          />
          {formError && (
            <p className="auth-message auth-error" role="alert">
              {formError}
            </p>
          )}
          <button
            className="button block"
            type="submit"
            disabled={saving || profileState.stale}
          >
            {saving ? 'Saving changes...' : 'Save changes'}
          </button>
        </form>
        <p className="status-pill" role="status">
          {profileState.stale ? 'Saved profile' : 'Signed in'}
        </p>
        {onViewProfile && (
          <button
            className="text-button"
            type="button"
            onClick={onViewProfile}
          >
            Back to profile
          </button>
        )}
        <button
          className="text-button"
          type="button"
          disabled={signingOut}
          onClick={handleSignOut}
        >
          {signingOut ? 'Signing out...' : 'Sign out'}
        </button>
      </section>
    </main>
  )
}

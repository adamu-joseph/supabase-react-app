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
import { reportError } from '../utils/reportError'
import { useTimedMessage } from '../useTimedMessage'

interface AccountProps {
  user: User
  onSignOut: () => Promise<void>
  onProfileSaved: (message: string) => void
  onViewProfile?: () => void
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
        reportError('Loading account profile failed', error)
        if (!ignore) {
          setLoadError('We couldn’t load your profile. Check your connection and try again.')
        }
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
        reportError('Saving account profile failed', error)
        setFormError(
          error.code === '23505'
            ? 'That username is already taken. Try another.'
            : 'We couldn’t save your profile. Please try again.'
        )
        return
      }

      handleProfileUpdated(data)
      try {
        await writeCachedProfile(data)
        savedMessage = 'Your profile has been saved.'
      } catch (cacheError: unknown) {
        reportError('Caching account profile failed', cacheError)
        savedMessage = 'Your profile was saved, but offline access may be unavailable until you reconnect.'
      }
    } catch (error: unknown) {
      reportError('Saving account profile failed', error)
      setFormError('We couldn’t save your profile. Please try again.')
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
      reportError('Signing out failed', error)
      setFormError('We couldn’t sign you out. Please try again.')
      setSigningOut(false)
    }
  }

  if (loadError) {
    return (
      <div className="panel panel-narrow">
        <h1 className="page-title">Your profile is temporarily unavailable</h1>
        <p className="screen-description">{loadError}</p>
        <div className="inline-actions">
          <button
            className="button"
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
        </div>
      </div>
    )
  }

  if (!profileState) {
    return (
      <div className="panel panel-narrow">
        <div className="skeleton-stack" aria-live="polite">
          <div className="skeleton-line is-short" />
          <div className="skeleton-line is-tall" />
          <div className="skeleton-line" />
        </div>
      </div>
    )
  }

  if (profileState.status === 'needs-registration') {
    return (
      <CompleteProfile
        userId={user.id}
        onComplete={(profile, warning) => {
          setProfileState({ status: 'ready', profile, stale: false })
          if (warning) onProfileSaved(warning)
        }}
      />
    )
  }

  if (profileState.status === 'offline-empty') {
    return (
      <div className="panel panel-narrow">
        <p className="screen-kicker">Connection needed</p>
        <h1 className="page-title">You&apos;re offline</h1>
        <p className="screen-description">
          Reconnect once to load your profile. You can sign out in the meantime.
        </p>
        {formError && (
          <p className="auth-message auth-error" role="alert">
            {formError}
          </p>
        )}
        <button
          className="button button-secondary"
          type="button"
          disabled={signingOut}
          onClick={handleSignOut}
        >
          {signingOut ? 'Signing out...' : 'Sign out'}
        </button>
      </div>
    )
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div className="page-header-copy">
          <h1 className="page-title">Account Settings</h1>
          <p className="page-subtitle">
            Manage your profile photo, username, full name, and website.
          </p>
        </div>
        {onViewProfile && (
          <div className="page-header-actions">
            <button
              className="button button-secondary button-sm"
              type="button"
              onClick={onViewProfile}
            >
              View Profile
            </button>
          </div>
        )}
      </div>

      <section className="panel panel-narrow" aria-labelledby="account-title">
        <h2 id="account-title" className="panel-title">
          {profileState.profile.full_name}
        </h2>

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
          <p className="auth-message notice-warning" role="status">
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

          <div className="inline-actions">
            <button
              className="button"
              type="submit"
              disabled={saving || profileState.stale}
            >
              {saving ? 'Saving changes...' : 'Save changes'}
            </button>
            <button
              className="text-button"
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
            >
              {signingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

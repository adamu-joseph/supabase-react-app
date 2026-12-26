import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  loadProfileForUser,
  type ProfileLoadResult,
} from '../profileCache'
import { supabase } from '../supabaseClient'
import { reportError } from '../utils/reportError'
import { useTimedMessage } from '../useTimedMessage'

interface ProfileProps {
  user: User
  onEdit: () => void
  onBackToDashboard: () => void
  onSignOut: () => Promise<void>
  notice: string
  onNoticeDismiss: () => void
}

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || '?'
  )
}

export default function Profile({
  user,
  onEdit,
  onBackToDashboard,
  onSignOut,
  notice,
  onNoticeDismiss,
}: ProfileProps) {
  const [profileState, setProfileState] = useState<ProfileLoadResult | null>(null)
  const [loadError, setLoadError] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [avatarError, setAvatarError] = useTimedMessage()
  const [retryCount, setRetryCount] = useState(0)
  const [signingOut, setSigningOut] = useState(false)
  const [actionError, setActionError] = useTimedMessage()

  useEffect(() => {
    let ignore = false
    setProfileState(null)
    setLoadError('')

    loadProfileForUser(user.id).then(
      (result) => {
        if (!ignore) setProfileState(result)
      },
      (error: unknown) => {
        reportError('Loading profile failed', error)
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
    if (!notice || profileState?.status !== 'ready') return

    const timeoutId = window.setTimeout(onNoticeDismiss, 4000)
    return () => window.clearTimeout(timeoutId)
  }, [notice, profileState?.status, onNoticeDismiss])

  useEffect(() => {
    if (profileState?.status === 'needs-registration') onEdit()
  }, [profileState, onEdit])

  useEffect(() => {
    if (profileState?.status !== 'ready') return

    let cancelled = false
    let objectUrl: string | null = null
    const profile = profileState.profile
    setAvatarUrl(null)
    setAvatarError('')

    if (!profile.avatar_url) return

    if (/^https?:\/\//i.test(profile.avatar_url)) {
      setAvatarUrl(profile.avatar_url)
      return
    }

    if (!profile.avatar_url.startsWith(`${profile.id}/`)) {
      reportError(
        'Profile avatar path validation failed',
        new Error('Avatar path is not owned by this profile')
      )
      setAvatarError('Your profile picture couldn’t be loaded. You can update it in your account settings.')
      return
    }

    void supabase.storage
      .from('avatars')
      .download(profile.avatar_url)
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          reportError('Loading profile avatar failed', error)
          setAvatarError('Your profile picture couldn’t be loaded. You can update it in your account settings.')
          return
        }
        objectUrl = URL.createObjectURL(data)
        setAvatarUrl(objectUrl)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        reportError('Loading profile avatar failed', error)
        setAvatarError('Your profile picture couldn’t be loaded. You can update it in your account settings.')
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [profileState, setAvatarError])

  const handleSignOut = async () => {
    setActionError('')
    setSigningOut(true)
    try {
      await onSignOut()
    } catch (error: unknown) {
      reportError('Signing out from profile failed', error)
      setActionError('We couldn’t sign you out. Please try again.')
      setSigningOut(false)
    }
  }

  if (loadError) {
    return (
      <div className="panel panel-narrow">
        <h1 className="page-title">Your profile is temporarily unavailable</h1>
        <p className="screen-description">{loadError}</p>
        {actionError && (
          <p className="auth-message auth-error" role="alert">
            {actionError}
          </p>
        )}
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

  if (!profileState || profileState.status === 'needs-registration') {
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

  if (profileState.status === 'offline-empty') {
    return (
      <div className="panel panel-narrow">
        <p className="screen-kicker">Connection needed</p>
        <h1 className="page-title">You&apos;re offline</h1>
        <p className="screen-description">
          Reconnect once to load your saved profile.
        </p>
        {actionError && (
          <p className="auth-message auth-error" role="alert">
            {actionError}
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

  const profile = profileState.profile

  return (
    <div className="page-stack">
      <div className="page-header">
        <div className="page-header-copy">
          <h1 className="page-title">Profile</h1>
          <p className="page-subtitle">
            View your Superdb account details and profile information.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            className="button button-secondary button-sm"
            type="button"
            onClick={onBackToDashboard}
          >
            Dashboard
          </button>
          <button className="button button-sm" type="button" onClick={onEdit}>
            Edit profile
          </button>
        </div>
      </div>

      <section className="panel panel-narrow" aria-labelledby="profile-title">
        {actionError && (
          <p className="auth-message auth-error" role="alert">
            {actionError}
          </p>
        )}
        {notice && (
          <p className="auth-message" role="status">
            {notice}
          </p>
        )}

        <div className="profile-summary">
          <div className="profile-avatar">
            {avatarUrl ? (
              <img src={avatarUrl} alt={`${profile.full_name}'s profile`} />
            ) : (
              <span aria-label={`${profile.full_name}'s initials`}>
                {getInitials(profile.full_name)}
              </span>
            )}
          </div>
          <div>
            <h2 id="profile-title" className="panel-title">
              {profile.full_name}
            </h2>
            <p className="profile-username">@{profile.username}</p>
          </div>
        </div>

        {avatarError && (
          <p className="auth-message auth-error" role="alert">
            {avatarError}
          </p>
        )}

        <dl className="profile-details">
          <div>
            <dt>Email</dt>
            <dd>{user.email ?? 'Not provided'}</dd>
          </div>
          <div>
            <dt>Username</dt>
            <dd>{profile.username}</dd>
          </div>
          <div>
            <dt>Full name</dt>
            <dd>{profile.full_name}</dd>
          </div>
          <div>
            <dt>Website</dt>
            <dd>
              {profile.website ? (
                <a href={profile.website} target="_blank" rel="noreferrer">
                  {profile.website}
                </a>
              ) : (
                'Not provided'
              )}
            </dd>
          </div>
        </dl>

        {profileState.stale && (
          <p className="auth-message notice-warning" role="status">
            Offline mode — showing your saved profile.
          </p>
        )}

        <div className="inline-actions">
          <button className="button" type="button" onClick={onEdit}>
            Edit profile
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
      </section>
    </div>
  )
}

import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  loadProfileForUser,
  type ProfileLoadResult,
} from '../profileCache'
import { supabase } from '../supabaseClient'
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

  useEffect(() => {
    let ignore = false
    setProfileState(null)
    setLoadError('')

    loadProfileForUser(user.id).then(
      (result) => {
        if (!ignore) setProfileState(result)
      },
      (error: unknown) => {
        if (!ignore) {
          setLoadError(error instanceof Error ? error.message : 'Could not load your profile.')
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
      setAvatarError('This avatar path does not belong to your account.')
      return
    }

    void supabase.storage
      .from('avatars')
      .download(profile.avatar_url)
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setAvatarError(`Could not load your avatar: ${error.message}`)
          return
        }
        objectUrl = URL.createObjectURL(data)
        setAvatarUrl(objectUrl)
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [profileState])

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await onSignOut()
    } catch {
      setSigningOut(false)
    }
  }

  if (loadError) {
    return (
      <main className="screen-shell">
        <section className="screen-card" aria-labelledby="profile-error-title">
          <div className="brand-lockup" aria-label="Student Portal">
            <span className="brand-mark" aria-hidden="true">S</span>
            <span>STUDENT PORTAL</span>
          </div>
          <p className="screen-kicker">Profile</p>
          <h1 id="profile-error-title" className="screen-title">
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
          <p className="loading-label">Loading your profile...</p>
        </section>
      </main>
    )
  }

  if (profileState.status === 'needs-registration') {
    return (
      <main className="screen-shell">
        <section className="screen-card loading-card" aria-live="polite">
          <span className="loading-spinner" aria-hidden="true" />
          <p className="loading-label">Taking you to profile setup...</p>
        </section>
      </main>
    )
  }

  if (profileState.status === 'offline-empty') {
    return (
      <main className="screen-shell">
        <section className="screen-card" aria-labelledby="profile-offline-title">
          <p className="screen-kicker">Connection needed</p>
          <h1 id="profile-offline-title" className="screen-title">
            You’re offline
          </h1>
          <p className="screen-description">
            Reconnect once to load your saved profile.
          </p>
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

  const profile = profileState.profile

  return (
    <main className="screen-shell">
      <section className="screen-card profile-screen" aria-labelledby="profile-title">
        <button
          className="button profile-home-button"
          type="button"
          onClick={onBackToDashboard}
        >
          <span aria-hidden="true">←</span>
          Home
        </button>

        <div className="brand-lockup" aria-label="Student Portal">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>STUDENT PORTAL</span>
        </div>

        <p className="screen-kicker">Your profile</p>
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
            <h1 id="profile-title" className="screen-title">
              {profile.full_name}
            </h1>
            <p className="profile-username">@{profile.username}</p>
          </div>
        </div>

        {avatarError && (
          <p className="auth-message auth-error" role="alert">{avatarError}</p>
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
          <p className="auth-message" role="status">
            Offline mode — showing your saved profile.
          </p>
        )}

        <button className="button block" type="button" onClick={onEdit}>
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
      </section>
    </main>
  )
}

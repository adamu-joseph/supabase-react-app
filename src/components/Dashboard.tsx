import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  loadProfileForUser,
  type ProfileLoadResult,
} from '../profileCache'
import { supabase } from '../supabaseClient'
import { useTimedMessage } from '../useTimedMessage'

interface DashboardProps {
  user: User
  onViewProfile: () => void
  onCompleteProfile: () => void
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

export default function Dashboard({
  user,
  onViewProfile,
  onCompleteProfile,
}: DashboardProps) {
  const [profileState, setProfileState] = useState<ProfileLoadResult | null>(null)
  const [loadError, setLoadError] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [avatarError, setAvatarError] = useTimedMessage()
  const [retryCount, setRetryCount] = useState(0)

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
          setLoadError(
            error instanceof Error ? error.message : 'Could not load your profile.'
          )
        }
      }
    )

    return () => {
      ignore = true
    }
  }, [user.id, retryCount])

  useEffect(() => {
    if (profileState?.status === 'needs-registration') onCompleteProfile()
  }, [profileState, onCompleteProfile])

  useEffect(() => {
    if (profileState?.status !== 'ready') return

    let cancelled = false
    let objectUrl: string | null = null
    const avatarPath = profileState.profile.avatar_url
    setAvatarUrl(null)
    setAvatarError('')

    if (!avatarPath) return

    if (/^https?:\/\//i.test(avatarPath)) {
      setAvatarUrl(avatarPath)
      return
    }

    if (!avatarPath.startsWith(`${profileState.profile.id}/`)) return

    void supabase.storage
      .from('avatars')
      .download(avatarPath)
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setAvatarError(`Could not load your profile picture: ${error.message}`)
          return
        }
        objectUrl = URL.createObjectURL(data)
        setAvatarUrl(objectUrl)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setAvatarError(
          error instanceof Error
            ? `Could not load your profile picture: ${error.message}`
            : 'Could not load your profile picture.'
        )
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [profileState])

  if (loadError) {
    return (
      <main className="screen-shell">
        <section className="screen-card" aria-labelledby="dashboard-error-title">
          <div className="brand-lockup" aria-label="Student Portal">
            <span className="brand-mark" aria-hidden="true">S</span>
            <span>STUDENT PORTAL</span>
          </div>
          <p className="screen-kicker">Dashboard</p>
          <h1 id="dashboard-error-title" className="screen-title">
            Could not load your dashboard
          </h1>
          <p className="screen-description">{loadError}</p>
          <button
            className="button block"
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </section>
      </main>
    )
  }

  if (!profileState || profileState.status === 'needs-registration') {
    return (
      <main className="screen-shell">
        <section className="screen-card loading-card" aria-live="polite">
          <span className="loading-spinner" aria-hidden="true" />
          <p className="loading-label">
            {profileState ? 'Taking you to profile setup...' : 'Loading your dashboard...'}
          </p>
        </section>
      </main>
    )
  }

  if (profileState.status === 'offline-empty') {
    return (
      <main className="screen-shell">
        <section className="screen-card" aria-labelledby="dashboard-offline-title">
          <div className="brand-lockup" aria-label="Student Portal">
            <span className="brand-mark" aria-hidden="true">S</span>
            <span>STUDENT PORTAL</span>
          </div>
          <p className="screen-kicker">Connection needed</p>
          <h1 id="dashboard-offline-title" className="screen-title">
            Your dashboard is unavailable offline
          </h1>
          <p className="screen-description">
            Reconnect to load your profile and dashboard.
          </p>
          <button
            className="button block"
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </section>
      </main>
    )
  }

  const profile = profileState.profile

  return (
    <main className="screen-shell">
      <section className="screen-card dashboard-card" aria-labelledby="dashboard-title">
        <div className="brand-lockup" aria-label="Student Portal">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>STUDENT PORTAL</span>
        </div>

        <div className="dashboard-welcome">
          <div className="dashboard-avatar">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`${profile.full_name}'s profile`}
                onError={() => {
                  setAvatarUrl(null)
                  setAvatarError('Could not display your profile picture.')
                }}
              />
            ) : (
              <span aria-hidden="true">{getInitials(profile.full_name)}</span>
            )}
          </div>
          <p className="screen-kicker">Your dashboard</p>
          <h1 id="dashboard-title" className="screen-title">
            Welcome, {profile.username}!
          </h1>
          <p className="screen-description dashboard-message">
            Great to have you here. Take a moment to get comfortable, then
            explore your profile and keep your details up to date.
          </p>
          {avatarError && (
            <p className="auth-message auth-error" role="alert">
              {avatarError}
            </p>
          )}
          {profileState.stale && (
            <p className="auth-message" role="status">
              Offline mode — showing your saved profile.
            </p>
          )}
          <button
            className="button block"
            type="button"
            onClick={onViewProfile}
          >
            View profile
          </button>
        </div>
      </section>
    </main>
  )
}

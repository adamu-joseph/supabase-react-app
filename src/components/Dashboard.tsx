import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  loadProfileForUser,
  type ProfileLoadResult,
} from '../profileCache'
import {
  computePredictionStats,
  listPredictionsForUser,
} from '../services/predictionHistoryService'
import {
  checkPredictionApiStatus,
  getConfiguredPredictionApiUrl,
} from '../services/predictionService'
import { supabase } from '../supabaseClient'
import type {
  PredictionApiStatus,
  PredictionHistoryRecord,
} from '../types/prediction'
import { resolveLetterGrade } from '../utils/grade'
import { reportError } from '../utils/reportError'
import { useTimedMessage } from '../useTimedMessage'
import { ArrowRightIcon, RefreshIcon } from './Icons'

interface DashboardProps {
  user: User
  onNewPrediction: () => void
  onViewHistory: () => void
  onViewRecord: (record: PredictionHistoryRecord) => void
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

function formatDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getConnectionLabel(state: PredictionApiStatus['state']): string {
  switch (state) {
    case 'reachable':
      return 'Reachable'
    case 'configured':
      return 'Configured (unverified)'
    case 'checking':
      return 'Checking...'
    case 'unavailable':
      return 'Unavailable'
    default:
      return 'Not configured'
  }
}

export default function Dashboard({
  user,
  onNewPrediction,
  onViewHistory,
  onViewRecord,
  onViewProfile,
  onCompleteProfile,
}: DashboardProps) {
  const [profileState, setProfileState] = useState<ProfileLoadResult | null>(null)
  const [loadError, setLoadError] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [avatarError, setAvatarError] = useTimedMessage()
  const [retryCount, setRetryCount] = useState(0)

  const [predictions, setPredictions] = useState<PredictionHistoryRecord[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')

  const [apiStatus, setApiStatus] = useState<PredictionApiStatus>(() => {
    const endpoint = getConfiguredPredictionApiUrl()
    return {
      state: endpoint ? 'configured' : 'unconfigured',
      endpoint,
      message: endpoint
        ? 'Endpoint URL is set. Run a connectivity check to verify reachability.'
        : 'Set VITE_PREDICTION_API_URL to your deployed HTTPS ML model endpoint to enable predictions.',
      checkedAt: null,
    }
  })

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
          reportError('Loading dashboard profile failed', error)
          setLoadError('We couldn’t load your profile. Check your connection and try again.')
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

    if (!avatarPath.startsWith(`${profileState.profile.id}/`)) {
      reportError(
        'Dashboard avatar path validation failed',
        new Error('Avatar path is not owned by this profile')
      )
      setAvatarError('Your profile picture couldn’t be loaded. You can update it in your account settings.')
      return
    }

    void supabase.storage
      .from('avatars')
      .download(avatarPath)
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          reportError('Loading dashboard avatar failed', error)
          setAvatarError('Your profile picture couldn’t be loaded. You can update it in your account settings.')
          return
        }
        objectUrl = URL.createObjectURL(data)
        setAvatarUrl(objectUrl)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        reportError('Loading dashboard avatar failed', error)
        setAvatarError('Your profile picture couldn’t be loaded. You can update it in your account settings.')
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [profileState, setAvatarError])

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const records = await listPredictionsForUser(user.id)
      setPredictions(records)
    } catch (error: unknown) {
      reportError('Loading dashboard predictions failed', error)
      setHistoryError('We couldn’t load recent predictions. Check your connection and try again.')
    } finally {
      setHistoryLoading(false)
    }
  }, [user.id])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  const handleCheckConnection = async () => {
    setApiStatus((prev) => ({ ...prev, state: 'checking' }))
    const status = await checkPredictionApiStatus()
    setApiStatus(status)
  }

  if (loadError) {
    return (
      <div className="panel panel-narrow">
        <p className="screen-kicker">Dashboard</p>
        <h1 className="page-title">Your dashboard is temporarily unavailable</h1>
        <p className="screen-description">{loadError}</p>
        <button
          className="button"
          type="button"
          onClick={() => setRetryCount((count) => count + 1)}
        >
          Try again
        </button>
      </div>
    )
  }

  if (!profileState || profileState.status === 'needs-registration') {
    return (
      <div className="panel">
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
        <h1 className="page-title">Your dashboard is unavailable offline</h1>
        <p className="screen-description">
          Reconnect to load your saved profile and prediction dashboard.
        </p>
        <button
          className="button"
          type="button"
          onClick={() => setRetryCount((count) => count + 1)}
        >
          Try again
        </button>
      </div>
    )
  }

  const profile = profileState.profile
  const displayName = profile.full_name || profile.username
  const stats = computePredictionStats(predictions)
  const recentRecords = predictions.slice(0, 5)

  return (
    <div className="page-stack">
      <section className="panel welcome-banner" aria-labelledby="dashboard-title">
        <div className="welcome-identity">
          <div className="welcome-avatar">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`${displayName}'s profile`}
                onError={() => {
                  setAvatarUrl(null)
                  reportError(
                    'Displaying dashboard avatar failed',
                    new Error('Avatar image could not be displayed')
                  )
                  setAvatarError('Your profile picture couldn’t be displayed. You can update it in your account settings.')
                }}
              />
            ) : (
              <span aria-hidden="true">{getInitials(displayName)}</span>
            )}
          </div>
          <div className="page-header-copy">
            <h1 id="dashboard-title" className="page-title">
              Welcome back, {displayName}
            </h1>
            <p className="page-subtitle">
              Submit student background, learning-environment, and engagement
              factors to an externally hosted ML model to obtain predicted
              examination scores.
            </p>
          </div>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={onViewProfile}
          >
            View Profile
          </button>
          <button type="button" className="button" onClick={onNewPrediction}>
            New Prediction
            <ArrowRightIcon width={16} height={16} />
          </button>
        </div>
      </section>

      {avatarError && (
        <p className="auth-message auth-error" role="alert">
          {avatarError}
        </p>
      )}
      {profileState.stale && (
        <p className="auth-message notice-warning" role="status">
          Offline mode — showing your saved profile from local cache.
        </p>
      )}

      <section className="stats-grid" aria-label="Prediction statistics">
        <div className="stat-cell">
          <span className="stat-label">Total predictions</span>
          <span className="stat-value">
            {historyLoading ? '—' : stats.total}
          </span>
          <span className="stat-meta">
            {historyLoading
              ? 'Loading records...'
              : stats.total === 0
                ? 'No saved predictions yet'
                : 'Recorded in your account'}
          </span>
        </div>

        <div className="stat-cell">
          <span className="stat-label">Average predicted grade</span>
          <span className="stat-value">
            {historyLoading
              ? '—'
              : stats.averageScore !== null
                ? resolveLetterGrade(null, stats.averageScore) ?? '—'
                : '—'}
          </span>
          <span className="stat-meta">
            {stats.averageScore !== null
              ? 'Based on returned predictions'
              : 'Available once grades are returned'}
          </span>
        </div>

        <div className="stat-cell">
          <span className="stat-label">Latest prediction</span>
          <span className="stat-value">
            {historyLoading
              ? '—'
              : stats.latestRecord
                ? resolveLetterGrade(
                    stats.latestRecord.predicted_grade,
                    stats.latestRecord.predicted_score
                  ) ?? '—'
                : '—'}
          </span>
          <span className="stat-meta">
            {stats.latestRecord
              ? formatDate(stats.latestRecord.created_at)
              : 'No recent activity'}
          </span>
        </div>
      </section>

      <section className="panel" aria-labelledby="model-status-title">
        <div className="connection-row">
          <div className="connection-copy">
            <div className="connection-headline">
              <h2 id="model-status-title" className="panel-title">
                Prediction API status
              </h2>
              <span aria-hidden="true">·</span>
              <span className={`connection-state is-${apiStatus.state}`}>
                {getConnectionLabel(apiStatus.state)}
              </span>
            </div>
            <p className="connection-detail">
              {apiStatus.message}
            </p>
          </div>
          <button
            type="button"
            className="button button-secondary button-sm"
            disabled={apiStatus.state === 'checking'}
            onClick={handleCheckConnection}
          >
            <RefreshIcon width={14} height={14} />
            {apiStatus.state === 'checking' ? 'Checking...' : 'Check connection'}
          </button>
        </div>
      </section>

      <section className="panel" aria-labelledby="recent-activity-title">
        <div className="panel-header">
          <div>
            <h2 id="recent-activity-title" className="panel-title">
              Recent activity
            </h2>
            <p className="panel-subtitle">
              Your latest genuine responses returned by the external prediction API.
            </p>
          </div>
          {predictions.length > 0 && (
            <button
              type="button"
              className="text-button text-button-accent"
              onClick={onViewHistory}
            >
              View all history
              <ArrowRightIcon width={15} height={15} />
            </button>
          )}
        </div>

        {historyLoading ? (
          <div className="skeleton-stack" aria-busy="true">
            <div className="skeleton-line is-tall" />
            <div className="skeleton-line is-tall" />
          </div>
        ) : historyError ? (
          <div className="empty-state">
            <p className="empty-state-title">Could not load prediction history</p>
            <p className="empty-state-copy">{historyError}</p>
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={loadHistory}
            >
              Retry
            </button>
          </div>
        ) : recentRecords.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">No predictions recorded yet</p>
            <p className="empty-state-copy">
              Complete the student information form to send a request to your
              configured ML prediction endpoint. Genuine returned results will
              appear here.
            </p>
            <button
              type="button"
              className="button button-sm"
              onClick={onNewPrediction}
            >
              Start first prediction
            </button>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Grade</th>
                  <th>Status</th>
                  <th className="col-actions">Action</th>
                </tr>
              </thead>
              <tbody>
                {recentRecords.map((record) => (
                  <tr key={record.id}>
                    <td className="tabular-nums">
                      {formatDate(record.created_at)}
                    </td>
                    <td>
                      {resolveLetterGrade(
                        record.predicted_grade,
                        record.predicted_score
                      ) ?? '—'}
                    </td>
                    <td>
                      <span className="status-text">Completed</span>
                    </td>
                    <td className="col-actions">
                      <button
                        type="button"
                        className="text-button text-button-accent"
                        onClick={() => onViewRecord(record)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

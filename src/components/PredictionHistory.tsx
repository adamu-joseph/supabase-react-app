import { useCallback, useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  deletePredictionForUser,
  listPredictionsForUser,
} from '../services/predictionHistoryService'
import type { PredictionHistoryRecord } from '../types/prediction'
import { resolveLetterGrade } from '../utils/grade'
import { reportError } from '../utils/reportError'
import { PlusCircleIcon, RefreshIcon, SearchIcon, TrashIcon } from './Icons'

interface PredictionHistoryProps {
  user: User
  onViewRecord: (record: PredictionHistoryRecord) => void
  onNewPrediction: () => void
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

export default function PredictionHistory({
  user,
  onViewRecord,
  onNewPrediction,
}: PredictionHistoryProps) {
  const [records, setRecords] = useState<PredictionHistoryRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const loadRecords = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listPredictionsForUser(user.id)
      setRecords(data)
    } catch (err: unknown) {
      reportError('Loading prediction history failed', err)
      setError('We couldn’t load your prediction history. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [user.id])

  useEffect(() => {
    void loadRecords()
  }, [loadRecords])

  const filteredRecords = useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) return records
    return records.filter((record) => {
      const haystack = [
        formatDate(record.created_at),
        record.predicted_score !== null ? record.predicted_score.toFixed(1) : '',
        resolveLetterGrade(record.predicted_grade, record.predicted_score) ?? '',
        record.status,
        record.input_data?.School_Type ?? '',
        record.input_data?.Gender ?? '',
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(trimmed)
    })
  }, [query, records])

  const handleDelete = async (recordId: string) => {
    setDeletingId(recordId)
    setError('')
    try {
      await deletePredictionForUser(recordId, user.id)
      setRecords((prev) => prev.filter((item) => item.id !== recordId))
      setConfirmDeleteId(null)
    } catch (err: unknown) {
      reportError('Deleting prediction record failed', err)
      setError('We couldn’t delete that prediction. Please try again.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div className="page-header-copy">
          <h1 className="page-title">Prediction History</h1>
          <p className="page-subtitle">
            Review genuine prediction results saved to your account.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="button button-secondary button-sm"
            disabled={loading}
            onClick={loadRecords}
          >
            <RefreshIcon width={14} height={14} />
            Refresh
          </button>
          <button type="button" className="button button-sm" onClick={onNewPrediction}>
            <PlusCircleIcon width={15} height={15} />
            New Prediction
          </button>
        </div>
      </div>

      {error && (
        <p className="auth-message auth-error" role="alert">
          {error}
        </p>
      )}

      <section className="panel" aria-label="Saved predictions">
        {records.length > 0 && (
          <div className="toolbar-row">
            <div className="search-wrap">
              <SearchIcon width={15} height={15} className="search-icon" />
              <input
                type="search"
                className="inputField search-input"
                placeholder="Filter by date, score, grade, or school type..."
                aria-label="Filter prediction history"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <span className="field-hint tabular-nums">
              Showing {filteredRecords.length} of {records.length}
            </span>
          </div>
        )}

        {loading ? (
          <div className="skeleton-stack" aria-busy="true">
            <div className="skeleton-line is-tall" />
            <div className="skeleton-line is-tall" />
            <div className="skeleton-line is-tall" />
          </div>
        ) : records.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">No saved predictions yet</p>
            <p className="empty-state-copy">
              When you submit a prediction request to your configured external ML
              API and receive a valid response, it will be saved here under your
              user account.
            </p>
            <button
              type="button"
              className="button button-sm"
              onClick={onNewPrediction}
            >
              Start first prediction
            </button>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">No matching records</p>
            <p className="empty-state-copy">
              Try a different search term or clear the filter.
            </p>
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={() => setQuery('')}
            >
              Clear filter
            </button>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="col-num">Predicted score</th>
                  <th>Grade</th>
                  <th className="col-num">Previous score</th>
                  <th className="col-num">Hours studied</th>
                  <th>Status</th>
                  <th className="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => {
                  const isConfirming = confirmDeleteId === record.id
                  const isDeleting = deletingId === record.id
                  return (
                    <tr key={record.id}>
                      <td className="tabular-nums">
                        {formatDate(record.created_at)}
                      </td>
                      <td className="col-num">
                        {record.predicted_score !== null
                          ? record.predicted_score.toFixed(1)
                          : '—'}
                      </td>
                      <td>
                        {resolveLetterGrade(
                          record.predicted_grade,
                          record.predicted_score
                        ) ?? '—'}
                      </td>
                      <td className="col-num">
                        {record.input_data?.Previous_Scores ?? '—'}
                      </td>
                      <td className="col-num">
                        {record.input_data?.Hours_Studied ?? '—'}
                      </td>
                      <td>
                        <span className="status-text">Completed</span>
                      </td>
                      <td className="col-actions">
                        {isConfirming ? (
                          <span className="confirm-inline">
                            <button
                              type="button"
                              className="text-button text-button-danger"
                              disabled={isDeleting}
                              onClick={() => handleDelete(record.id)}
                            >
                              {isDeleting ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              className="text-button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <span className="confirm-inline">
                            <button
                              type="button"
                              className="text-button text-button-accent"
                              onClick={() => onViewRecord(record)}
                            >
                              View details
                            </button>
                            <button
                              type="button"
                              className="text-button text-button-danger"
                              aria-label="Delete prediction record"
                              onClick={() => setConfirmDeleteId(record.id)}
                            >
                              <TrashIcon width={15} height={15} />
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

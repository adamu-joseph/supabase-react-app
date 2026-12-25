import type {
  NormalizedPredictionResult,
  StudentPredictionInput,
} from '../types/prediction'
import { resolveLetterGrade } from '../utils/grade'
import { ArrowLeftIcon, PlusCircleIcon } from './Icons'

interface PredictionResultViewProps {
  input: StudentPredictionInput
  result: NormalizedPredictionResult
  saveWarning?: string | null
  fromHistory?: boolean
  onNewPrediction: () => void
  onBackToDashboard: () => void
  onBackToHistory?: () => void
}

function formatFieldLabel(key: string): string {
  return key.replaceAll('_', ' ')
}

function formatTimestamp(iso: string): string {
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

export default function PredictionResultView({
  input,
  result,
  saveWarning = null,
  fromHistory = false,
  onNewPrediction,
  onBackToDashboard,
  onBackToHistory,
}: PredictionResultViewProps) {
  const additionalEntries = Object.entries(result.additionalFields)
  const letterGrade = resolveLetterGrade(
    result.predictedGrade,
    result.predictedScore
  )

  return (
    <div className="page-stack">
      <div className="page-header">
        <div className="page-header-copy">
          <h1 className="page-title">
            {fromHistory ? 'Prediction Record' : 'Prediction Results'}
          </h1>
          <p className="page-subtitle">
            Output returned directly by the externally hosted ML prediction API.
          </p>
        </div>

        <div className="page-header-actions">
          {fromHistory && onBackToHistory && (
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={onBackToHistory}
            >
              <ArrowLeftIcon width={15} height={15} />
              Back to History
            </button>
          )}
        </div>
      </div>

      {saveWarning && (
        <div className="auth-message notice-warning" role="alert">
          <strong>Prediction not saved to history.</strong>{' '}
          {saveWarning} This result is still available on this screen, but it
          will not appear in your saved prediction history.
        </div>
      )}

      <section className="panel result-hero" aria-labelledby="predicted-score-label">
        <div>
          <span id="predicted-score-label" className="stat-label">
            Predicted grade
          </span>
          <div className="result-score-block">
            <span className="result-score-value">
              {letterGrade ?? '—'}
            </span>
            {result.predictedScore !== null && (
              <span className="result-score-scale">
                ({result.predictedScore.toFixed(1)}%)
              </span>
            )}
          </div>
          <div className="result-meta">
            <span>Recorded {formatTimestamp(result.receivedAt)}</span>
            <span aria-hidden="true">·</span>
            <span>Status: Completed</span>
          </div>
        </div>

        <div className="result-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={onBackToDashboard}
          >
            Return to Dashboard
          </button>
          <button type="button" className="button" onClick={onNewPrediction}>
            <PlusCircleIcon width={16} height={16} />
            New Prediction
          </button>
        </div>
      </section>

      {additionalEntries.length > 0 && (
        <section className="panel" aria-labelledby="additional-response-title">
          <div className="panel-header">
            <div>
              <h2 id="additional-response-title" className="panel-title">
                Additional API response fields
              </h2>
              <p className="panel-subtitle">
                Values returned verbatim alongside the primary prediction.
              </p>
            </div>
          </div>

          <div className="review-grid">
            {additionalEntries.map(([key, value]) => (
              <div key={key} className="review-item">
                <span className="review-item-label">{formatFieldLabel(key)}</span>
                <span className="review-item-value mono">{String(value)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="panel" aria-labelledby="submitted-inputs-title">
        <div className="panel-header">
          <div>
            <h2 id="submitted-inputs-title" className="panel-title">
              Submitted student information
            </h2>
            <p className="panel-subtitle">
              Exact 19 input values sent to the prediction endpoint.
            </p>
          </div>
        </div>

        <div className="review-grid">
          {(
            Object.entries(input) as Array<
              [keyof StudentPredictionInput, StudentPredictionInput[keyof StudentPredictionInput]]
            >
          ).map(([key, value]) => (
            <div key={key} className="review-item">
              <span className="review-item-label">{formatFieldLabel(key)}</span>
              <span className="review-item-value">{String(value)}</span>
            </div>
          ))}
        </div>
      </section>

      <p className="field-hint">
        Disclaimer: Predictions are statistical estimates returned by an
        external ML model and should not be treated as definitive measures of a
        student&apos;s academic ability.
      </p>
    </div>
  )
}

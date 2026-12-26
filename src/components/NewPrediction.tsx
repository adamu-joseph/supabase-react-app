import { useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { savePredictionForUser } from '../services/predictionHistoryService'
import { reportError } from '../utils/reportError'
import {
  isPredictionApiConfigured,
  PredictionServiceError,
  submitGradePrediction,
  validateStudentInput,
} from '../services/predictionService'
import {
  CATEGORICAL_FIELDS,
  DEFAULT_PREDICTION_INPUT,
  NUMERIC_FIELDS,
  TARGET_FIELD_INFO,
  type NormalizedPredictionResult,
  type StudentPredictionInput,
} from '../types/prediction'
import { ArrowLeftIcon, ArrowRightIcon } from './Icons'

type FormSectionId = 'background' | 'environment' | 'engagement' | 'academic' | 'review'

const SECTIONS: Array<{ id: FormSectionId; label: string; title: string; description: string }> = [
  {
    id: 'background',
    label: 'Background',
    title: 'A. Student Background',
    description: 'Demographic and household context features expected by the model.',
  },
  {
    id: 'environment',
    label: 'Environment',
    title: 'B. Learning Environment',
    description: 'School resources, connectivity, peer, and teacher factors.',
  },
  {
    id: 'engagement',
    label: 'Engagement',
    title: 'C. Student Engagement',
    description: 'Study habits, attendance, rest, activities, and tutoring frequency.',
  },
  {
    id: 'academic',
    label: 'Academic',
    title: 'D. Academic Performance',
    description: 'Prior examination performance. Target field Exam_Score is excluded.',
  },
  {
    id: 'review',
    label: 'Review',
    title: 'Review Before Submission',
    description: 'Confirm all 19 input features before sending the HTTPS request to the external ML API.',
  },
]

interface NewPredictionProps {
  user: User
  onPredictionComplete: (payload: {
    input: StudentPredictionInput
    result: NormalizedPredictionResult
    saveWarning: string | null
  }) => void
  onCancel: () => void
}

function formatFieldLabel(key: string): string {
  return key.replaceAll('_', ' ')
}

export default function NewPrediction({
  user,
  onPredictionComplete,
  onCancel,
}: NewPredictionProps) {
  const [formData, setFormData] = useState<StudentPredictionInput>({
    ...DEFAULT_PREDICTION_INPUT,
  })
  const [activeSection, setActiveSection] = useState<FormSectionId>('background')
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof StudentPredictionInput, string>>
  >({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const apiConfigured = isPredictionApiConfigured()

  const setCategoricalValue = <K extends keyof StudentPredictionInput>(
    key: K,
    value: StudentPredictionInput[K]
  ) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
    setSubmitError('')
  }

  const setNumericValue = (
    key: (typeof NUMERIC_FIELDS)[number]['key'],
    rawValue: string
  ) => {
    const parsed = rawValue === '' ? Number.NaN : Number(rawValue)
    setFormData((prev) => ({ ...prev, [key]: parsed }))
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
    setSubmitError('')
  }

  const handleReset = () => {
    setFormData({ ...DEFAULT_PREDICTION_INPUT })
    setFieldErrors({})
    setSubmitError('')
    setActiveSection('background')
  }

  const jumpToFirstInvalidSection = (
    errors: Partial<Record<keyof StudentPredictionInput, string>>
  ) => {
    const errorKeys = Object.keys(errors) as Array<keyof StudentPredictionInput>
    if (errorKeys.length === 0) return

    const firstKey = errorKeys[0]
    const catMatch = CATEGORICAL_FIELDS.find((f) => f.key === firstKey)
    if (catMatch) {
      setActiveSection(catMatch.section)
      return
    }
    const numMatch = NUMERIC_FIELDS.find((f) => f.key === firstKey)
    if (numMatch) {
      setActiveSection(numMatch.section)
    }
  }

  const handleReview = () => {
    const errors = validateStudentInput(formData)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setSubmitError('Please fix the highlighted fields before reviewing.')
      jumpToFirstInvalidSection(errors)
      return
    }
    setSubmitError('')
    setActiveSection('review')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return

    const errors = validateStudentInput(formData)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setSubmitError('Please resolve the validation errors before submitting.')
      jumpToFirstInvalidSection(errors)
      return
    }

    setSubmitError('')
    setSubmitting(true)

    try {
      const result = await submitGradePrediction(formData)

      let saveWarning: string | null = null
      try {
        await savePredictionForUser(user.id, formData, result)
      } catch (saveError: unknown) {
        reportError('Saving prediction history failed', saveError)
        saveWarning = 'Your prediction is ready, but it couldn’t be saved to your history. Please try again later.'
      }

      onPredictionComplete({ input: formData, result, saveWarning })
    } catch (error: unknown) {
      reportError('Prediction request failed', error)
      setSubmitError(
        error instanceof PredictionServiceError &&
          error.code === 'BAD_REQUEST'
          ? 'We couldn’t use those details. Please review the form and try again.'
          : 'Predictions are temporarily unavailable. Please try again in a moment.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const currentSectionIndex = SECTIONS.findIndex((s) => s.id === activeSection)
  const currentMeta = SECTIONS[currentSectionIndex]

  const renderCategoricalFields = (
    section: 'background' | 'environment' | 'engagement'
  ) =>
    CATEGORICAL_FIELDS.filter((field) => field.section === section).map((field) => {
      const value = formData[field.key]
      const error = fieldErrors[field.key]
      return (
        <div key={field.key} className="form-field">
          <span className="field-label" id={`label-${field.key}`}>
            {field.label}
          </span>
          <div
            className="segmented-group"
            role="radiogroup"
            aria-labelledby={`label-${field.key}`}
          >
            {field.options.map((option) => {
              const selected = value === option
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={submitting}
                  className={`segmented-option${selected ? ' is-selected' : ''}`}
                  onClick={() =>
                    setCategoricalValue(
                      field.key,
                      option as StudentPredictionInput[typeof field.key]
                    )
                  }
                >
                  {option}
                </button>
              )
            })}
          </div>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )
    })

  const renderNumericFields = (section: 'engagement' | 'academic') =>
    NUMERIC_FIELDS.filter((field) => field.section === section).map((field) => {
      const value = formData[field.key]
      const error = fieldErrors[field.key]
      const safeSliderValue = Number.isFinite(value)
        ? Math.min(field.range.max, Math.max(field.range.min, value))
        : field.range.min

      return (
        <div key={field.key} className="form-field">
          <div className="numeric-field-header">
            <label className="field-label" htmlFor={`input-${field.key}`}>
              {field.label}
            </label>
            <span className="numeric-range-label">
              {field.range.min}–{field.range.max}
              {field.range.unit ? ` ${field.range.unit}` : ''}
            </span>
          </div>
          <div className="numeric-control-row">
            <input
              type="range"
              className="range-slider"
              aria-label={`${field.label} slider`}
              min={field.range.min}
              max={field.range.max}
              step={field.range.step}
              value={safeSliderValue}
              disabled={submitting}
              onChange={(event) => setNumericValue(field.key, event.target.value)}
            />
            <input
              id={`input-${field.key}`}
              type="number"
              className={`inputField numeric-input-box${error ? ' is-invalid' : ''}`}
              min={field.range.min}
              max={field.range.max}
              step={field.range.step}
              required
              value={Number.isNaN(value) ? '' : value}
              disabled={submitting}
              onChange={(event) => setNumericValue(field.key, event.target.value)}
            />
          </div>
          <p className="field-hint">{field.hint}</p>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )
    })

  return (
    <form className="page-stack" onSubmit={handleSubmit} noValidate>
      <div className="page-header">
        <div className="page-header-copy">
          <h1 className="page-title">New Prediction</h1>
          <p className="page-subtitle">
            Complete all four sections with validated student information to
            request an examination score estimate from the external ML API.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="button button-secondary button-sm"
            disabled={submitting}
            onClick={handleReset}
          >
            Reset form
          </button>
          <button
            type="button"
            className="text-button"
            disabled={submitting}
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </div>

      {!apiConfigured && (
        <p className="auth-message notice-warning" role="status">
          Prediction API endpoint is not configured yet. You can complete and
          review the form, and once <strong>VITE_PREDICTION_API_URL</strong> is
          set to your deployed HTTPS model endpoint, submissions will return
          real predictions.
        </p>
      )}

      <div className="prediction-progress">
        <div className="prediction-progress-copy">
          <span>
            Step {currentSectionIndex + 1} of {SECTIONS.length}
          </span>
          <span>
            {Math.round(((currentSectionIndex + 1) / SECTIONS.length) * 100)}%
            complete
          </span>
        </div>
        <div
          className="prediction-progress-track"
          role="progressbar"
          aria-label="Prediction form progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(((currentSectionIndex + 1) / SECTIONS.length) * 100)}
          aria-valuetext={`Step ${currentSectionIndex + 1} of ${SECTIONS.length}: ${currentMeta.label}`}
        >
          <div
            className="prediction-progress-fill"
            style={{
              width: `${((currentSectionIndex + 1) / SECTIONS.length) * 100}%`,
            }}
          />
        </div>
      </div>

      <nav className="section-nav" aria-label="Prediction form sections">
        {SECTIONS.map((section, idx) => (
          <button
            key={section.id}
            type="button"
            className={`section-tab${activeSection === section.id ? ' is-active' : ''}`}
            aria-current={activeSection === section.id ? 'step' : undefined}
            onClick={() => {
              if (section.id === 'review') {
                handleReview()
              } else {
                setActiveSection(section.id)
              }
            }}
          >
            {idx + 1}. {section.label}
          </button>
        ))}
      </nav>

      <section className="panel" aria-labelledby="active-section-title">
        <div className="panel-header">
          <div>
            <h2 id="active-section-title" className="panel-title">
              {currentMeta.title}
            </h2>
            <p className="panel-subtitle">{currentMeta.description}</p>
          </div>
        </div>

        {activeSection === 'background' && (
          <div className="form-section-grid">
            {renderCategoricalFields('background')}
          </div>
        )}

        {activeSection === 'environment' && (
          <div className="form-section-grid">
            {renderCategoricalFields('environment')}
          </div>
        )}

        {activeSection === 'engagement' && (
          <div className="form-sections">
            <div className="form-section-grid">
              {renderCategoricalFields('engagement')}
            </div>
            <div className="form-section-grid">
              {renderNumericFields('engagement')}
            </div>
          </div>
        )}

        {activeSection === 'academic' && (
          <div className="form-sections">
            <div className="form-section-grid">
              {renderNumericFields('academic')}
            </div>
            <p className="auth-message notice-neutral">
              <strong>Target variable note:</strong> {TARGET_FIELD_INFO.field}{' '}
              (range {TARGET_FIELD_INFO.min}–{TARGET_FIELD_INFO.max}) is not
              included as an input feature because it represents the predicted
              examination score target. Excluding it prevents target leakage.
            </p>
          </div>
        )}

        {activeSection === 'review' && (
          <div className="review-grid">
            {(
              Object.entries(formData) as Array<
                [keyof StudentPredictionInput, StudentPredictionInput[keyof StudentPredictionInput]]
              >
            ).map(([key, value]) => (
              <div key={key} className="review-item">
                <span className="review-item-label">{formatFieldLabel(key)}</span>
                <span className="review-item-value">{String(value)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {submitError && (
        <p className="auth-message auth-error" role="alert">
          {submitError}
        </p>
      )}

      <div className="form-actions-bar">
        <div>
          {currentSectionIndex > 0 && (
            <button
              type="button"
              className="button button-secondary"
              disabled={submitting}
              onClick={() => setActiveSection(SECTIONS[currentSectionIndex - 1].id)}
            >
              <ArrowLeftIcon width={16} height={16} />
              Previous
            </button>
          )}
        </div>

        <div className="form-actions-right">
          {activeSection !== 'review' ? (
            <>
              <button
                type="button"
                className="button button-secondary"
                disabled={submitting}
                onClick={handleReview}
              >
                Review details
              </button>
              <button
                type="button"
                className="button"
                disabled={submitting}
                onClick={() => {
                  const next = SECTIONS[currentSectionIndex + 1]
                  if (next?.id === 'review') {
                    handleReview()
                  } else if (next) {
                    setActiveSection(next.id)
                  }
                }}
              >
                Next
                <ArrowRightIcon width={16} height={16} />
              </button>
            </>
          ) : (
            <button type="submit" className="button" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="loading-spinner" aria-hidden="true" />
                  Requesting prediction...
                </>
              ) : (
                'Predict Grade'
              )}
            </button>
          )}
        </div>
      </div>
    </form>
  )
}

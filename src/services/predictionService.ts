import {
  CATEGORICAL_FIELDS,
  NUMERIC_FIELD_RANGES,
  type NormalizedPredictionResult,
  type PredictionApiStatus,
  type RawPredictionApiResponse,
  type StudentPredictionInput,
} from '../types/prediction'
import { parsePercentageValue, resolveLetterGrade } from '../utils/grade'

const PLACEHOLDER_ENDPOINT = 'https://example.com/api/v1/predict'
const REQUEST_TIMEOUT_MS = 20_000
const STATUS_CHECK_TIMEOUT_MS = 6_000

function getPredictionRequestUrl(endpoint: string): string {
  return import.meta.env.DEV ? '/__prediction_api' : endpoint
}

export type PredictionErrorCode =
  | 'UNCONFIGURED'
  | 'INVALID_INPUT'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'SERVER_ERROR'
  | 'HTTP_ERROR'
  | 'INVALID_RESPONSE'
  | 'UNEXPECTED_SCHEMA'

export class PredictionServiceError extends Error {
  readonly code: PredictionErrorCode
  readonly status?: number

  constructor(code: PredictionErrorCode, message: string, status?: number) {
    super(message)
    this.name = 'PredictionServiceError'
    this.code = code
    this.status = status
  }
}

export function getConfiguredPredictionApiUrl(): string | null {
  const raw = import.meta.env.VITE_PREDICTION_API_URL?.trim()
  if (!raw || raw === PLACEHOLDER_ENDPOINT) {
    return null
  }

  try {
    const parsed = new URL(raw)
    const isLocalhost =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
    if (parsed.protocol === 'https:' || (isLocalhost && parsed.protocol === 'http:')) {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

export function isPredictionApiConfigured(): boolean {
  return getConfiguredPredictionApiUrl() !== null
}

/**
 * Validates every categorical and numerical field against the exact ranges
 * expected by the external ML API. Returns a map of field keys to error text.
 */
export function validateStudentInput(
  input: StudentPredictionInput
): Partial<Record<keyof StudentPredictionInput, string>> {
  const errors: Partial<Record<keyof StudentPredictionInput, string>> = {}

  for (const field of CATEGORICAL_FIELDS) {
    const value = input[field.key]
    const validOptions = field.options as readonly string[]
    if (!validOptions.includes(String(value))) {
      errors[field.key] = `Select a valid option for ${field.label.toLowerCase()}.`
    }
  }

  const numericKeys = Object.keys(NUMERIC_FIELD_RANGES) as Array<
    keyof typeof NUMERIC_FIELD_RANGES
  >

  for (const key of numericKeys) {
    const value = input[key]
    const { min, max } = NUMERIC_FIELD_RANGES[key]
    if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
      errors[key] = 'Enter a valid number.'
    } else if (value < min || value > max) {
      errors[key] = `Value must be between ${min} and ${max}.`
    } else if (!Number.isInteger(value)) {
      errors[key] = 'Enter a whole number.'
    }
  }

  return errors
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toFiniteNumber(value: unknown): number | null {
  return parsePercentageValue(value)
}

/**
 * Isolated response adapter.
 * Update this function alone when the final external ML API response format
 * is provided. It never fabricates predictions, grades, or confidence values.
 */
export function parsePredictionApiResponse(
  raw: unknown,
  endpoint: string
): NormalizedPredictionResult {
  if (!isPlainObject(raw)) {
    throw new PredictionServiceError(
      'UNEXPECTED_SCHEMA',
      'The prediction API returned an unexpected payload format. Expected a JSON object.'
    )
  }

  const payload = raw as RawPredictionApiResponse

  const rawModelVersion = payload.model_version ?? payload.modelVersion
  const modelVersion =
    typeof rawModelVersion === 'string' && rawModelVersion.trim()
      ? rawModelVersion.trim()
      : null

  const scoreKeys = [
    'predicted_exam_score',
    'predicted_score',
    'prediction',
    'score',
  ] as const
  const gradeKeys = ['predicted_grade', 'grade', 'classification'] as const

  let predictedScore: number | null = null
  let matchedScoreKey: string | null = null

  for (const key of scoreKeys) {
    if (key in payload) {
      const candidate = toFiniteNumber(payload[key])
      if (candidate !== null) {
        predictedScore = candidate
        matchedScoreKey = key
        break
      }
    }
  }

  if (predictedScore === null) {
    const candidate = toFiniteNumber(payload.predicted_grade)
    if (candidate !== null) {
      predictedScore = candidate
      matchedScoreKey = 'predicted_grade'
    }
  }

  let predictedGrade: string | null = null
  let matchedGradeKey: string | null = null

  for (const key of gradeKeys) {
    if (!(key in payload)) continue
    const val = payload[key]
    const resolved = resolveLetterGrade(val)
    if (resolved !== null) {
      predictedGrade = resolved
      matchedGradeKey = key
      break
    }
  }

  if (predictedGrade === null && predictedScore !== null) {
    predictedGrade = resolveLetterGrade(null, predictedScore)
  }

  if (predictedScore === null && predictedGrade === null) {
    throw new PredictionServiceError(
      'UNEXPECTED_SCHEMA',
      'The API responded without a recognized predicted score or grade field.'
    )
  }

  const additionalFields: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(payload)) {
    if (key === matchedScoreKey || key === matchedGradeKey) continue
    if (
      typeof value === 'string' ||
      (typeof value === 'number' && Number.isFinite(value)) ||
      typeof value === 'boolean'
    ) {
      additionalFields[key] = value
    }
  }

  return {
    predictedScore,
    predictedGrade,
    modelVersion,
    additionalFields,
    rawResponse: raw,
    receivedAt: new Date().toISOString(),
    endpoint,
  }
}

function extractErrorMessage(bodyText: string): string | null {
  try {
    const parsed = JSON.parse(bodyText) as unknown
    if (isPlainObject(parsed)) {
      for (const key of ['detail', 'error', 'message']) {
        const val = parsed[key]
        if (typeof val === 'string' && val.trim() !== '') {
          return val.trim()
        }
      }
    }
  } catch {
    // Non-JSON error body
  }
  return null
}

/**
 * Checks whether the external ML prediction endpoint is configured and
 * attempts a lightweight reachability probe without claiming it is online
 * unless a real HTTP response is received.
 */
export async function checkPredictionApiStatus(): Promise<PredictionApiStatus> {
  const endpoint = getConfiguredPredictionApiUrl()
  if (!endpoint) {
    return {
      state: 'unconfigured',
      endpoint: null,
      message:
        'Prediction API endpoint is not configured. Set VITE_PREDICTION_API_URL to your deployed HTTPS model endpoint.',
      checkedAt: new Date().toISOString(),
    }
  }

  const controller = new AbortController()
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    STATUS_CHECK_TIMEOUT_MS
  )

  try {
    const response = await fetch(getPredictionRequestUrl(endpoint), {
      method: 'OPTIONS',
      signal: controller.signal,
    })

    if (response.ok || response.status === 204 || response.status === 405) {
      return {
        state: 'reachable',
        endpoint,
        message: 'External prediction endpoint responded to connectivity check.',
        checkedAt: new Date().toISOString(),
      }
    }

    if (response.status === 401 || response.status === 403) {
      return {
        state: 'configured',
        endpoint,
        message: `Endpoint reached, returned HTTP ${response.status} (authentication may be required via a secure proxy).`,
        checkedAt: new Date().toISOString(),
      }
    }

    return {
      state: 'unavailable',
      endpoint,
      message: `Endpoint returned HTTP ${response.status} during connectivity check.`,
      checkedAt: new Date().toISOString(),
    }
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return {
        state: 'unavailable',
        endpoint,
        message: 'Connectivity check timed out before the endpoint responded.',
        checkedAt: new Date().toISOString(),
      }
    }

    return {
      state: 'configured',
      endpoint,
      message:
        'Endpoint is configured, but browser reachability could not be verified (CORS or network restriction).',
      checkedAt: new Date().toISOString(),
    }
  } finally {
    window.clearTimeout(timeoutId)
  }
}

/**
 * Submits validated student features to the externally hosted ML API endpoint
 * and returns a normalized result containing only fields actually returned.
 */
export async function submitGradePrediction(
  input: StudentPredictionInput,
  externalSignal?: AbortSignal
): Promise<NormalizedPredictionResult> {
  const endpoint = getConfiguredPredictionApiUrl()
  if (!endpoint) {
    throw new PredictionServiceError(
      'UNCONFIGURED',
      'The external prediction API endpoint has not been configured yet. Set VITE_PREDICTION_API_URL to your deployed HTTPS endpoint to request predictions.'
    )
  }

  const validationErrors = validateStudentInput(input)
  const firstError = Object.values(validationErrors)[0]
  if (firstError) {
    throw new PredictionServiceError('INVALID_INPUT', firstError)
  }

  const controller = new AbortController()
  let timedOut = false
  const timeoutId = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, REQUEST_TIMEOUT_MS)

  const handleExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timeoutId)
      throw new PredictionServiceError('NETWORK_ERROR', 'The request was cancelled.')
    }
    externalSignal.addEventListener('abort', handleExternalAbort, { once: true })
  }

  try {
    const response = await fetch(getPredictionRequestUrl(endpoint), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(input),
      signal: controller.signal,
    })

    const bodyText = await response.text()

    if (!response.ok) {
      const serverDetail = extractErrorMessage(bodyText)
      const detailSuffix = serverDetail ? ` ${serverDetail}` : ''

      if (response.status === 400 || response.status === 422) {
        throw new PredictionServiceError(
          'BAD_REQUEST',
          `The prediction API rejected the submitted values (HTTP ${response.status}).${detailSuffix}`,
          response.status
        )
      }

      if (response.status === 401 || response.status === 403) {
        throw new PredictionServiceError(
          'UNAUTHORIZED',
          `Access to the prediction API was denied (HTTP ${response.status}). Handle private API credentials through a secure backend proxy.${detailSuffix}`,
          response.status
        )
      }

      if (response.status >= 500) {
        throw new PredictionServiceError(
          'SERVER_ERROR',
          `The external prediction service encountered an error (HTTP ${response.status}). Please try again later.${detailSuffix}`,
          response.status
        )
      }

      throw new PredictionServiceError(
        'HTTP_ERROR',
        `Prediction request failed with HTTP ${response.status}.${detailSuffix}`,
        response.status
      )
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      throw new PredictionServiceError(
        'INVALID_RESPONSE',
        'The prediction API returned an invalid JSON response.'
      )
    }

    return parsePredictionApiResponse(parsed, endpoint)
  } catch (error: unknown) {
    if (error instanceof PredictionServiceError) {
      throw error
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      if (timedOut) {
        throw new PredictionServiceError(
          'TIMEOUT',
          'The prediction request timed out. Verify the external ML service is running and try again.'
        )
      }
      throw new PredictionServiceError(
        'NETWORK_ERROR',
        'The prediction request was cancelled.'
      )
    }

    throw new PredictionServiceError(
      'NETWORK_ERROR',
      'Unable to reach the external prediction API. Check your internet connection, endpoint URL, and CORS settings.'
    )
  } finally {
    window.clearTimeout(timeoutId)
    if (externalSignal) {
      externalSignal.removeEventListener('abort', handleExternalAbort)
    }
  }
}

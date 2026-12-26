import { isSupabaseConfigured, supabase } from '../supabaseClient'
import type {
  NormalizedPredictionResult,
  PredictionHistoryRecord,
  StudentPredictionInput,
} from '../types/prediction'
import { parsePercentageValue } from '../utils/grade'

const PREDICTION_TABLE = 'prediction_history'
const PREDICTION_COLUMNS =
  'id, user_id, input_data, raw_response, predicted_score, predicted_grade, status, api_endpoint, created_at'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function formatFunctionError(error: {
  message: string
  context?: unknown
}): Promise<string> {
  if (!(error.context instanceof Response)) {
    return error.message || 'Could not save prediction record.'
  }

  const response = error.context
  let detail = ''

  try {
    const body: unknown = await response.clone().json()
    if (isRecord(body)) {
      for (const key of ['error', 'detail', 'message']) {
        const value = body[key]
        if (typeof value === 'string' && value.trim()) {
          detail = value.trim().slice(0, 400)
          break
        }
      }
    }
  } catch {
    // Keep the HTTP status when the function response is not JSON.
  }

  return `History save failed (HTTP ${response.status})${detail ? `: ${detail}` : ''}`
}

export async function listPredictionsForUser(
  userId: string
): Promise<PredictionHistoryRecord[]> {
  const { data, error } = await supabase
    .from(PREDICTION_TABLE)
    .select(PREDICTION_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message || 'Could not load prediction history.')
  }

  return ((data ?? []) as PredictionHistoryRecord[]).map((record) => ({
    ...record,
    predicted_score: getPredictionScore(record),
  }))
}

export async function savePredictionForUser(
  userId: string,
  input: StudentPredictionInput,
  result: NormalizedPredictionResult
): Promise<PredictionHistoryRecord> {
  const record = {
    user_id: userId,
    input_data: input,
    raw_response: result.rawResponse,
    predicted_score: result.predictedScore,
    predicted_grade: result.predictedGrade,
    status: 'success' as const,
    api_endpoint: result.endpoint,
    created_at: result.receivedAt,
  }

  if (!isSupabaseConfigured) {
    const { data, error } = await supabase
      .from(PREDICTION_TABLE)
      .insert(record)
      .select(PREDICTION_COLUMNS)
      .single()

    if (error) {
      throw new Error(error.message || 'Could not save prediction record.')
    }

    return data as PredictionHistoryRecord
  }

  const { data, error } = await supabase.functions.invoke('save-prediction', {
    body: {
      input_data: input,
      raw_response: result.rawResponse,
      predicted_score: result.predictedScore,
      predicted_grade: result.predictedGrade,
      status: 'success',
      model_version: result.modelVersion ?? 'not-reported',
      api_endpoint: result.endpoint,
    },
  })

  if (error) {
    throw new Error(await formatFunctionError(error))
  }

  if (
    typeof data !== 'object' ||
    data === null ||
    !('prediction' in data) ||
    typeof data.prediction !== 'object' ||
    data.prediction === null ||
    !('id' in data.prediction) ||
    typeof data.prediction.id !== 'string' ||
    !('created_at' in data.prediction) ||
    typeof data.prediction.created_at !== 'string'
  ) {
    throw new Error('Prediction was saved, but the server returned an invalid record.')
  }

  return {
    ...record,
    id: data.prediction.id,
    created_at: data.prediction.created_at,
  }
}

export async function deletePredictionForUser(
  recordId: string,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from(PREDICTION_TABLE)
    .delete()
    .eq('id', recordId)
    .eq('user_id', userId)

  if (error) {
    throw new Error(error.message || 'Could not delete prediction record.')
  }
}

export interface PredictionSummaryStats {
  total: number
  averageScore: number | null
  latestRecord: PredictionHistoryRecord | null
}

function getPredictionScore(record: PredictionHistoryRecord): number | null {
  const savedScore = parsePercentageValue(record.predicted_score)
  if (savedScore !== null) return savedScore

  for (const key of [
    'predicted_exam_score',
    'predicted_score',
    'prediction',
    'score',
    'predicted_grade',
  ]) {
    const score = parsePercentageValue(record.raw_response?.[key])
    if (score !== null) return score
  }

  return null
}

export function computePredictionStats(
  records: readonly PredictionHistoryRecord[]
): PredictionSummaryStats {
  const numericScores = records
    .map(getPredictionScore)
    .filter((score): score is number => score !== null)

  const averageScore =
    numericScores.length > 0
      ? numericScores.reduce((sum, score) => sum + score, 0) / numericScores.length
      : null

  return {
    total: records.length,
    averageScore,
    latestRecord: records.length > 0 ? records[0] : null,
  }
}

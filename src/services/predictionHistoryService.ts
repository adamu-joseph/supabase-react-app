import { isSupabaseConfigured, supabase } from '../supabaseClient'
import type {
  NormalizedPredictionResult,
  PredictionHistoryRecord,
  StudentPredictionInput,
} from '../types/prediction'

const PREDICTION_TABLE = 'prediction_history'
const PREDICTION_COLUMNS =
  'id, user_id, input_data, raw_response, predicted_score, predicted_grade, status, api_endpoint, created_at'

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

  return (data ?? []) as PredictionHistoryRecord[]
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
    throw new Error(error.message || 'Could not save prediction record.')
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

export function computePredictionStats(
  records: readonly PredictionHistoryRecord[]
): PredictionSummaryStats {
  const numericScores = records
    .map((record) => record.predicted_score)
    .filter((score): score is number => typeof score === 'number' && Number.isFinite(score))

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

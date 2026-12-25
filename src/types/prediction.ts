/**
 * Student Grade Prediction System — Request, Response, and Record Contracts.
 *
 * IMPORTANT: Target leakage prevention
 * The source dataset includes `Exam_Score` (range 55–101), which is the
 * examination score predicted by the external ML model (the target variable).
 * `Exam_Score` is intentionally excluded from `StudentPredictionInput` so it
 * is never sent as an input feature. Verify against your deployed model's
 * OpenAPI/schema contract before changing this type.
 */

export type Gender = 'Female' | 'Male'
export type Level3 = 'Low' | 'Medium' | 'High'
export type ParentalEducationLevel = 'High School' | 'College' | 'Postgraduate'
export type YesNo = 'No' | 'Yes'
export type SchoolType = 'Private' | 'Public'
export type PeerInfluence = 'Negative' | 'Neutral' | 'Positive'
export type DistanceFromHome = 'Far' | 'Moderate' | 'Near'

export interface StudentPredictionInput {
  // Section A: Student Background
  Gender: Gender
  Family_Income: Level3
  Parental_Education_Level: ParentalEducationLevel
  Parental_Involvement: Level3
  Learning_Disabilities: YesNo

  // Section B: Learning Environment
  Access_to_Resources: Level3
  Internet_Access: YesNo
  School_Type: SchoolType
  Teacher_Quality: Level3
  Peer_Influence: PeerInfluence
  Distance_from_Home: DistanceFromHome

  // Section C: Student Engagement
  Extracurricular_Activities: YesNo
  Motivation_Level: Level3
  Hours_Studied: number
  Attendance: number
  Sleep_Hours: number
  Tutoring_Sessions: number
  Physical_Activity: number

  // Section D: Academic Performance
  Previous_Scores: number
}

export const TARGET_FIELD_INFO = {
  field: 'Exam_Score',
  min: 55,
  max: 101,
  note: 'Excluded from input features because Exam_Score is treated as the model prediction target to prevent target leakage.',
} as const

export interface NumericFieldRange {
  min: number
  max: number
  step: number
  unit?: string
}

export const NUMERIC_FIELD_RANGES: Record<
  | 'Hours_Studied'
  | 'Attendance'
  | 'Sleep_Hours'
  | 'Tutoring_Sessions'
  | 'Physical_Activity'
  | 'Previous_Scores',
  NumericFieldRange
> = {
  Hours_Studied: { min: 1, max: 44, step: 1, unit: 'hrs / wk' },
  Attendance: { min: 60, max: 100, step: 1, unit: '%' },
  Sleep_Hours: { min: 4, max: 10, step: 1, unit: 'hrs / night' },
  Tutoring_Sessions: { min: 0, max: 8, step: 1, unit: 'sessions / mo' },
  Physical_Activity: { min: 0, max: 6, step: 1, unit: 'hrs / wk' },
  Previous_Scores: { min: 50, max: 100, step: 1, unit: 'pts' },
}

export interface CategoricalFieldSpec<K extends keyof StudentPredictionInput> {
  key: K
  label: string
  options: readonly StudentPredictionInput[K][]
  section: 'background' | 'environment' | 'engagement' | 'academic'
}

export interface NumericFieldSpec<
  K extends keyof typeof NUMERIC_FIELD_RANGES,
> {
  key: K
  label: string
  hint: string
  range: NumericFieldRange
  section: 'engagement' | 'academic'
}

export const CATEGORICAL_FIELDS = [
  {
    key: 'Gender',
    label: 'Gender',
    options: ['Female', 'Male'],
    section: 'background',
  },
  {
    key: 'Family_Income',
    label: 'Family income',
    options: ['Low', 'Medium', 'High'],
    section: 'background',
  },
  {
    key: 'Parental_Education_Level',
    label: 'Parental education level',
    options: ['High School', 'College', 'Postgraduate'],
    section: 'background',
  },
  {
    key: 'Parental_Involvement',
    label: 'Parental involvement',
    options: ['Low', 'Medium', 'High'],
    section: 'background',
  },
  {
    key: 'Learning_Disabilities',
    label: 'Learning disabilities',
    options: ['No', 'Yes'],
    section: 'background',
  },
  {
    key: 'Access_to_Resources',
    label: 'Access to resources',
    options: ['Low', 'Medium', 'High'],
    section: 'environment',
  },
  {
    key: 'Internet_Access',
    label: 'Internet access',
    options: ['No', 'Yes'],
    section: 'environment',
  },
  {
    key: 'School_Type',
    label: 'School type',
    options: ['Private', 'Public'],
    section: 'environment',
  },
  {
    key: 'Teacher_Quality',
    label: 'Teacher quality',
    options: ['Low', 'Medium', 'High'],
    section: 'environment',
  },
  {
    key: 'Peer_Influence',
    label: 'Peer influence',
    options: ['Negative', 'Neutral', 'Positive'],
    section: 'environment',
  },
  {
    key: 'Distance_from_Home',
    label: 'Distance from home',
    options: ['Far', 'Moderate', 'Near'],
    section: 'environment',
  },
  {
    key: 'Extracurricular_Activities',
    label: 'Extracurricular activities',
    options: ['No', 'Yes'],
    section: 'engagement',
  },
  {
    key: 'Motivation_Level',
    label: 'Motivation level',
    options: ['Low', 'Medium', 'High'],
    section: 'engagement',
  },
] as const

export const NUMERIC_FIELDS: readonly NumericFieldSpec<
  keyof typeof NUMERIC_FIELD_RANGES
>[] = [
  {
    key: 'Hours_Studied',
    label: 'Hours studied',
    hint: 'Average hours spent studying per week',
    range: NUMERIC_FIELD_RANGES.Hours_Studied,
    section: 'engagement',
  },
  {
    key: 'Attendance',
    label: 'Attendance',
    hint: 'Percentage of classes attended',
    range: NUMERIC_FIELD_RANGES.Attendance,
    section: 'engagement',
  },
  {
    key: 'Sleep_Hours',
    label: 'Sleep hours',
    hint: 'Average hours of sleep per night',
    range: NUMERIC_FIELD_RANGES.Sleep_Hours,
    section: 'engagement',
  },
  {
    key: 'Tutoring_Sessions',
    label: 'Tutoring sessions',
    hint: 'Number of tutoring sessions attended per month',
    range: NUMERIC_FIELD_RANGES.Tutoring_Sessions,
    section: 'engagement',
  },
  {
    key: 'Physical_Activity',
    label: 'Physical activity',
    hint: 'Average hours of physical activity per week',
    range: NUMERIC_FIELD_RANGES.Physical_Activity,
    section: 'engagement',
  },
  {
    key: 'Previous_Scores',
    label: 'Previous scores',
    hint: 'Score achieved in prior assessments',
    range: NUMERIC_FIELD_RANGES.Previous_Scores,
    section: 'academic',
  },
]

export const DEFAULT_PREDICTION_INPUT: StudentPredictionInput = {
  Gender: 'Female',
  Family_Income: 'Medium',
  Parental_Education_Level: 'College',
  Parental_Involvement: 'Medium',
  Learning_Disabilities: 'No',
  Access_to_Resources: 'Medium',
  Internet_Access: 'Yes',
  School_Type: 'Public',
  Teacher_Quality: 'Medium',
  Peer_Influence: 'Neutral',
  Distance_from_Home: 'Moderate',
  Extracurricular_Activities: 'No',
  Motivation_Level: 'Medium',
  Hours_Studied: 20,
  Attendance: 80,
  Sleep_Hours: 7,
  Tutoring_Sessions: 1,
  Physical_Activity: 3,
  Previous_Scores: 75,
}

/**
 * Isolated raw response contract for the external ML API.
 * Replace this interface once the deployed endpoint's exact JSON schema is
 * finalized. Fields are intentionally optional so the adapter never invents
 * values that the API did not return.
 */
export interface RawPredictionApiResponse {
  predicted_score?: unknown
  predicted_exam_score?: unknown
  prediction?: unknown
  score?: unknown
  predicted_grade?: unknown
  grade?: unknown
  classification?: unknown
  model_version?: unknown
  modelVersion?: unknown
  [key: string]: unknown
}

/**
 * Normalized prediction result consumed by UI components.
 * `additionalFields` holds only primitive key/value pairs actually returned
 * by the external API.
 */
export interface NormalizedPredictionResult {
  predictedScore: number | null
  predictedGrade: string | null
  modelVersion: string | null
  additionalFields: Record<string, string | number | boolean>
  rawResponse: Record<string, unknown>
  receivedAt: string
  endpoint: string
}

export interface PredictionHistoryRecord {
  id: string
  user_id: string
  input_data: StudentPredictionInput
  raw_response: Record<string, unknown>
  predicted_score: number | null
  predicted_grade: string | null
  status: 'success'
  api_endpoint: string
  created_at: string
}

export type PredictionApiConnectionState =
  | 'unconfigured'
  | 'checking'
  | 'reachable'
  | 'configured'
  | 'unavailable'

export interface PredictionApiStatus {
  state: PredictionApiConnectionState
  endpoint: string | null
  message: string
  checkedAt: string | null
}

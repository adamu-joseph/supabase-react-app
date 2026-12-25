export type LetterGrade = 'A' | 'B' | 'C' | 'D' | 'E' | 'F'

/**
 * Parses a numeric value or percentage string (e.g. 72, "72", "72.5%") into
 * a finite number. Returns null for non-numeric inputs.
 */
export function parsePercentageValue(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(/%$/, '').trim()
    if (cleaned !== '') {
      const parsed = Number(cleaned)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

/**
 * Maps a percentage score to a letter grade using the configured schema:
 * 70–100: A
 * 60–69:  B
 * 50–59:  C
 * 45–49:  D
 * 40–44:  E
 * 0–39:   F
 */
export function percentageToLetterGrade(score: number): LetterGrade | null {
  if (!Number.isFinite(score) || score < 0) return null
  const rounded = Math.round(score)
  if (rounded >= 70) return 'A'
  if (rounded >= 60) return 'B'
  if (rounded >= 50) return 'C'
  if (rounded >= 45) return 'D'
  if (rounded >= 40) return 'E'
  return 'F'
}

/**
 * Resolves a letter grade from an API grade value (percentage number,
 * percentage string such as "74%", or an existing letter string) and/or a
 * numeric predicted score fallback.
 */
export function resolveLetterGrade(
  grade: unknown,
  score?: number | null
): string | null {
  const gradeAsNumber = parsePercentageValue(grade)
  if (gradeAsNumber !== null) {
    return percentageToLetterGrade(gradeAsNumber)
  }

  if (typeof grade === 'string' && grade.trim() !== '') {
    return grade.trim()
  }

  if (typeof score === 'number' && Number.isFinite(score)) {
    return percentageToLetterGrade(score)
  }

  return null
}

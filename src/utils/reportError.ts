export function reportError(context: string, error: unknown): void {
  console.error(`[Superdb] ${context}`, error)
}

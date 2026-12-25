import {
  createClient,
  type AuthChangeEvent,
  type Session,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

interface MockProfileRow {
  id: string
  username: string
  full_name: string
  website: string | null
  avatar_url: string | null
  updated_at: string
}

interface MockPredictionRow {
  id: string
  user_id: string
  input_data: Record<string, unknown>
  raw_response: Record<string, unknown>
  predicted_score: number | null
  predicted_grade: string | null
  status: string
  api_endpoint: string
  created_at: string
}

interface MockAccount {
  user: User
  passwordDigest: string
}

interface MockStore {
  accounts: Record<string, MockAccount>
  profiles: Record<string, MockProfileRow>
  predictions: MockPredictionRow[]
  sessionUserId: string | null
}

const MOCK_STORAGE_KEY = 'superdb_preview_store_v1'
const memoryStore: MockStore = {
  accounts: {},
  profiles: {},
  predictions: [],
  sessionUserId: null,
}
const avatarBlobs = new Map<string, Blob>()

function readStore(): MockStore {
  try {
    const raw = window.localStorage.getItem(MOCK_STORAGE_KEY)
    if (!raw) return memoryStore
    const parsed = JSON.parse(raw) as Partial<MockStore>
    return {
      accounts: parsed.accounts ?? {},
      profiles: parsed.profiles ?? {},
      predictions: Array.isArray(parsed.predictions) ? parsed.predictions : [],
      sessionUserId: parsed.sessionUserId ?? null,
    }
  } catch {
    return memoryStore
  }
}

function writeStore(store: MockStore): void {
  memoryStore.accounts = store.accounts
  memoryStore.profiles = store.profiles
  memoryStore.predictions = store.predictions
  memoryStore.sessionUserId = store.sessionUserId
  try {
    window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Fallback to in-memory store when storage is unavailable
  }
}

async function digestPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(password)
    const buffer = await crypto.subtle.digest('SHA-256', encoded)
    return Array.from(new Uint8Array(buffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
  }
  return btoa(password)
}

function buildSession(user: User): Session {
  return {
    access_token: `preview-token-${user.id}`,
    refresh_token: `preview-refresh-${user.id}`,
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    user,
  }
}

function createMockSupabaseClient(): SupabaseClient {
  console.warn(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Running with local in-memory preview stub.'
  )

  const authListeners = new Set<
    (event: AuthChangeEvent, session: Session | null) => void
  >()

  const notify = (event: AuthChangeEvent, session: Session | null) => {
    for (const listener of authListeners) {
      listener(event, session)
    }
  }

  const getCurrentUser = (): User | null => {
    const store = readStore()
    if (!store.sessionUserId) return null
    const account = Object.values(store.accounts).find(
      (entry) => entry.user.id === store.sessionUserId
    )
    return account?.user ?? null
  }

  const getCurrentSession = (): Session | null => {
    const user = getCurrentUser()
    return user ? buildSession(user) : null
  }

  const auth = {
    async getSession() {
      return { data: { session: getCurrentSession() }, error: null }
    },
    async getUser() {
      const user = getCurrentUser()
      return { data: { user }, error: null }
    },
    onAuthStateChange(
      callback: (event: AuthChangeEvent, session: Session | null) => void
    ) {
      authListeners.add(callback)
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              authListeners.delete(callback)
            },
          },
        },
      }
    },
    async signUp({ email, password }: { email: string; password: string }) {
      const normalizedEmail = email.trim().toLowerCase()
      const store = readStore()
      if (store.accounts[normalizedEmail]) {
        return {
          data: { user: null, session: null },
          error: new Error('An account with this email already exists.'),
        }
      }

      const now = new Date().toISOString()
      const user: User = {
        id: crypto.randomUUID(),
        aud: 'authenticated',
        role: 'authenticated',
        email: normalizedEmail,
        app_metadata: { provider: 'email', providers: ['email'] },
        user_metadata: {},
        created_at: now,
        updated_at: now,
      }

      store.accounts[normalizedEmail] = {
        user,
        passwordDigest: await digestPassword(password),
      }
      store.sessionUserId = user.id
      writeStore(store)

      const session = buildSession(user)
      notify('SIGNED_IN', session)
      return { data: { user, session }, error: null }
    },
    async signInWithPassword({
      email,
      password,
    }: {
      email: string
      password: string
    }) {
      const normalizedEmail = email.trim().toLowerCase()
      const store = readStore()
      const account = store.accounts[normalizedEmail]
      const candidate = await digestPassword(password)

      if (!account || account.passwordDigest !== candidate) {
        return {
          data: { user: null, session: null },
          error: new Error('Invalid login credentials.'),
        }
      }

      store.sessionUserId = account.user.id
      writeStore(store)

      const session = buildSession(account.user)
      notify('SIGNED_IN', session)
      return { data: { user: account.user, session }, error: null }
    },
    async resetPasswordForEmail(_email: string) {
      return { data: {}, error: null }
    },
    async updateUser({ password }: { password?: string }) {
      const user = getCurrentUser()
      if (!user) {
        return {
          data: { user: null },
          error: new Error('Auth session missing.'),
        }
      }

      if (password && user.email) {
        const store = readStore()
        const account = store.accounts[user.email.toLowerCase()]
        if (account) {
          account.passwordDigest = await digestPassword(password)
          account.user.updated_at = new Date().toISOString()
          writeStore(store)
          notify('USER_UPDATED', buildSession(account.user))
          return { data: { user: account.user }, error: null }
        }
      }

      return { data: { user }, error: null }
    },
    async signOut() {
      const store = readStore()
      store.sessionUserId = null
      writeStore(store)
      notify('SIGNED_OUT', null)
      return { error: null }
    },
  }

  const from = (table: string) => {
    if (table === 'profiles') {
      return {
        select: (_columns?: string) => ({
          eq: (column: string, value: string) => ({
            async maybeSingle() {
              const store = readStore()
              if (column !== 'id') {
                return { data: null, error: null }
              }
              return { data: store.profiles[value] ?? null, error: null }
            },
          }),
        }),
        insert: (
          payload: Omit<MockProfileRow, 'updated_at'> & { updated_at?: string }
        ) => ({
          select: (_columns?: string) => ({
            async single() {
              const store = readStore()
              const targetUsername = payload.username.trim().toLowerCase()
              const duplicate = Object.values(store.profiles).some(
                (row) => row.username.trim().toLowerCase() === targetUsername
              )
              if (duplicate) {
                return {
                  data: null,
                  error: {
                    code: '23505',
                    message: 'duplicate key value violates unique constraint',
                  },
                }
              }

              const row: MockProfileRow = {
                ...payload,
                updated_at: payload.updated_at ?? new Date().toISOString(),
              }
              store.profiles[row.id] = row
              writeStore(store)
              return { data: row, error: null }
            },
          }),
        }),
        update: (patch: Partial<MockProfileRow>) => ({
          eq: (_column: string, userId: string) => ({
            select: (_columns?: string) => ({
              async single() {
                const store = readStore()
                const existing = store.profiles[userId]
                if (!existing) {
                  return {
                    data: null,
                    error: { code: 'PGRST116', message: 'Profile not found.' },
                  }
                }

                if (patch.username !== undefined) {
                  const targetUsername = patch.username.trim().toLowerCase()
                  const duplicate = Object.values(store.profiles).some(
                    (row) =>
                      row.id !== userId &&
                      row.username.trim().toLowerCase() === targetUsername
                  )
                  if (duplicate) {
                    return {
                      data: null,
                      error: {
                        code: '23505',
                        message: 'duplicate key value violates unique constraint',
                      },
                    }
                  }
                }

                const updated: MockProfileRow = {
                  ...existing,
                  ...patch,
                  id: existing.id,
                  updated_at: patch.updated_at ?? new Date().toISOString(),
                }
                store.profiles[userId] = updated
                writeStore(store)
                return { data: updated, error: null }
              },
            }),
          }),
        }),
      }
    }

    if (table === 'prediction_history') {
      return {
        select: (_columns?: string) => ({
          eq: (column: string, value: string) => ({
            order: async (
              orderColumn: string,
              options?: { ascending?: boolean }
            ) => {
              const store = readStore()
              const filtered = store.predictions.filter((row) =>
                column === 'user_id' ? row.user_id === value : true
              )
              const asc = options?.ascending ?? false
              const sorted = [...filtered].sort((a, b) => {
                const av = String(a[orderColumn as keyof MockPredictionRow] ?? '')
                const bv = String(b[orderColumn as keyof MockPredictionRow] ?? '')
                return asc ? av.localeCompare(bv) : bv.localeCompare(av)
              })
              return { data: sorted, error: null }
            },
          }),
        }),
        insert: (payload: Omit<MockPredictionRow, 'id'>) => ({
          select: (_columns?: string) => ({
            async single() {
              const store = readStore()
              const row: MockPredictionRow = {
                ...payload,
                id: crypto.randomUUID(),
              }
              store.predictions = [row, ...store.predictions]
              writeStore(store)
              return { data: row, error: null }
            },
          }),
        }),
        delete: () => {
          const filters: Array<[string, string]> = []
          const builder = {
            eq(column: string, value: string) {
              filters.push([column, value])
              return builder
            },
            then<TResult1 = { error: null }, TResult2 = never>(
              onfulfilled?:
                | ((value: { error: null }) => TResult1 | PromiseLike<TResult1>)
                | null,
              onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
            ) {
              const store = readStore()
              store.predictions = store.predictions.filter(
                (row) =>
                  !filters.every(
                    ([col, val]) =>
                      String(row[col as keyof MockPredictionRow] ?? '') === val
                  )
              )
              writeStore(store)
              return Promise.resolve({ error: null }).then(onfulfilled, onrejected)
            },
          }
          return builder
        },
      }
    }

    throw new Error(`Table "${table}" is not supported in preview mode.`)
  }

  const storage = {
    from: (_bucket: string) => ({
      async upload(path: string, file: Blob) {
        avatarBlobs.set(path, file)
        return { data: { path }, error: null }
      },
      async download(path: string) {
        const blob = avatarBlobs.get(path)
        if (!blob) {
          return {
            data: null,
            error: new Error('Avatar not found in local preview storage.'),
          }
        }
        return { data: blob, error: null }
      },
      async remove(paths: string[]) {
        for (const path of paths) {
          avatarBlobs.delete(path)
        }
        return { data: [], error: null }
      },
    }),
  }

  return { auth, from, storage } as unknown as SupabaseClient
}

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublishableKey
)

export const supabase: SupabaseClient = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabasePublishableKey!)
  : createMockSupabaseClient()

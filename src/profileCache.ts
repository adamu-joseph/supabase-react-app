import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { supabase } from './supabaseClient'
import { reportError } from './utils/reportError'

export interface CachedProfile {
  id: string
  username: string
  full_name: string
  website: string | null
  avatar_url: string | null
  updated_at: string
}

export type ProfileLoadResult =
  | { status: 'ready'; profile: CachedProfile; stale: boolean }
  | { status: 'needs-registration' }
  | { status: 'offline-empty' }

interface ProfileCacheSchema extends DBSchema {
  profiles: {
    key: string
    value: CachedProfile
  }
}

const PROFILE_COLUMNS = 'id, username, full_name, website, avatar_url, updated_at'

let dbPromise: Promise<IDBPDatabase<ProfileCacheSchema>> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<ProfileCacheSchema>('study-app-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('profiles')) {
          db.createObjectStore('profiles', { keyPath: 'id' })
        }
      },
    })
  }
  return dbPromise
}

export async function readCachedProfile(userId: string): Promise<CachedProfile | null> {
  const db = await getDb()
  return (await db.get('profiles', userId)) ?? null
}

export async function writeCachedProfile(profile: CachedProfile): Promise<void> {
  const db = await getDb()
  await db.put('profiles', profile)
}

export async function deleteCachedProfile(userId: string): Promise<void> {
  const db = await getDb()
  await db.delete('profiles', userId)
}

export async function loadProfileForUser(userId: string): Promise<ProfileLoadResult> {
  const cached = await readCachedProfile(userId)

  if (!navigator.onLine) {
    return cached
      ? { status: 'ready', profile: cached, stale: true }
      : { status: 'offline-empty' }
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      reportError('Loading profile from Supabase failed', error)
      return cached
        ? { status: 'ready', profile: cached, stale: true }
        : { status: 'offline-empty' }
    }

    if (!data) {
      await deleteCachedProfile(userId)
      return { status: 'needs-registration' }
    }

    await writeCachedProfile(data)
    return { status: 'ready', profile: data, stale: false }
  } catch (error: unknown) {
    reportError('Loading profile failed', error)
    return cached
      ? { status: 'ready', profile: cached, stale: true }
      : { status: 'offline-empty' }
  }
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDb()
  const storeNames = Array.from(db.objectStoreNames)
  if (storeNames.length === 0) return

  const tx = db.transaction(storeNames, 'readwrite')
  for (const name of storeNames) {
    await tx.objectStore(name).clear()
  }
  await tx.done
}

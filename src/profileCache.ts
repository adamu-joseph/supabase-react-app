import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

export interface CachedProfile {
  id: string
  username: string
  full_name: string
  website: string | null
  avatar_url: string | null
  updated_at: string
}

interface ProfileCacheSchema extends DBSchema {
  profiles: {
    key: string
    value: CachedProfile
  }
}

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


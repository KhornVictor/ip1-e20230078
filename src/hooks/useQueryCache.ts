import { ref } from 'vue'

interface CacheEntry<T> {
  data: T
  expiresAt: number
}

export interface CacheOptions {
  ttlMs?: number
  force?: boolean
  persist?: boolean
}

const STORAGE_PREFIX = 'cookshare:cache:'
const store = new Map<string, CacheEntry<unknown>>()
const inflight = new Map<string, Promise<unknown>>()
export const cacheGeneration = ref(0)

function getBrowserStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function readPersistedEntry<T>(key: string): CacheEntry<T> | undefined {
  const storage = getBrowserStorage()
  if (!storage) return undefined
  try {
    const raw = storage.getItem(`${STORAGE_PREFIX}${key}`)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as Partial<CacheEntry<T>>
    if (typeof parsed.expiresAt !== 'number' || !('data' in parsed)) {
      storage.removeItem(`${STORAGE_PREFIX}${key}`)
      return undefined
    }
    if (Date.now() > parsed.expiresAt) {
      storage.removeItem(`${STORAGE_PREFIX}${key}`)
      return undefined
    }
    return parsed as CacheEntry<T>
  } catch {
    return undefined
  }
}

function writePersistedEntry<T>(key: string, entry: CacheEntry<T>): void {
  const storage = getBrowserStorage()
  if (!storage) return
  try {
    storage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry))
  } catch {
    // Ignore storage quota / private mode restrictions safely.
  }
}

function clearPersistedEntries(prefix?: string): void {
  const storage = getBrowserStorage()
  if (!storage) return
  try {
    const targetPrefix = prefix ? `${STORAGE_PREFIX}${prefix}` : STORAGE_PREFIX
    const keysToRemove: string[] = []
    for (let i = 0; i < storage.length; i += 1) {
      const storageKey = storage.key(i)
      if (storageKey && storageKey.startsWith(targetPrefix)) {
        keysToRemove.push(storageKey)
      }
    }
    for (const storageKey of keysToRemove) {
      storage.removeItem(storageKey)
    }
  } catch {
    // Ignore storage access errors.
  }
}

export function getCachedValue<T>(key: string, persist = false): T | undefined {
  const entry = store.get(key)
  if (entry) {
    if (Date.now() <= entry.expiresAt) {
      return entry.data as T
    }
    store.delete(key)
  }

  if (!persist) return undefined

  const persisted = readPersistedEntry<T>(key)
  if (!persisted) return undefined
  store.set(key, persisted)
  return persisted.data
}

export function setCachedValue<T>(
  key: string,
  data: T,
  ttlMs = 30_000,
  persist = false,
): T {
  const entry: CacheEntry<T> = { data, expiresAt: Date.now() + ttlMs }
  store.set(key, entry)
  if (persist) {
    writePersistedEntry(key, entry)
  }
  cacheGeneration.value += 1
  return data
}

export async function fetchWithCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: CacheOptions = {},
): Promise<T> {
  const ttlMs = options.ttlMs ?? 30_000
  const persist = options.persist ?? false
  if (!options.force) {
    const cached = getCachedValue<T>(key, persist)
    if (cached !== undefined) return cached
  }

  const pending = inflight.get(key) as Promise<T> | undefined
  if (pending) return pending

  const requestPromise = fetcher()
    .then((result) => setCachedValue(key, result, ttlMs, persist))
    .finally(() => {
      inflight.delete(key)
    })

  inflight.set(key, requestPromise)
  return requestPromise
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    store.clear()
  } else {
    for (const key of store.keys()) {
      if (key.startsWith(prefix)) {
        store.delete(key)
      }
    }
  }
  clearPersistedEntries(prefix)
  cacheGeneration.value += 1
}

export function useAsyncState() {
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function run<T>(fn: () => Promise<T>): Promise<T> {
    loading.value = true
    error.value = null
    try {
      return await fn()
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Request failed'
      throw err
    } finally {
      loading.value = false
    }
  }

  return { loading, error, run }
}

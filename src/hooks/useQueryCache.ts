import { ref } from 'vue'

interface CacheEntry<T> {
  data: T
  expiresAt: number
}

const store = new Map<string, CacheEntry<unknown>>()
const inflight = new Map<string, Promise<unknown>>()
export const cacheGeneration = ref(0)

export function getCachedValue<T>(key: string): T | undefined {
  const entry = store.get(key)
  if (!entry) return undefined
  if (Date.now() > entry.expiresAt) {
    store.delete(key)
    return undefined
  }
  return entry.data as T
}

export function setCachedValue<T>(
  key: string,
  data: T,
  ttlMs = 30_000,
): T {
  store.set(key, { data, expiresAt: Date.now() + ttlMs })
  cacheGeneration.value += 1
  return data
}

export async function fetchWithCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: { ttlMs?: number; force?: boolean } = {},
): Promise<T> {
  const ttlMs = options.ttlMs ?? 30_000
  if (!options.force) {
    const cached = getCachedValue<T>(key)
    if (cached !== undefined) return cached
  }

  const pending = inflight.get(key) as Promise<T> | undefined
  if (pending) return pending

  const requestPromise = fetcher()
    .then((result) => setCachedValue(key, result, ttlMs))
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

import { LruMap } from '../../internal/lru.js'

// Keys usually include a client uid, so a bounded map keeps apps that create a
// client per request from growing these caches without limit.
/** @internal */
export const promiseCache = /*#__PURE__*/ new LruMap<Promise<any>>(8192)
/** @internal */
export const responseCache = /*#__PURE__*/ new LruMap<{
  created: number
  data: any
}>(8192)

/**
 * Returns the result of a given promise, and caches the result for subsequent
 * invocations against a provided cache key.
 */
export async function withCache<data>(
  fn: () => Promise<data>,
  options: withCache.Options,
): Promise<data> {
  const { cacheKey, cacheTime = Number.POSITIVE_INFINITY } = options

  // If a fresh response exists in the cache, return it without invoking `fn`.
  // `cacheTime` of `0` disables the cache.
  const response = responseCache.get(cacheKey)
  if (response && cacheTime > 0) {
    const age = Date.now() - response.created
    if (age < cacheTime) return response.data
  }

  // Reuse an in-flight promise so concurrent invocations dedupe onto it.
  const promise = promiseCache.get(cacheKey) ?? fn()
  promiseCache.set(cacheKey, promise)

  // A request whose cache entry was cleared or replaced while pending must not
  // overwrite or clear the newer entry.
  try {
    const data = await promise
    if (promiseCache.get(cacheKey) === promise)
      responseCache.set(cacheKey, { created: Date.now(), data })
    return data
  } finally {
    if (promiseCache.get(cacheKey) === promise) promiseCache.delete(cacheKey)
  }
}

export declare namespace withCache {
  type Options = {
    /** The key to cache the data against. */
    cacheKey: string
    /** Time (ms) the cached data stays fresh. @default Infinity */
    cacheTime?: number | undefined
  }
}

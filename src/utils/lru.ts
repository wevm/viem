/**
 * Map with a LRU (Least recently used) policy.
 *
 * Reads and writes move a key to the newest end only once it has aged into
 * the older half of the map. Moving a key means deleting and re-inserting
 * it, and doing that on every hit of the same key makes the engine rebuild
 * the whole table over and over, so a hit costs time proportional to the
 * map's size. A key in the newer half outlives at least half the map before
 * it can be evicted, so recently used keys are still kept.
 *
 * @link https://en.wikipedia.org/wiki/Cache_replacement_policies#LRU
 */
export class LruMap<value = unknown> extends Map<string, value> {
  maxSize: number

  /** Number of moves to the newest end so far. */
  private moves = 0
  /** Value of `moves` when each key last moved to the newest end. */
  private readonly stamps = new Map<string, number>()

  constructor(size: number) {
    super()
    this.maxSize = size
  }

  override get(key: string) {
    const value = super.get(key)
    if (value === undefined && !super.has(key)) return undefined
    if (this.isStale(key)) this.moveToNewest(key, value as value)
    return value
  }

  override set(key: string, value: value) {
    if (super.has(key) && !this.isStale(key)) {
      // Overwriting an existing key keeps its position.
      super.set(key, value)
      return this
    }
    this.moveToNewest(key, value)
    if (this.maxSize && this.size > this.maxSize) {
      const firstKey = super.keys().next().value
      if (firstKey !== undefined) this.delete(firstKey)
    }
    return this
  }

  override delete(key: string) {
    this.stamps.delete(key)
    return super.delete(key)
  }

  override clear() {
    this.stamps.clear()
    super.clear()
  }

  /** Whether `key` may sit in the older half of the map. */
  private isStale(key: string) {
    // Without a bound nothing is evicted, so order does not matter.
    if (!this.maxSize) return false
    // At most `moves - stamp` keys moved after `key`, so that is an upper
    // bound on how many keys are newer than it.
    return this.moves - (this.stamps.get(key) ?? 0) > this.maxSize / 2
  }

  private moveToNewest(key: string, value: value) {
    super.delete(key)
    super.set(key, value)
    this.stamps.set(key, ++this.moves)
  }
}

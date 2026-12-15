/**
 * Map with a LRU (Least recently used) policy.
 *
 * Reads and writes move a key to the newest end only once it may sit in the
 * older half of the map, so a key in the newer half outlives at least half
 * the map before it is evicted. Hits on frequently read keys then leave the
 * map untouched instead of deleting and re-inserting the key each time.
 *
 * @link https://en.wikipedia.org/wiki/Cache_replacement_policies#LRU
 */
export class LruMap<value = unknown> extends Map<string, value> {
  maxSize: number

  /** Number of moves to the newest end so far. */
  private moves = 0
  /**
   * Keys from oldest to newest, kept across consecutive evictions. Every key
   * it yields is evicted, so it skips deleted entries once instead of on every
   * eviction. Moves and deletes drop it, because an idle iterator keeps the
   * map's replaced hash tables, and the entries in them, alive.
   */
  private oldest: MapIterator<string> | undefined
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
      // A key in the newer half keeps its position.
      super.set(key, value)
      return this
    }
    this.moveToNewest(key, value)
    if (this.maxSize && this.size > this.maxSize) {
      const oldest = (this.oldest ??= super.keys())
      this.delete(oldest.next().value!)
      this.oldest = oldest
    }
    return this
  }

  override delete(key: string) {
    this.oldest = undefined
    this.stamps.delete(key)
    return super.delete(key)
  }

  override clear() {
    this.oldest = undefined
    this.stamps.clear()
    super.clear()
  }

  /** Whether `key` may sit in the older half of the map. */
  private isStale(key: string) {
    // Without a bound nothing is evicted, so order does not matter.
    if (!this.maxSize) return false
    // At most `moves - stamp` keys moved after `key`, so at most that many
    // keys are newer than it.
    return this.moves - this.stamps.get(key)! > this.maxSize / 2
  }

  private moveToNewest(key: string, value: value) {
    if (super.delete(key)) this.oldest = undefined
    super.set(key, value)
    this.stamps.set(key, ++this.moves)
  }
}

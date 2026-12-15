import { bench, describe } from 'vitest'

import { LruMap } from './lru.js'

describe('LruMap: read the same key of a full map', () => {
  const cache = new LruMap<number>(8192)
  for (let i = 0; i < 8192; i++) cache.set(`key${i}`, i)

  bench('viem: `LruMap.get`', () => {
    cache.get('key8191')
  })
})

describe('LruMap: read keys across a full map', () => {
  const cache = new LruMap<number>(8192)
  for (let i = 0; i < 8192; i++) cache.set(`key${i}`, i)
  let i = 0

  bench('viem: `LruMap.get`', () => {
    cache.get(`key${i++ % 8192}`)
  })
})

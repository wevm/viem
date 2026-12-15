import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { expect, test } from 'vitest'
import { LruMap } from './lru.js'

test('default', () => {
  const cache = new LruMap(5)
  cache.set('a', 1)
  cache.set('b', 2)
  cache.set('c', 3)
  cache.set('d', 4)
  cache.set('e', 5)
  cache.set('f', 6)
  cache.set('g', 7)
  expect(cache.size).toBe(5)
  expect(cache.has('a')).toBe(false)
  expect(cache.has('b')).toBe(false)
  expect(cache.get('c')).toBe(3)
  expect(cache.get('d')).toBe(4)
  expect(cache.get('e')).toBe(5)
  expect(cache.get('f')).toBe(6)
  expect(cache.get('g')).toBe(7)
})

test('eviction does not exceed maxSize under heavy load', () => {
  const cache = new LruMap<boolean>(100)
  for (let i = 0; i < 10_000; i++) {
    cache.set(`key${i}`, true)
  }
  expect(cache.size).toBe(100)
  expect(cache.has('key0')).toBe(false)
  expect(cache.has('key9999')).toBe(true)
  expect(cache.has('key9900')).toBe(true)
  expect(cache.has('key9899')).toBe(false)
})

test('set existing key refreshes its position', () => {
  const cache = new LruMap(3)
  cache.set('a', 1)
  cache.set('b', 2)
  cache.set('c', 3)
  // Refresh 'a' by re-setting it
  cache.set('a', 10)
  // Now 'b' is the oldest
  cache.set('d', 4)
  expect(cache.has('a')).toBe(true)
  expect(cache.get('a')).toBe(10)
  expect(cache.has('b')).toBe(false)
  expect(cache.has('c')).toBe(true)
  expect(cache.has('d')).toBe(true)
})

test('evicts empty-string key correctly', () => {
  const cache = new LruMap<number>(1)
  cache.set('', 1)
  cache.set('x', 2)
  expect(cache.has('')).toBe(false)
  expect(cache.has('x')).toBe(true)
})

test('update touched keys', () => {
  const cache = new LruMap(5)
  cache.set('a', 1)
  cache.set('b', 2)
  cache.set('c', 3)
  cache.set('d', 4)
  cache.set('e', 5)
  expect(cache.size).toBe(5)
  cache.get('a')
  cache.set('f', 6)
  cache.set('g', 7)
  expect(cache.has('a')).toBe(true)
  expect(cache.has('b')).toBe(false)
  expect(cache.has('c')).toBe(false)
  expect(cache.has('d')).toBe(true)
})

test('keeps a recently read key when the map is full', () => {
  const cache = new LruMap<number>(10)
  for (let i = 0; i < 10; i++) cache.set(`key${i}`, i)

  for (let i = 10; i < 1_000; i++) {
    expect(cache.get('key0')).toBe(0)
    cache.set(`key${i}`, i)
  }

  expect(cache.size).toBe(10)
  expect([...cache.keys()].sort()).toMatchInlineSnapshot(`
    [
      "key0",
      "key991",
      "key992",
      "key993",
      "key994",
      "key995",
      "key996",
      "key997",
      "key998",
      "key999",
    ]
  `)
})

test('reads of a key in the newer half keep its position', () => {
  const cache = new LruMap<number>(10)
  for (let i = 0; i < 10; i++) cache.set(`key${i}`, i)

  for (let i = 0; i < 100; i++) cache.get('key9')

  expect([...cache.keys()]).toMatchInlineSnapshot(`
    [
      "key0",
      "key1",
      "key2",
      "key3",
      "key4",
      "key5",
      "key6",
      "key7",
      "key8",
      "key9",
    ]
  `)
})

test('overwriting a key in the newer half keeps its position', () => {
  const cache = new LruMap<number>(10)
  for (let i = 0; i < 10; i++) cache.set(`key${i}`, i)

  cache.set('key8', 80)

  expect(cache.get('key8')).toBe(80)
  expect([...cache.keys()].slice(-2)).toMatchInlineSnapshot(`
    [
      "key8",
      "key9",
    ]
  `)
})

test('evicts keys in the order they last moved', () => {
  const cache = new LruMap<number>(4)
  cache.set('a', 1)
  cache.set('b', 2)
  cache.set('c', 3)
  cache.set('d', 4)
  cache.set('e', 5)

  cache.get('b')
  cache.delete('c')
  cache.set('f', 6)
  cache.set('g', 7)

  expect([...cache.keys()]).toMatchInlineSnapshot(`
    [
      "e",
      "b",
      "f",
      "g",
    ]
  `)
})

test('reads a stored `undefined` value', () => {
  const cache = new LruMap<number | undefined>(2)

  cache.set('a', undefined)

  expect(cache.has('a')).toBe(true)
  expect(cache.get('a')).toBe(undefined)
  expect(cache.has('b')).toBe(false)
  expect(cache.get('b')).toBe(undefined)
})

test('delete removes a key', () => {
  const cache = new LruMap<number>(4)
  cache.set('a', 1)
  cache.set('b', 2)

  expect(cache.delete('a')).toBe(true)
  expect(cache.delete('a')).toBe(false)
  cache.set('a', 3)

  expect([...cache.keys()]).toMatchInlineSnapshot(`
    [
      "b",
      "a",
    ]
  `)
})

test('releases deleted values once eviction has started', async () => {
  setFlagsFromString('--expose-gc')
  const gc = runInNewContext('gc')
  const cache = new LruMap<object>(64)
  for (let i = 0; i <= 64; i++) cache.set(`key${i}`, {})
  for (const key of [...cache.keys()]) cache.delete(key)

  const refs: WeakRef<object>[] = []
  for (let round = 0; round < 20; round++) {
    for (let i = 0; i < 48; i++) {
      const value = {}
      refs.push(new WeakRef(value))
      cache.set(`${round}-${i}`, value)
    }
    for (const key of [...cache.keys()]) cache.delete(key)
  }
  for (let i = 0; i < 2; i++) {
    await new Promise((resolve) => setTimeout(resolve))
    gc()
  }

  // A plain `Map` can keep the last deleted values, so skip the last round.
  expect(refs.slice(0, -48).filter((ref) => ref.deref()).length).toBe(0)
})

test('clear resets eviction', () => {
  const cache = new LruMap<number>(2)
  cache.set('a', 1)
  cache.set('b', 2)
  cache.set('c', 3)

  cache.clear()
  cache.set('d', 4)
  cache.set('e', 5)
  cache.set('f', 6)

  expect([...cache.keys()]).toMatchInlineSnapshot(`
    [
      "e",
      "f",
    ]
  `)
})

test('without a bound, keeps every key in insertion order', () => {
  const cache = new LruMap<number>(0)
  for (let i = 0; i < 100; i++) cache.set(`key${i}`, i)

  cache.get('key0')
  cache.set('key1', 10)

  expect(cache.size).toBe(100)
  expect([...cache.keys()].slice(0, 2)).toMatchInlineSnapshot(`
    [
      "key0",
      "key1",
    ]
  `)
})

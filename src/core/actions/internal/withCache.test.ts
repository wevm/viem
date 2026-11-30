import { expect, test } from 'vitest'

import { promiseCache, responseCache, withCache } from './withCache.js'

test('behavior: does not cache a pending response after the cache is cleared', async () => {
  let resolve!: (value: string) => void
  const pending = withCache(
    () => new Promise<string>((resolve_) => (resolve = resolve_)),
    { cacheKey: 'cleared' },
  )

  promiseCache.delete('cleared')
  resolve('old')

  expect(await pending).toMatchInlineSnapshot(`"old"`)
  expect(responseCache.get('cleared')).toMatchInlineSnapshot(`undefined`)
})

test('behavior: keeps a newer response when a cleared request resolves later', async () => {
  let resolve!: (value: string) => void
  const pending = withCache(
    () => new Promise<string>((resolve_) => (resolve = resolve_)),
    { cacheKey: 'newer' },
  )

  promiseCache.delete('newer')
  await withCache(async () => 'new', { cacheKey: 'newer' })
  resolve('old')
  await pending

  const cached = await withCache(async () => 'unused', { cacheKey: 'newer' })

  expect(cached).toMatchInlineSnapshot(`"new"`)
})

test('behavior: keeps a newer pending request when a cleared request resolves', async () => {
  let resolveOld!: (value: string) => void
  let resolveNew!: (value: string) => void
  const old = withCache(
    () => new Promise<string>((resolve) => (resolveOld = resolve)),
    { cacheKey: 'pending' },
  )

  promiseCache.delete('pending')
  const pending = withCache(
    () => new Promise<string>((resolve) => (resolveNew = resolve)),
    { cacheKey: 'pending' },
  )
  resolveOld('old')
  await old
  const shared = withCache(async () => 'unused', { cacheKey: 'pending' })
  resolveNew('new')

  expect(await Promise.all([pending, shared])).toMatchInlineSnapshot(`
    [
      "new",
      "new",
    ]
  `)
})

test('behavior: keeps at most 8192 responses', async () => {
  for (let i = 0; i < 8200; i++)
    await withCache(async () => i, { cacheKey: `bounded.${i}` })

  expect({
    first: responseCache.has('bounded.0'),
    last: responseCache.has('bounded.8199'),
    size: responseCache.size,
  }).toMatchInlineSnapshot(`
    {
      "first": false,
      "last": true,
      "size": 8192,
    }
  `)
})

import { beforeEach, describe, expect, test } from 'vitest'

import * as Http from '~test/http.js'
import { uid } from './uid.js'
import { wait } from './wait.js'
import {
  createBatchScheduler,
  dedupeCache,
  getCache,
  responseCache,
  withCache,
  withDedupe,
  withResolvers,
  withRetry,
  withTimeout,
} from './promise.js'

describe('withResolvers', () => {
  test('default', async () => {
    {
      const { promise, resolve } = withResolvers<number>()
      resolve(1)
      await expect(promise).resolves.toBe(1)
    }

    {
      const { promise, reject } = withResolvers<number>()
      reject(new Error('test'))
      await expect(promise).rejects.toThrow('test')
    }
  })
})

describe('createBatchScheduler', () => {
  test('default', async () => {
    const batches: number[][] = []
    const { schedule } = createBatchScheduler({
      id: uid(),
      fn: async (args: number[]) => {
        batches.push(args)
        return args
      },
    })

    const p = []
    p.push(schedule(1))
    p.push(schedule(2))
    p.push(schedule(3))
    p.push(schedule(4))
    await wait(1)
    p.push(schedule(5))
    p.push(schedule(6))
    await wait(1)
    p.push(schedule(7))

    const [x1, x2, x3, x4, x5, x6, x7] = await Promise.all(p)

    expect(x1).toEqual([1, [1, 2, 3, 4]])
    expect(x2).toEqual([2, [1, 2, 3, 4]])
    expect(x3).toEqual([3, [1, 2, 3, 4]])
    expect(x4).toEqual([4, [1, 2, 3, 4]])
    expect(x5).toEqual([5, [5, 6]])
    expect(x6).toEqual([6, [5, 6]])
    expect(x7).toEqual([7, [7]])

    expect(batches).toMatchInlineSnapshot(`
      [
        [
          1,
          2,
          3,
          4,
        ],
        [
          5,
          6,
        ],
        [
          7,
        ],
      ]
    `)
  })

  test('args: id', async () => {
    const batches1: number[][] = []
    const { schedule: schedule1 } = createBatchScheduler({
      id: uid(),
      fn: async (args: number[]) => {
        batches1.push(args)
        return args
      },
    })

    const batches2: number[][] = []
    const { schedule: schedule2 } = createBatchScheduler({
      id: uid(),
      fn: async (args: number[]) => {
        batches2.push(args)
        return args
      },
    })

    const p = []
    p.push(schedule1(1))
    p.push(schedule2(2))
    p.push(schedule1(3))
    p.push(schedule1(4))
    await wait(1)
    p.push(schedule2(5))
    p.push(schedule1(6))
    p.push(schedule2(7))
    p.push(schedule2(8))
    await wait(1)
    p.push(schedule1(9))

    const [x1, x2, x3, x4, x5, x6, x7, x8, x9] = await Promise.all(p)

    expect(x1).toEqual([1, [1, 3, 4]])
    expect(x2).toEqual([2, [2]])
    expect(x3).toEqual([3, [1, 3, 4]])
    expect(x4).toEqual([4, [1, 3, 4]])
    expect(x5).toEqual([5, [5, 7, 8]])
    expect(x6).toEqual([6, [6]])
    expect(x7).toEqual([7, [5, 7, 8]])
    expect(x8).toEqual([8, [5, 7, 8]])
    expect(x9).toEqual([9, [9]])

    expect(batches1).toMatchInlineSnapshot(`
      [
        [
          1,
          3,
          4,
        ],
        [
          6,
        ],
        [
          9,
        ],
      ]
    `)
    expect(batches2).toMatchInlineSnapshot(`
      [
        [
          2,
        ],
        [
          5,
          7,
          8,
        ],
      ]
    `)
  })

  test('args: wait', async () => {
    const { schedule } = createBatchScheduler({
      id: uid(),
      wait: 10,
      fn: async (args: number[]) => args,
    })

    const p = []
    p.push(schedule(1))
    p.push(schedule(2))
    p.push(schedule(3))
    p.push(schedule(4))
    await wait(1)
    p.push(schedule(5))
    p.push(schedule(6))
    await wait(1)
    p.push(schedule(7))
    await wait(10)
    p.push(schedule(8))
    p.push(schedule(9))
    p.push(schedule(10))

    const [x1, x2, x3, x4, x5, x6, x7, x8, x9, x10] = await Promise.all(p)

    expect(x1).toEqual([1, [1, 2, 3, 4, 5, 6, 7]])
    expect(x2).toEqual([2, [1, 2, 3, 4, 5, 6, 7]])
    expect(x3).toEqual([3, [1, 2, 3, 4, 5, 6, 7]])
    expect(x4).toEqual([4, [1, 2, 3, 4, 5, 6, 7]])
    expect(x5).toEqual([5, [1, 2, 3, 4, 5, 6, 7]])
    expect(x6).toEqual([6, [1, 2, 3, 4, 5, 6, 7]])
    expect(x7).toEqual([7, [1, 2, 3, 4, 5, 6, 7]])
    expect(x8).toEqual([8, [8, 9, 10]])
    expect(x9).toEqual([9, [8, 9, 10]])
    expect(x10).toEqual([10, [8, 9, 10]])
  })

  test('args: shouldSplitBatch', async () => {
    const batches: number[][] = []
    const { schedule } = createBatchScheduler({
      id: uid(),
      fn: async (args: number[]) => {
        batches.push(args)
        return args
      },
      shouldSplitBatch: (size) => size > 3,
    })

    const p = []
    p.push(schedule(1))
    p.push(schedule(2))
    p.push(schedule(3))
    p.push(schedule(4))
    p.push(schedule(5))
    p.push(schedule(6))
    p.push(schedule(7))
    p.push(schedule(8))
    p.push(schedule(9))
    p.push(schedule(10))
    await wait(1)
    p.push(schedule(11))
    p.push(schedule(12))
    await wait(1)
    p.push(schedule(13))

    const [x1, x2, x3, x4, x5, x6, x7, x8, x9, x10, x11, x12, x13] =
      await Promise.all(p)

    expect(x1).toEqual([1, [1, 2, 3]])
    expect(x2).toEqual([2, [1, 2, 3]])
    expect(x3).toEqual([3, [1, 2, 3]])
    expect(x4).toEqual([4, [4, 5, 6]])
    expect(x5).toEqual([5, [4, 5, 6]])
    expect(x6).toEqual([6, [4, 5, 6]])
    expect(x7).toEqual([7, [7, 8, 9]])
    expect(x8).toEqual([8, [7, 8, 9]])
    expect(x9).toEqual([9, [7, 8, 9]])
    expect(x10).toEqual([10, [10]])
    expect(x11).toEqual([11, [11, 12]])
    expect(x12).toEqual([12, [11, 12]])
    expect(x13).toEqual([13, [13]])

    expect(batches).toMatchInlineSnapshot(`
      [
        [
          1,
          2,
          3,
        ],
        [
          4,
          5,
          6,
        ],
        [
          7,
          8,
          9,
        ],
        [
          10,
        ],
        [
          11,
          12,
        ],
        [
          13,
        ],
      ]
    `)
  })

  describe('behavior', () => {
    test('complex args', async () => {
      const { schedule } = createBatchScheduler({
        id: uid(),
        fn: async (args) => args,
      })

      const p = []
      p.push(schedule({ x: 1 }))
      p.push(schedule([1, 2]))
      p.push(schedule({ x: 4, y: [1, 2] }))

      const [x1, x2, x3] = await Promise.all(p)

      expect(x1).toEqual([{ x: 1 }, [{ x: 1 }, [1, 2], { x: 4, y: [1, 2] }]])
      expect(x2).toEqual([
        [1, 2],
        [{ x: 1 }, [1, 2], { x: 4, y: [1, 2] }],
      ])
      expect(x3).toEqual([
        { x: 4, y: [1, 2] },
        [{ x: 1 }, [1, 2], { x: 4, y: [1, 2] }],
      ])
    })

    test('complex split batch', async () => {
      const batches: string[][] = []
      const { schedule } = createBatchScheduler({
        id: uid(),
        wait: 16,
        fn: async (args: string[]) => {
          batches.push(args)
          return args
        },
        getSize: (x) => x.length,
        shouldSplitBatch: (size) => size > 20,
      })

      const p = []
      p.push(schedule('hello'))
      p.push(schedule('world'))
      p.push(schedule('this is me'))
      p.push(schedule('life should be'))
      p.push(schedule('fun for everyone'))
      await wait(1)
      p.push(schedule('hello world'))
      p.push(schedule('come and see'))
      p.push(schedule('come'))
      p.push(schedule('and'))
      await wait(16)
      p.push(schedule('see'))
      p.push(schedule('smile'))
      p.push(schedule('just be yourself'))
      p.push(schedule('be happy'))

      const [x1, x2, x3, x4, x5, x6, x7, x8, x9, x10, x11] =
        await Promise.all(p)

      expect(x1).toEqual(['hello', ['hello', 'world', 'this is me']])
      expect(x2).toEqual(['world', ['hello', 'world', 'this is me']])
      expect(x3).toEqual(['this is me', ['hello', 'world', 'this is me']])
      expect(x4).toEqual(['life should be', ['life should be']])
      expect(x5).toEqual(['fun for everyone', ['fun for everyone']])
      expect(x6).toEqual(['hello world', ['hello world']])
      expect(x7).toEqual(['come and see', ['come and see', 'come', 'and']])
      expect(x8).toEqual(['come', ['come and see', 'come', 'and']])
      expect(x9).toEqual(['and', ['come and see', 'come', 'and']])
      expect(x10).toEqual(['see', ['see', 'smile']])
      expect(x11).toEqual(['smile', ['see', 'smile']])

      expect(batches).toMatchInlineSnapshot(`
        [
          [
            "hello",
            "world",
            "this is me",
          ],
          [
            "life should be",
          ],
          [
            "fun for everyone",
          ],
          [
            "hello world",
          ],
          [
            "come and see",
            "come",
            "and",
          ],
          [
            "see",
            "smile",
          ],
          [
            "just be yourself",
          ],
          [
            "be happy",
          ],
        ]
      `)
    })

    test('throws error', async () => {
      const { schedule } = createBatchScheduler({
        id: uid(),
        fn: async (args) => {
          throw new Error(JSON.stringify(args))
        },
      })

      await expect(() =>
        Promise.all([schedule(1), schedule(2), schedule(3), schedule(4)]),
      ).rejects.toThrowErrorMatchingInlineSnapshot('[Error: [1,2,3,4]]')
    })

    test('throws error synchronously', async () => {
      const { schedule } = createBatchScheduler({
        id: uid(),
        fn: (args) => {
          throw new Error(JSON.stringify(args))
        },
      })

      await expect(() =>
        Promise.all([schedule(1), schedule(2), schedule(3), schedule(4)]),
      ).rejects.toThrowErrorMatchingInlineSnapshot('[Error: [1,2,3,4]]')
    })

    test('split flush cancels the pending wait timer', async () => {
      const { schedule } = createBatchScheduler({
        id: uid(),
        wait: 30,
        fn: async (args: number[]) => args,
        shouldSplitBatch: (size) => size > 2,
      })

      const p = [schedule(1), schedule(2)]
      await wait(10)
      // Splits off [1, 2]; the batch for 3 waits 30ms from here.
      p.push(schedule(3))
      // Past the timer armed for [1, 2], before the one armed for 3.
      await wait(25)
      p.push(schedule(4))

      expect(await Promise.all(p)).toMatchInlineSnapshot(`
        [
          [
            1,
            [
              1,
              2,
            ],
          ],
          [
            2,
            [
              1,
              2,
            ],
          ],
          [
            3,
            [
              3,
              4,
            ],
          ],
          [
            4,
            [
              3,
              4,
            ],
          ],
        ]
      `)
    })
  })
})

describe('withCache', () => {
  beforeEach(() => getCache('foo').clear())

  test('caches responses', async () => {
    const produced: string[] = []
    const fn = async () => {
      const value = `bar-${produced.length}`
      produced.push(value)
      return value
    }

    let data = await withCache(fn, { cacheKey: 'foo' })
    expect(data).toBe('bar-0')

    data = await withCache(fn, { cacheKey: 'foo' })
    expect(data).toBe('bar-0')

    expect(produced).toMatchInlineSnapshot(`
      [
        "bar-0",
      ]
    `)
  })

  describe('args: cacheTime', () => {
    test('invalidates when cacheTime = 0', async () => {
      const produced: string[] = []
      const fn = async () => {
        const value = `bar-${produced.length}`
        produced.push(value)
        return value
      }

      let data = await withCache(fn, { cacheKey: 'foo' })
      expect(data).toBe('bar-0')
      data = await withCache(fn, { cacheKey: 'foo', cacheTime: 0 })
      expect(data).toBe('bar-1')
      expect(produced).toMatchInlineSnapshot(`
        [
          "bar-0",
          "bar-1",
        ]
      `)
    })

    test('invalidates when expired', async () => {
      const produced: string[] = []
      const fn = async () => {
        const value = `bar-${produced.length}`
        produced.push(value)
        return value
      }

      let data = await withCache(fn, { cacheKey: 'foo' })
      expect(data).toBe('bar-0')
      data = await withCache(fn, { cacheKey: 'foo' })
      expect(data).toBe('bar-0')

      await wait(150)
      data = await withCache(fn, { cacheKey: 'foo', cacheTime: 100 })
      expect(data).toBe('bar-1')
      expect(produced).toMatchInlineSnapshot(`
        [
          "bar-0",
          "bar-1",
        ]
      `)
    })
  })

  describe('args: cacheKey', () => {
    test('different cacheKeys', async () => {
      const produced: string[] = []
      const fn = async () => {
        const value = `bar-${produced.length}`
        produced.push(value)
        return value
      }

      let data = await withCache(fn, { cacheKey: 'foo' })
      expect(data).toBe('bar-0')
      data = await withCache(fn, { cacheKey: 'baz' })
      expect(data).toBe('bar-1')
      expect(produced).toMatchInlineSnapshot(`
        [
          "bar-0",
          "bar-1",
        ]
      `)
    })
  })

  describe('behavior: caches promises (deduping)', () => {
    test('basic', async () => {
      const produced: string[] = []
      const fn = async () => {
        const value = `bar-${produced.length}`
        produced.push(value)
        return value
      }

      const results = await Promise.all(
        Array.from({ length: 10 }, () => withCache(fn, { cacheKey: 'foo' })),
      )
      expect(results).toMatchInlineSnapshot(`
        [
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
        ]
      `)
      expect(produced).toMatchInlineSnapshot(`
        [
          "bar-0",
        ]
      `)
    })

    test('different cacheKeys', async () => {
      const produced: string[] = []
      const fn = async () => {
        const value = `bar-${produced.length}`
        produced.push(value)
        return value
      }

      const results = await Promise.all([
        ...Array.from({ length: 10 }, () => withCache(fn, { cacheKey: 'foo' })),
        ...Array.from({ length: 10 }, () => withCache(fn, { cacheKey: 'bar' })),
      ])
      expect(results).toMatchInlineSnapshot(`
        [
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-0",
          "bar-1",
          "bar-1",
          "bar-1",
          "bar-1",
          "bar-1",
          "bar-1",
          "bar-1",
          "bar-1",
          "bar-1",
          "bar-1",
        ]
      `)
      expect(produced).toMatchInlineSnapshot(`
        [
          "bar-0",
          "bar-1",
        ]
      `)
    })
  })

  test('behavior: programmatic removal', async () => {
    const produced: string[] = []
    const fn = async () => {
      const value = `bar-${produced.length}`
      produced.push(value)
      return value
    }

    let data = await withCache(fn, { cacheKey: 'foo' })
    expect(data).toBe('bar-0')

    getCache('foo').clear()

    data = await withCache(fn, { cacheKey: 'foo' })
    expect(data).toBe('bar-1')

    expect(produced).toMatchInlineSnapshot(`
      [
        "bar-0",
        "bar-1",
      ]
    `)
  })

  test('behavior: does not cache a pending response after the cache is cleared', async () => {
    let resolve!: (value: string) => void
    const pending = withCache(
      () => new Promise<string>((resolve_) => (resolve = resolve_)),
      { cacheKey: 'foo' },
    )

    getCache('foo').clear()
    resolve('old')

    expect(await pending).toMatchInlineSnapshot(`"old"`)
    expect(getCache<string>('foo').response.get()).toMatchInlineSnapshot(
      `undefined`,
    )
  })

  test('behavior: keeps a newer response when a cleared request resolves later', async () => {
    let resolve!: (value: string) => void
    const pending = withCache(
      () => new Promise<string>((resolve_) => (resolve = resolve_)),
      { cacheKey: 'foo' },
    )

    getCache('foo').clear()
    await withCache(async () => 'new', { cacheKey: 'foo' })
    resolve('old')
    await pending

    const cached = await withCache(async () => 'unused', { cacheKey: 'foo' })

    expect(cached).toMatchInlineSnapshot(`"new"`)
  })

  test('behavior: keeps a newer pending request when a cleared request resolves', async () => {
    let resolveOld!: (value: string) => void
    let resolveNew!: (value: string) => void
    const old = withCache(
      () => new Promise<string>((resolve) => (resolveOld = resolve)),
      { cacheKey: 'foo' },
    )

    getCache('foo').clear()
    const pending = withCache(
      () => new Promise<string>((resolve) => (resolveNew = resolve)),
      { cacheKey: 'foo' },
    )
    resolveOld('old')
    await old
    const shared = withCache(async () => 'unused', { cacheKey: 'foo' })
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
})

describe('withDedupe', () => {
  test('default', async () => {
    const produced: string[] = []
    async function fn() {
      const value = `bar-${produced.length}`
      produced.push(value)
      await wait(100)
      return value
    }

    const id = 'foo'

    const promise_1 = withDedupe(fn, { id })
    const promise_2 = withDedupe(fn, { id })
    expect(promise_1).toBe(promise_2)
    expect(dedupeCache.has(id)).toBe(true)

    const results = await Promise.all([promise_1, promise_2])
    expect(results).toMatchInlineSnapshot(`
      [
        "bar-0",
        "bar-0",
      ]
    `)
    expect(produced).toMatchInlineSnapshot(`
      [
        "bar-0",
      ]
    `)
    expect(dedupeCache.has(id)).toBe(false)
  })

  test('args: enabled', async () => {
    const produced: string[] = []
    async function fn() {
      const value = `bar-${produced.length}`
      produced.push(value)
      await wait(100)
      return value
    }

    const id = 'foo'

    const promise_1 = withDedupe(fn, { id })
    const promise_2 = withDedupe(fn, { id, enabled: false })
    const promise_3 = withDedupe(fn, { id })
    expect(promise_1).not.toBe(promise_2)
    expect(promise_1).toBe(promise_3)
    expect(dedupeCache.has(id)).toBe(true)

    const results = await Promise.all([promise_1, promise_2, promise_3])
    expect(results).toMatchInlineSnapshot(`
      [
        "bar-0",
        "bar-1",
        "bar-0",
      ]
    `)
    expect(produced).toMatchInlineSnapshot(`
      [
        "bar-0",
        "bar-1",
      ]
    `)
    expect(dedupeCache.has(id)).toBe(false)
  })

  test('args: undefined id', async () => {
    const produced: string[] = []
    async function fn() {
      const value = `bar-${produced.length}`
      produced.push(value)
      await wait(100)
      return value
    }

    const id = 'foo'

    const promise_1 = withDedupe(fn, { id })
    const promise_2 = withDedupe(fn, { id: undefined })
    const promise_3 = withDedupe(fn, { id })
    expect(promise_1).not.toBe(promise_2)
    expect(promise_1).toBe(promise_3)
    expect(dedupeCache.has(id)).toBe(true)

    const results = await Promise.all([promise_1, promise_2, promise_3])
    expect(results).toMatchInlineSnapshot(`
      [
        "bar-0",
        "bar-1",
        "bar-0",
      ]
    `)
    expect(produced).toMatchInlineSnapshot(`
      [
        "bar-0",
        "bar-1",
      ]
    `)
    expect(dedupeCache.has(id)).toBe(false)
  })

  test('behavior: errors', async () => {
    const attempts: string[] = []
    async function fn() {
      attempts.push(`attempt-${attempts.length}`)
      await wait(100)
      throw new Error('rekt')
    }

    const id = 'foo'

    const promise_1 = withDedupe(fn, { id })
    const promise_2 = withDedupe(fn, { id })
    expect(dedupeCache.has(id)).toBe(true)

    await expect(() =>
      Promise.all([promise_1, promise_2]),
    ).rejects.toThrowErrorMatchingInlineSnapshot('[Error: rekt]')
    expect(attempts).toMatchInlineSnapshot(`
      [
        "attempt-0",
      ]
    `)
    expect(dedupeCache.has(id)).toBe(false)
  })
})

describe('withRetry', () => {
  test('default', async () => {
    const statuses: number[] = []
    const server = await Http.createServer((_req, res) => {
      statuses.push(500)
      res.writeHead(500)
      res.end()
    })

    await expect(
      withRetry(async () => {
        const response = await fetch(server.url)
        if (response.status === 500) throw new Error('test')
        return response
      }),
    ).rejects.toThrowError('test')
    expect(statuses).toMatchInlineSnapshot(`
      [
        500,
        500,
        500,
      ]
    `)
  })

  test('shouldRetry: retries, and then errors', async () => {
    const statuses: number[] = []
    const server = await Http.createServer((_req, res) => {
      statuses.push(500)
      res.writeHead(500)
      res.end()
    })

    await expect(
      withRetry(
        async () => {
          const response = await fetch(server.url)
          if (response.status === 500) throw new Error('test')
          return response
        },
        { shouldRetry: ({ error }) => error.message === 'test' },
      ),
    ).rejects.toThrowError('test')
    expect(statuses).toMatchInlineSnapshot(`
      [
        500,
        500,
        500,
      ]
    `)
  })

  test('rejects on abort when fn ignores the signal', async () => {
    const controller = new AbortController()
    const promise = withRetry(() => new Promise<never>(() => {}), {
      signal: controller.signal,
    })
    controller.abort(new Error('aborted'))
    await expect(promise).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: aborted]`,
    )
  })

  test('rejects when shouldRetry throws after a retry', async () => {
    await expect(
      Promise.race([
        withRetry(
          async () => {
            throw new Error('fn failed')
          },
          {
            delay: 0,
            shouldRetry: ({ count }) => {
              if (count === 0) return true
              throw new Error('shouldRetry failed')
            },
          },
        ),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('timed out')), 100),
        ),
      ]),
    ).rejects.toThrowError('shouldRetry failed')
  })

  test('rejects when async shouldRetry rejects', async () => {
    await expect(
      Promise.race([
        withRetry(
          async () => {
            throw new Error('fn failed')
          },
          {
            shouldRetry: async () => {
              throw new Error('shouldRetry failed')
            },
          },
        ),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('timed out')), 100),
        ),
      ]),
    ).rejects.toThrowError('shouldRetry failed')
  })

  test('rejects when delay callback throws after a retry', async () => {
    await expect(
      Promise.race([
        withRetry(
          async () => {
            throw new Error('fn failed')
          },
          {
            delay: ({ count }) => {
              if (count === 0) return 0
              throw new Error('delay calculation failed')
            },
          },
        ),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('timed out')), 100),
        ),
      ]),
    ).rejects.toThrowError('delay calculation failed')
  })

  test('shouldRetry: retries, and then succeeds', async () => {
    const statuses: number[] = []
    const server = await Http.createServer((_req, res) => {
      const status = statuses.length === 2 ? 200 : 500
      statuses.push(status)
      if (status === 200) {
        res.writeHead(200, {
          'Content-Type': 'application/json',
        })
        res.end(JSON.stringify({ message: 'success' }))
      } else {
        res.writeHead(500)
        res.end()
      }
    })

    const res = await withRetry(
      async () => {
        const response = await fetch(server.url)
        if (response.status === 500) throw new Error('test')
        return (await response).json()
      },
      {
        retryCount: 3,
        shouldRetry: ({ error }) => error.message === 'test',
      },
    )
    expect(res).toEqual({ message: 'success' })
    expect(statuses).toMatchInlineSnapshot(`
      [
        500,
        500,
        200,
      ]
    `)
  })

  test('aborts mid-retry when the signal aborts', async () => {
    const controller = new AbortController()
    await expect(
      withRetry(
        async () => {
          controller.abort()
          throw new Error('boom')
        },
        { retryCount: 3, signal: controller.signal },
      ),
    ).rejects.toThrow()
  })

  test('rethrows an abort error thrown by the function', async () => {
    await expect(
      withRetry(
        async () => {
          throw new DOMException('aborted', 'AbortError')
        },
        { retryCount: 3 },
      ),
    ).rejects.toThrow()
  })

  test('retryCount', async () => {
    const statuses: number[] = []
    const server = await Http.createServer((_req, res) => {
      statuses.push(500)
      res.writeHead(500)
      res.end()
    })

    await expect(
      withRetry(
        async () => {
          const response = await fetch(server.url)
          if (response.status === 500) throw new Error('test')
          return response
        },
        { retryCount: 1 },
      ),
    ).rejects.toThrowError('test')
    expect(statuses).toMatchInlineSnapshot(`
      [
        500,
        500,
      ]
    `)
  })

  test('delay: number', async () => {
    const start = Date.now()
    let end = 0
    const server = await Http.createServer((_req, res) => {
      end = Date.now() - start
      res.writeHead(500)
      res.end()
    })

    await expect(
      withRetry(
        async () => {
          const response = await fetch(server.url)
          if (response.status === 500) throw new Error('test')
          return response
        },
        { retryCount: 1, delay: 500 },
      ),
    ).rejects.toThrowError('test')
    expect(end > 500 && end < 520).toBe(true)
  })

  test('delay: fn', async () => {
    const start = Date.now()
    let end = 0
    const server = await Http.createServer((_req, res) => {
      end = Date.now() - start
      res.writeHead(500, {
        'Retry-After': 1,
      })
      res.end()
    })

    await expect(
      withRetry(
        async () => {
          const response = await fetch(server.url)
          class TestError extends Error {
            headers: Headers
            constructor(headers: Headers) {
              super('test')
              this.headers = headers
            }
          }
          if (response.status === 500) throw new TestError(response.headers)
          return response
        },
        {
          retryCount: 1,
          delay: ({ error }) => {
            const retryAfter = (error as any).headers.get('Retry-After')
            if (retryAfter?.match(/\d/))
              return Number.parseInt(retryAfter, 10) * 1000
            return 100
          },
        },
      ),
    ).rejects.toThrowError('test')
    expect(end > 1000 && end < 1020).toBe(true)
  })

  test('signal: already aborted', async () => {
    const attempts: string[] = []
    const controller = new AbortController()
    controller.abort()

    await expect(
      withRetry(
        async () => {
          attempts.push(`attempt-${attempts.length}`)
          throw new Error('test')
        },
        { signal: controller.signal },
      ),
    ).rejects.toThrowError('This operation was aborted')
    expect(attempts).toMatchInlineSnapshot(`[]`)
  })

  test('signal: aborted during retry delay', async () => {
    const attempts: string[] = []
    const controller = new AbortController()
    const start = Date.now()

    setTimeout(() => controller.abort(), 50)

    await expect(
      withRetry(
        async () => {
          attempts.push(`attempt-${attempts.length}`)
          throw new Error('test')
        },
        { delay: 1_000, retryCount: 1, signal: controller.signal },
      ),
    ).rejects.toThrowError('This operation was aborted')
    expect(Date.now() - start).toBeLessThan(500)
    expect(attempts).toMatchInlineSnapshot(`
      [
        "attempt-0",
      ]
    `)
  })

  test('signal: aborted with custom reason', async () => {
    const attempts: string[] = []
    const controller = new AbortController()
    const reason = new Error('Custom abort reason')
    controller.abort(reason)

    await expect(
      withRetry(
        async () => {
          attempts.push(`attempt-${attempts.length}`)
          throw new Error('test')
        },
        { signal: controller.signal },
      ),
    ).rejects.toBe(reason)
    expect(attempts).toMatchInlineSnapshot(`[]`)
  })
})

describe('withTimeout', () => {
  test('rejects on timeout when the operation ignores its abort signal', async () => {
    await expect(
      withTimeout(
        async () => {
          await wait(100)
          return 'late result'
        },
        { errorInstance: new Error('timed out'), timeout: 10, signal: true },
      ),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`[Error: timed out]`)
  })

  test('times out correctly', async () => {
    await expect(() =>
      withTimeout(
        async () => {
          await wait(2000)
        },
        { errorInstance: new Error('timed out'), timeout: 500 },
      ),
    ).rejects.toThrowError('timed out')
  })

  test('times out correctly w/ signal', async () => {
    const server = await Http.createServer((_req, res) =>
      setTimeout(() => res.end('wagmi'), 5000),
    )

    await expect(() =>
      withTimeout(
        async ({ signal }) => {
          await fetch(server.url, { signal })
        },
        {
          errorInstance: new Error('timed out'),
          timeout: 500,
          signal: true,
        },
      ),
    ).rejects.toThrowError('timed out')

    server.close()
  })
})

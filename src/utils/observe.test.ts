import { expect, test, vi } from 'vitest'

import { cleanupCache, listenersCache, observe } from './observe.js'
import { wait } from './wait.js'

test('emits data to callbacks', async () => {
  const id = 'mock'
  const callback1 = vi.fn()
  const callback2 = vi.fn()
  const callback3 = vi.fn()

  const emitter = vi.fn(({ emit }) => {
    setTimeout(() => emit({ foo: 'bar' }), 100)
    return () => {
      //
    }
  })

  const unwatch1 = observe(id, { emit: callback1 }, emitter)
  const unwatch2 = observe(id, { emit: callback2 }, emitter)
  const unwatch3 = observe(id, { emit: callback3 }, emitter)

  await wait(100)

  expect(emitter).toHaveBeenCalledOnce()
  expect(callback1).toHaveBeenNthCalledWith(1, { foo: 'bar' })
  expect(callback2).toHaveBeenNthCalledWith(1, { foo: 'bar' })
  expect(callback3).toHaveBeenNthCalledWith(1, { foo: 'bar' })

  unwatch1()
  unwatch2()
  unwatch3()
})

test('scopes to id', async () => {
  const id1 = 'mock'
  const callback1 = vi.fn()
  const emitter1 = vi.fn(({ emit }) => {
    setTimeout(() => emit({ foo: 'bar1' }), 100)
    return () => {
      //
    }
  })
  const unwatch1 = observe(id1, { emit: callback1 }, emitter1)

  const id2 = 'mock2'
  const callback2 = vi.fn()
  const emitter2 = vi.fn(({ emit }) => {
    setTimeout(() => emit({ foo: 'bar2' }), 100)
    return () => {
      //
    }
  })
  const unwatch2 = observe(id2, { emit: callback2 }, emitter2)

  await wait(100)

  expect(emitter1).toHaveBeenCalledTimes(1)
  expect(emitter2).toHaveBeenCalledTimes(1)
  expect(callback1).toHaveBeenNthCalledWith(1, { foo: 'bar1' })
  expect(callback2).toHaveBeenNthCalledWith(1, { foo: 'bar2' })

  unwatch1()
  unwatch2()
})

test('cleans up listeners correctly (staggered unwatch)', async () => {
  const id = 'mock'
  const callback1 = vi.fn()
  const callback2 = vi.fn()
  const callback3 = vi.fn()

  const emitter = vi.fn(({ emit }) => {
    setTimeout(() => emit({ foo: 'bar' }), 100)
    setTimeout(() => emit({ foo: 'bar' }), 200)
    setTimeout(() => emit({ foo: 'bar' }), 300)
    return () => {
      //
    }
  })

  const unwatch1 = observe(id, { emit: callback1 }, emitter)
  const unwatch2 = observe(id, { emit: callback2 }, emitter)
  const unwatch3 = observe(id, { emit: callback3 }, emitter)

  unwatch1()

  expect(emitter).toHaveBeenCalledOnce()

  await wait(100)

  expect(emitter).toHaveBeenCalledOnce()
  expect(callback1).toHaveBeenCalledTimes(0)
  expect(callback2).toHaveBeenCalledTimes(1)

  unwatch2()

  await wait(100)

  expect(emitter).toHaveBeenCalledOnce()
  expect(callback3).toHaveBeenCalledTimes(2)

  unwatch3()
})

test('cleans up listeners correctly (immediately unwatch)', async () => {
  const id = 'mock'
  const callback1 = vi.fn()
  const callback2 = vi.fn()
  const callback3 = vi.fn()

  const emitter = vi.fn(({ emit }) => {
    setTimeout(() => emit({ foo: 'bar' }), 100)
    setTimeout(() => emit({ foo: 'bar' }), 200)
    return () => {
      //
    }
  })

  const unwatch1 = observe(id, { emit: callback1 }, emitter)
  const unwatch2 = observe(id, { emit: callback2 }, emitter)
  const unwatch3 = observe(id, { emit: callback3 }, emitter)

  unwatch1()
  unwatch2()
  unwatch3()

  await wait(300)

  expect(emitter).toHaveBeenCalledOnce()
  expect(callback1).toHaveBeenCalledTimes(0)
  expect(callback2).toHaveBeenCalledTimes(0)
  expect(callback3).toHaveBeenCalledTimes(0)
})

test('cleans up emit function correctly', async () => {
  const id = 'mock'
  const callback = vi.fn()

  let active = true
  const emitter = vi.fn(({ emit }) => {
    setTimeout(() => emit({ foo: 'bar' }), 100)
    setTimeout(() => emit({ foo: 'bar' }), 200)
    setTimeout(() => emit({ foo: 'bar' }), 300)
    return () => {
      active = false
    }
  })

  const unwatch1 = observe(id, { emit: callback }, emitter)
  const unwatch2 = observe(id, { emit: callback }, emitter)
  const unwatch3 = observe(id, { emit: callback }, emitter)

  await wait(100)
  expect(emitter).toHaveBeenCalledTimes(1)
  expect(callback).toHaveBeenNthCalledWith(1, { foo: 'bar' })
  expect(active).toBe(true)

  unwatch1()

  await wait(100)
  expect(emitter).toHaveBeenCalledTimes(1)
  expect(callback).toHaveBeenNthCalledWith(1, { foo: 'bar' })
  expect(active).toBe(true)

  unwatch2()

  await wait(100)
  expect(emitter).toHaveBeenCalledTimes(1)
  expect(callback).toHaveBeenNthCalledWith(1, { foo: 'bar' })
  expect(active).toBe(true)

  unwatch3()

  expect(active).toBe(false)
})

test('cleans up emit function when last listener unwatch', async () => {
  const id = 'mock'
  const callback = vi.fn()
  const cleanup = vi.fn()
  const emitter = vi.fn(({ emit }) => {
    setTimeout(() => emit({ foo: 'bar' }), 100)
    return () => {
      cleanup()
    }
  })

  const unwatch1 = observe(
    id,
    {
      emit: () => {
        unwatch1()
        unwatch1()
        unwatch1()
      },
    },
    emitter,
  )

  const unwatch2 = observe(id, { emit: callback }, emitter)

  await wait(110)

  // Make sure there is no premature call to cleanup
  // as watch2 listener is still subscribed
  expect(cleanup).not.toHaveBeenCalled()

  unwatch2()

  expect(cleanup).toHaveBeenCalledTimes(1)
})

test('removes caches when last listener unwatches', () => {
  const id = 'mock'
  const cleanup = vi.fn()
  const emitter = vi.fn(() => cleanup)

  const unwatch1 = observe(id, { emit: vi.fn() }, emitter)
  const unwatch2 = observe(id, { emit: vi.fn() }, emitter)

  unwatch1()

  expect(listenersCache.get(id)?.current).toHaveLength(1)
  expect(cleanupCache.has(id)).toBe(true)

  unwatch2()

  expect(cleanup).toHaveBeenCalledTimes(1)
  expect(listenersCache.has(id)).toBe(false)
  expect(cleanupCache.has(id)).toBe(false)
})

test('does not reuse cleanup after last listener unwatches', () => {
  const id = 'mock'
  const cleanup = vi.fn()

  observe(id, { emit: vi.fn() }, () => cleanup)()
  expect(cleanup).toHaveBeenCalledTimes(1)

  observe(id, { emit: vi.fn() }, () => {})()
  expect(cleanup).toHaveBeenCalledTimes(1)
})

test('handles async cleanup functions', async () => {
  const id = 'mock'
  const callback = vi.fn()
  const cleanup = vi.fn().mockResolvedValue(undefined)

  const emitter = vi.fn(({ emit }) => {
    setTimeout(() => emit({ foo: 'bar' }), 100)
    return async () => {
      await cleanup()
    }
  })

  const unwatch1 = observe(id, { emit: callback }, emitter)
  const unwatch2 = observe(id, { emit: callback }, emitter)

  await wait(110)
  expect(callback).toHaveBeenCalledTimes(2)
  expect(cleanup).not.toHaveBeenCalled()

  unwatch1()
  expect(cleanup).not.toHaveBeenCalled()

  unwatch2()

  // Give the async cleanup time to execute
  await wait(10)
  expect(cleanup).toHaveBeenCalledTimes(1)
})

test('handles async cleanup errors', async () => {
  const id = 'mock'
  const callback = vi.fn()
  const cleanup = vi.fn().mockRejectedValue(new Error('Cleanup failed'))

  const emitter = vi.fn(({ emit }) => {
    setTimeout(() => emit({ foo: 'bar' }), 100)
    return async () => {
      await cleanup()
    }
  })

  const unwatch = observe(id, { emit: callback }, emitter)

  await wait(110)
  expect(callback).toHaveBeenCalledTimes(1)

  // This should not throw an error even though cleanup fails
  expect(() => unwatch()).not.toThrow()

  // Give the async cleanup time to execute and fail
  await wait(10)
  expect(cleanup).toHaveBeenCalledTimes(1)
})

test('ignores late emissions after the same observer id is reused', () => {
  const events: string[] = []
  let emitOld!: { emit: (value: string) => void }
  const stop = observe(
    'reused',
    { emit: (value: string) => events.push(`old:${value}`) },
    (emit) => {
      emitOld = emit
    },
  )
  stop()

  const stopNew = observe(
    'reused',
    { emit: (value: string) => events.push(`new:${value}`) },
    ({ emit }) => {
      emit('own')
    },
  )
  emitOld.emit('late')
  stopNew()

  expect(events).toMatchInlineSnapshot(`
    [
      "new:own",
    ]
  `)
})

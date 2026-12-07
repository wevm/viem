import { expect, test, vi } from 'vitest'

import type { Hash } from '../../types/misc.js'
import { type ReviewCall, reviewCalls } from './reviewCalls.js'

const blockHash = ('0x' + '11'.repeat(32)) as Hash
const candidate: ReviewCall = {
  account: '0x1111111111111111111111111111111111111111',
  to: '0x2222222222222222222222222222222222222222',
  data: '0x1234',
  value: 0n,
  gas: 21000n,
}

test('preserves ordered alternatives and uses exact canonical selector', async () => {
  const call = vi.fn()
    .mockResolvedValueOnce({ data: '0x1234' })
    .mockRejectedValueOnce(new Error('private RPC URL'))
    .mockResolvedValueOnce({ data: undefined })
  const result = await reviewCalls({ call }, {
    blockHash,
    calls: [candidate, { ...candidate, value: 1n }, candidate],
  })
  expect(result.results).toEqual([
    { status: 'success', data: '0x1234' },
    { status: 'error', reason: 'call_failed' },
    { status: 'success', data: undefined },
  ])
  expect(call).toHaveBeenNthCalledWith(2, {
    ...candidate, value: 1n, blockHash, requireCanonical: true, batch: false,
  })
  expect(JSON.stringify(result)).not.toContain('private RPC URL')
})

test('rejects an invalid later candidate before any calls', async () => {
  const call = vi.fn()
  await expect(reviewCalls({ call }, {
    blockHash, calls: [candidate, { ...candidate, gas: 0n }],
  })).rejects.toThrow('Invalid review candidate')
  await expect(reviewCalls({ call }, {
    blockHash, calls: Array.from({ length: 17 }, () => candidate),
  })).rejects.toThrow()
  expect(call).not.toHaveBeenCalled()
})

test('aborted review does not start further candidates', async () => {
  const controller = new AbortController()
  const call = vi.fn(async () => {
    controller.abort()
    return { data: '0x1234' as const }
  })
  await expect(reviewCalls({ call }, {
    blockHash, calls: [candidate, candidate], signal: controller.signal,
  })).rejects.toThrow()
  expect(call).toHaveBeenCalledTimes(1)
})

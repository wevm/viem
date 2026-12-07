import type { Address } from 'abitype'
import type { Hash, Hex } from '../../types/misc.js'
import type { CallReturnType } from './call.js'

export type ReviewCall = {
  account: Address
  to: Address
  data: Hex
  value: bigint
  gas: bigint
}

type PinnedCall = ReviewCall & {
  blockHash: Hash
  requireCanonical: true
  batch: false
  requestOptions?: { signal: AbortSignal } | undefined
}

export type ReviewCallResult =
  | { status: 'success'; data: Hex | undefined }
  | { status: 'error'; reason: 'call_failed' }

/**
 * Evaluate independent alternatives against the same canonical block.
 * The caller supplies a read-only client with CCIP Read disabled if remote
 * lookups are not acceptable. This does not model sequential execution,
 * verify finality, or authorize a subsequent transaction.
 */
export async function reviewCalls(
  reader: { call(args: PinnedCall): Promise<CallReturnType> },
  parameters: {
    blockHash: Hash
    calls: readonly ReviewCall[]
    signal?: AbortSignal | undefined
  },
): Promise<{ blockHash: Hash; results: ReviewCallResult[] }> {
  const { blockHash, signal } = parameters
  if (!/^0x[0-9a-fA-F]{64}$/.test(blockHash))
    throw new Error('Invalid review block hash')
  if (parameters.calls.length < 1 || parameters.calls.length > 16)
    throw new Error('Review requires between 1 and 16 calls')

  // Copy and validate every candidate before starting any RPC requests.
  const calls = parameters.calls.map(({ account, to, data, value, gas }) => {
    if (
      !/^0x[0-9a-fA-F]{40}$/.test(account) ||
      !/^0x[0-9a-fA-F]{40}$/.test(to) ||
      !/^0x(?:[0-9a-fA-F]{2})*$/.test(data) ||
      data.length > 2 + 128 * 1024 ||
      typeof value !== 'bigint' ||
      value < 0n ||
      value >= 2n ** 256n ||
      typeof gas !== 'bigint' ||
      gas <= 0n ||
      gas >= 2n ** 64n
    )
      throw new Error('Invalid review candidate')
    return { account, to, data, value, gas }
  })
  const results: ReviewCallResult[] = []
  for (const candidate of calls) {
    signal?.throwIfAborted()
    try {
      const result = await reader.call({
        ...candidate,
        blockHash,
        requireCanonical: true,
        batch: false,
        ...(signal ? { requestOptions: { signal } } : {}),
      })
      signal?.throwIfAborted()
      results.push({ status: 'success', data: result.data })
    } catch {
      signal?.throwIfAborted()
      // RPC errors can contain credentials. Do not serialize them into evidence.
      results.push({ status: 'error', reason: 'call_failed' })
    }
  }
  return { blockHash, results }
}

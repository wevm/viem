import * as FrameReceipt from 'ox/FrameReceipt'
import { signFrames } from '../../accounts/utils/internal/signFrameTransaction.js'
import type { Client } from '../../clients/createClient.js'
import { BaseError } from '../../errors/base.js'
import type { Frame } from '../../types/frame.js'
import { formatTransactionRequest } from '../../utils/formatters/transactionRequest.js'
import * as FrameTransaction from './transaction.js'

/** EIP-7825 transaction gas limit cap, which bounds the provisional budgets. */
const maxTransactionGas = 2n ** 24n

/** Whether gas filling must simulate a signed transaction, because a verifier rejects its placeholder. */
export function isRequired(transaction: {
  frames?: readonly Frame[] | undefined
  frameContext?: FrameTransaction.Transaction['frameContext']
}): boolean {
  return !!(
    transaction.frames?.some(
      (frame) =>
        frame.executionGas === undefined || frame.stateGas === undefined,
    ) &&
    transaction.frameContext?.entries.some((entry) =>
      entry.signatures.some(
        (signature) =>
          'simulation' in signature && signature.simulation === 'signature',
      ),
    )
  )
}

/**
 * Fills missing frame gas by simulating signed transactions: one signed with
 * provisional budgets measures each frame, and one signed with the measured
 * budgets confirms that every frame succeeds.
 */
export async function estimate(
  client: Client,
  transaction: FrameTransaction.Transaction,
): Promise<FrameTransaction.Transaction> {
  const missing = transaction.frames.map(
    (frame) => frame.executionGas === undefined || frame.stateGas === undefined,
  )
  const count = BigInt(missing.filter(Boolean).length)
  const withGas = (
    fn: (
      frame: Frame,
      index: number,
    ) => Pick<Frame, 'executionGas' | 'stateGas'>,
  ) =>
    transaction.frames.map((frame, index) =>
      missing[index] ? { ...frame, ...fn(frame, index) } : frame,
    )

  // Fees and the nonce do not change execution, so simulation zeroes fees to skip balance checks.
  const base = {
    ...transaction,
    maxFee: 0n,
    maxPriorityFeePerGas: 0n,
    nonce: transaction.nonce ?? 0,
  }
  const overhead = FrameTransaction.getMaxGas({
    ...base,
    frames: withGas((frame) => ({
      executionGas: frame.executionGas ?? 0n,
      stateGas: frame.stateGas ?? 0n,
    })),
  })
  const budget = (maxTransactionGas - overhead) / (2n * count)

  const initial = await simulate(client, {
    ...base,
    frames: withGas((frame) => ({
      executionGas: frame.executionGas ?? budget,
      stateGas: frame.stateGas ?? budget,
    })),
  })
  const failed = initial.findIndex((result) => result.status !== 'success')
  if (failed !== -1) throw new FrameSimulationError({ index: failed })

  let error: unknown
  for (let attempt = 1n; attempt <= 3n; attempt++) {
    // Headroom covers signature-dependent verification cost and the 63/64 rule for nested calls.
    const frames = withGas((frame, index) => {
      const { executionGasUsed, stateGasUsed } = initial[index]!
      return {
        executionGas:
          frame.executionGas ??
          executionGasUsed + (executionGasUsed * attempt) / 32n,
        stateGas:
          frame.stateGas ?? stateGasUsed + (stateGasUsed * attempt) / 32n,
      }
    })
    const results = await simulate(client, { ...base, frames }).catch((e) => {
      error = e
      return undefined
    })
    if (results?.every((result) => result.status === 'success'))
      return { ...transaction, frames }
  }
  throw new FrameEstimationError({ cause: error })
}

async function simulate(
  client: Client,
  transaction: FrameTransaction.Transaction,
) {
  const signed = await signFrames(transaction)
  const [block] = await client.request({
    method: 'eth_simulateV1',
    params: [
      {
        blockStateCalls: [
          {
            calls: [
              formatTransactionRequest({
                ...signed,
                from: transaction.sender,
              } as Parameters<typeof formatTransactionRequest>[0]),
            ],
          },
        ],
      },
      'latest',
    ],
  })
  type Call = { frameResults?: readonly FrameReceipt.Rpc[] | undefined }
  const call = block?.calls[0] as (typeof block.calls)[number] & Call
  if (call?.error) throw new BaseError(call.error.message)
  if (call?.frameResults?.length !== transaction.frames.length)
    throw new BaseError(
      'Frame gas estimation requires a node that returns frame results from `eth_simulateV1`.',
    )
  return call.frameResults.map(FrameReceipt.fromRpc)
}

class FrameSimulationError extends BaseError {
  override readonly name = 'FrameEstimate.FrameSimulationError'

  constructor(options: { index: number }) {
    super(
      `Frame ${options.index} failed in simulation with provisional gas budgets.`,
    )
  }
}

class FrameEstimationError extends BaseError {
  override readonly name = 'FrameEstimate.FrameEstimationError'

  constructor(options: { cause: unknown }) {
    super(
      'Estimated frame gas budgets failed in simulation after three attempts.',
      { cause: options.cause as BaseError },
    )
  }
}

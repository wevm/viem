import { Frame } from 'viem/frames'
import { expect, test } from 'vitest'
import * as FrameTransaction from './internal/transaction.js'

const account = {
  address: '0x00000000000000000000000000000000000000aa',
  async sign() {
    return `0x${'11'.repeat(7740)}` as const
  },
} as const

const sponsor = '0x00000000000000000000000000000000000000bb'

test('passes its signature index and leaves payment to a sponsor', () => {
  const prepared = FrameTransaction.resolve({
    frames: [
      Frame.from(() => ({
        frame: { mode: 'verify', flags: 'approvePayment', to: sponsor },
        signatures: [
          { scheme: 'secp256k1', signer: sponsor, sign: async () => '0x' },
        ],
      })),
      Frame.leanSphincs({ account, executionGas: 90_000n, stateGas: 0n }),
    ],
  })

  const { data, flags, mode, to } = prepared.frames[1]!
  expect({ data, flags, mode, to }).toMatchInlineSnapshot(`
    {
      "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
      "flags": "approveExecution",
      "mode": "verify",
      "to": "0x00000000000000000000000000000000000000aa",
    }
  `)
})

test('approves execution and payment without a payer', () => {
  const prepared = FrameTransaction.resolve({
    frames: [
      Frame.leanSphincs({ account, executionGas: 90_000n, stateGas: 0n }),
    ],
  })

  expect(prepared.frames[0]?.flags).toMatchInlineSnapshot(
    `"approveExecutionAndPayment"`,
  )
})

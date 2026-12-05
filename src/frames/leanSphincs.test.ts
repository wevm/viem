import { privateKeyToLeanSphincsAccount } from 'viem/accounts'
import { Frame } from 'viem/frames'
import { expect, test } from 'vitest'
import * as FramePrepare from './internal/prepare.js'
import * as FrameTransaction from './internal/transaction.js'

const account = await privateKeyToLeanSphincsAccount(`0x${'11'.repeat(32)}`, {
  address: '0x00000000000000000000000000000000000000aa',
})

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
      Frame.leanSphincs({ account }),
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
    frames: [Frame.leanSphincs({ account })],
  })

  expect(prepared.frames[0]?.flags).toMatchInlineSnapshot(
    `"approveExecutionAndPayment"`,
  )
})

test('approves transactions sent from a leanSPHINCS account', () => {
  const prepared = FramePrepare.prepare(
    { frames: [Frame.calls([{ to: sponsor, value: 1n }])] },
    account,
  )

  expect({
    frames: prepared.frames,
    signatures: prepared.signatures,
  }).toMatchInlineSnapshot(`
    {
      "frames": [
        {
          "data": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "flags": "approveExecutionAndPayment",
          "mode": "verify",
          "to": "0x00000000000000000000000000000000000000aa",
        },
        {
          "mode": "sender",
          "to": "0x00000000000000000000000000000000000000bb",
          "value": 1n,
        },
      ],
      "signatures": [
        {
          "scheme": "arbitrary",
          "signature": "0x",
        },
      ],
    }
  `)
})

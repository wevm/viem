import * as Frame_ox from 'ox/Frame'
import * as Hex_ox from 'ox/Hex'
import * as LeanSphincs from 'ox/LeanSphincs'
import * as TxEnvelopeEip8141 from 'ox/TxEnvelopeEip8141'
import { Account, Frame } from 'viem/frames'
import { expect, test } from 'vitest'
import type { Frame as FrameType } from '../types/frame.js'
import * as FramePrepare from './internal/prepare.js'
import * as FrameTransaction from './internal/transaction.js'

const account = await Account.fromLeanSphincs(`0x${'11'.repeat(32)}`, {
  address: '0x00000000000000000000000000000000000000aa',
})
const leanSphincs = await LeanSphincs.wasm()

const sponsor = '0x00000000000000000000000000000000000000bb'

/** Summarizes frames, replacing proof frame data with its claim and proof size. */
function summarize(frames: readonly FrameType[]) {
  return frames.map((frame) => {
    if (!FrameTransaction.isProof(frame)) return frame
    const { data: _, ...rest } = frame
    const { proof, ...claim } = Frame_ox.toProof(frame)
    return { ...rest, ...claim, proof: Hex_ox.size(proof) }
  })
}

test('default', () => {
  const prepared = FrameTransaction.resolve({
    frames: [
      Frame.leanSphincs({ account, executionGas: 80_000n, stateGas: 1n }),
    ],
  })

  expect(summarize(prepared.frames)).toMatchInlineSnapshot(`
    [
      {
        "commit": false,
        "executionGas": 13300n,
        "key": "0xba8bc144f41d1577acecbe3a3c16aaf471b490ab8596240a003f3f153145d0fa",
        "message": undefined,
        "mode": 3,
        "proof": 7740,
        "stateGas": 0n,
        "to": "0x00000000000000000000000000000000000081a3",
        "verifier": "0x00000000000000000000000000000000000081a3",
      },
      {
        "executionGas": 80000n,
        "flags": "approveExecutionAndPayment",
        "mode": "verify",
        "stateGas": 1n,
        "to": "0x00000000000000000000000000000000000000aa",
      },
    ]
  `)
})

test('leaves payment to a sponsor', () => {
  const prepared = FrameTransaction.resolve({
    frames: [
      Frame.from(() => ({
        frame: { mode: 'verify', flags: 'approvePayment', to: sponsor },
        proofs: [
          {
            key: sponsor,
            verifier: 'secp256k1',
            sign: async () => `0x${'00'.repeat(65)}`,
          },
        ],
      })),
      Frame.leanSphincs({ account }),
    ],
  })

  expect(
    prepared.frames.map((frame) => {
      const { flags, mode, to } = frame
      return { flags, mode, to }
    }),
  ).toMatchInlineSnapshot(`
    [
      {
        "flags": undefined,
        "mode": 3,
        "to": "0x00000000000000000000000000000000000081a1",
      },
      {
        "flags": undefined,
        "mode": 3,
        "to": "0x00000000000000000000000000000000000081a3",
      },
      {
        "flags": "approvePayment",
        "mode": "verify",
        "to": "0x00000000000000000000000000000000000000bb",
      },
      {
        "flags": "approveExecution",
        "mode": "verify",
        "to": "0x00000000000000000000000000000000000000aa",
      },
    ]
  `)
})

test('approves execution and payment beside a peer that approves only execution', () => {
  const prepared = FrameTransaction.resolve({
    frames: [
      { mode: 'verify', flags: 'approveExecution', to: sponsor },
      Frame.leanSphincs({ account }),
    ],
  })

  expect(prepared.frames.map((frame) => frame.flags)).toMatchInlineSnapshot(`
    [
      undefined,
      "approveExecution",
      "approveExecutionAndPayment",
    ]
  `)
})

test('approves transactions sent from a leanSPHINCS account', () => {
  const prepared = FramePrepare.prepare(
    { frames: [Frame.calls([{ to: sponsor, value: 1n }])] },
    account,
  )

  expect(summarize(prepared.frames)).toMatchInlineSnapshot(`
    [
      {
        "commit": false,
        "executionGas": 13300n,
        "key": "0xba8bc144f41d1577acecbe3a3c16aaf471b490ab8596240a003f3f153145d0fa",
        "message": undefined,
        "mode": 3,
        "proof": 7740,
        "stateGas": 0n,
        "to": "0x00000000000000000000000000000000000081a3",
        "verifier": "0x00000000000000000000000000000000000081a3",
      },
      {
        "flags": "approveExecutionAndPayment",
        "mode": "verify",
        "to": "0x00000000000000000000000000000000000000aa",
      },
      {
        "mode": "sender",
        "to": "0x00000000000000000000000000000000000000bb",
        "value": 1n,
      },
    ]
  `)
})

test('proves a leanSPHINCS signature over the signature hash', async () => {
  const prepared = FrameTransaction.resolve({
    chainId: 8141,
    frames: [
      Frame.leanSphincs({ account, executionGas: 80_000n, stateGas: 0n }),
      Frame.calls([
        { to: sponsor, value: 1n, executionGas: 100n, stateGas: 0n },
      ]),
    ],
    maxFee: 20n,
    maxPriorityFeePerGas: 1n,
    nonce: 0,
    sender: account.address,
  })

  const serialized = await account.signTransaction(prepared)
  const envelope = TxEnvelopeEip8141.deserialize(
    serialized as TxEnvelopeEip8141.Serialized,
  )
  const payload = TxEnvelopeEip8141.getSignPayload(envelope)
  const { proof, ...claim } = Frame_ox.toProof(envelope.frames[0]!)

  expect(claim).toMatchInlineSnapshot(`
    {
      "commit": false,
      "key": "0xba8bc144f41d1577acecbe3a3c16aaf471b490ab8596240a003f3f153145d0fa",
      "message": undefined,
      "verifier": "0x00000000000000000000000000000000000081a3",
    }
  `)
  expect({
    valid: leanSphincs.verify({
      payload,
      publicKey: account.publicKey,
      signature: proof,
    }),
    validForTransactionHash: leanSphincs.verify({
      payload: TxEnvelopeEip8141.hash(envelope),
      publicKey: account.publicKey,
      signature: proof,
    }),
  }).toMatchInlineSnapshot(`
    {
      "valid": true,
      "validForTransactionHash": false,
    }
  `)
})

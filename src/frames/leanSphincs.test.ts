import * as Hex_ox from 'ox/Hex'
import * as LeanSphincs from 'ox/LeanSphincs'
import * as TxEnvelopeEip8141 from 'ox/TxEnvelopeEip8141'
import { Account, Frame } from 'viem/frames'
import { expect, test } from 'vitest'
import type {
  FrameProof as FrameProofType,
  Frame as FrameType,
} from '../types/frame.js'
import * as FramePrepare from './internal/prepare.js'
import * as FrameTransaction from './internal/transaction.js'

const account = await Account.fromLeanSphincs(`0x${'11'.repeat(32)}`, {
  address: '0x00000000000000000000000000000000000000aa',
})
const leanSphincs = await LeanSphincs.wasm()

const sponsor = '0x00000000000000000000000000000000000000bb'

/** Summarizes a transaction, replacing each proof with its byte size. */
function summarize(transaction: {
  frames: readonly FrameType[]
  proofs?: readonly FrameProofType[] | undefined
}) {
  const { frames, proofs } = transaction
  return {
    frames,
    proofs: proofs?.map((proof) => ({
      ...proof,
      proof: Hex_ox.size(proof.proof),
    })),
  }
}

test('default', () => {
  const prepared = FrameTransaction.resolve({
    frames: [
      Frame.leanSphincs({ account, executionGas: 80_000n, stateGas: 1n }),
    ],
  })

  expect(summarize(prepared)).toMatchInlineSnapshot(`
    {
      "frames": [
        {
          "executionGas": 80000n,
          "flags": "approveExecutionAndPayment",
          "mode": "verify",
          "stateGas": 1n,
          "to": "0x00000000000000000000000000000000000000aa",
        },
      ],
      "proofs": [
        {
          "commit": false,
          "executionGas": 13300n,
          "key": "0xba8bc144f41d1577acecbe3a3c16aaf471b490ab8596240a003f3f153145d0fa",
          "proof": 7740,
          "verifier": "0x00000000000000000000000000000000000081a3",
        },
      ],
    }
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

  expect({
    frames: prepared.frames.map((frame) => {
      const { flags, mode, to } = frame
      return { flags, mode, to }
    }),
    verifiers: prepared.proofs?.map((proof) => proof.verifier),
  }).toMatchInlineSnapshot(`
    {
      "frames": [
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
      ],
      "verifiers": [
        "0x00000000000000000000000000000000000081a1",
        "0x00000000000000000000000000000000000081a3",
      ],
    }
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

  expect(summarize(prepared)).toMatchInlineSnapshot(`
    {
      "frames": [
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
      ],
      "proofs": [
        {
          "commit": false,
          "executionGas": 13300n,
          "key": "0xba8bc144f41d1577acecbe3a3c16aaf471b490ab8596240a003f3f153145d0fa",
          "proof": 7740,
          "verifier": "0x00000000000000000000000000000000000081a3",
        },
      ],
    }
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
  const { proof, ...claim } = envelope.proofs![0]!

  expect(claim).toMatchInlineSnapshot(`
    {
      "commit": false,
      "executionGas": 13300n,
      "key": "0xba8bc144f41d1577acecbe3a3c16aaf471b490ab8596240a003f3f153145d0fa",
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

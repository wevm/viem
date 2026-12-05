import * as Hex_ox from 'ox/Hex'
import * as Secp256k1 from 'ox/Secp256k1'
import * as TxEnvelopeEip8141 from 'ox/TxEnvelopeEip8141'
import { privateKeyToAccount } from 'viem/accounts'
import { Frame } from 'viem/frames'
import { expect, test } from 'vitest'
import * as FrameTransaction from './internal/transaction.js'

const privateKey =
  '0x0000000000000000000000000000000000000000000000000000000000000001'
const account = privateKeyToAccount(privateKey)

test('default', () => {
  const prepared = FrameTransaction.resolve({
    frames: [Frame.verify({ account, executionGas: 50_000n, stateGas: 1n })],
  })

  expect({
    frames: prepared.frames,
    proofs: prepared.proofs,
  }).toMatchInlineSnapshot(`
    {
      "frames": [
        {
          "executionGas": 50000n,
          "flags": "approveExecutionAndPayment",
          "mode": "verify",
          "stateGas": 1n,
          "to": "0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf",
        },
      ],
      "proofs": [
        {
          "commit": false,
          "executionGas": 3100n,
          "key": "0x0000000000000000000000007e5f4552091a69125d5dfcb7b8c2659029395bdf",
          "proof": "0x0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
          "verifier": "0x00000000000000000000000000000000000081a1",
        },
      ],
    }
  `)
})

test('approves execution only when a peer approves payment', () => {
  const flags = [
    0,
    1,
    2,
    3,
    'none',
    'approveExecution',
    'approvePayment',
    'approveExecutionAndPayment',
  ] as const

  const result = Object.fromEntries(
    flags.map((flags) => {
      const prepared = FrameTransaction.resolve({
        frames: [
          Frame.verify({ account }),
          { mode: 'verify' as const, flags, to: account.address },
        ],
      })
      return [flags, prepared.frames.map((frame) => frame.flags)]
    }),
  )

  expect(result).toMatchInlineSnapshot(`
    {
      "0": [
        "approveExecutionAndPayment",
        0,
      ],
      "1": [
        "approveExecution",
        1,
      ],
      "2": [
        "approveExecutionAndPayment",
        2,
      ],
      "3": [
        "approveExecution",
        3,
      ],
      "approveExecution": [
        "approveExecutionAndPayment",
        "approveExecution",
      ],
      "approveExecutionAndPayment": [
        "approveExecution",
        "approveExecutionAndPayment",
      ],
      "approvePayment": [
        "approveExecution",
        "approvePayment",
      ],
      "none": [
        "approveExecutionAndPayment",
        "none",
      ],
    }
  `)
})

test('approves execution only when a frame helper approves payment', () => {
  const sponsor = Frame.from(() => ({
    frame: {
      mode: 'verify',
      flags: 'approvePayment',
      to: '0x00000000000000000000000000000000000000bb',
    },
  }))

  const prepared = FrameTransaction.resolve({
    frames: [Frame.verify({ account }), sponsor],
  })

  expect(prepared.frames.map((frame) => frame.flags)).toMatchInlineSnapshot(`
    [
      "approveExecution",
      "approvePayment",
    ]
  `)
})

test('keeps its own combined approval when resolved again', () => {
  const prepared = FrameTransaction.resolve({
    frames: [Frame.verify({ account })],
  })

  expect(
    FrameTransaction.resolve(prepared).frames[0]?.flags,
  ).toMatchInlineSnapshot(`"approveExecutionAndPayment"`)
})

test('proves a secp256k1 signature over the signature hash', async () => {
  const prepared = FrameTransaction.resolve({
    chainId: 8141,
    frames: [Frame.verify({ account, executionGas: 50_000n, stateGas: 0n })],
    maxFee: 20n,
    maxPriorityFeePerGas: 1n,
    nonce: 0,
    sender: account.address,
  })

  const signed = await Frame.sign(prepared.frames[0]!, {
    transaction: prepared,
  })
  const payload = TxEnvelopeEip8141.getSignPayload({
    chainId: 8141,
    frames: prepared.frames,
    maxFee: 20n,
    maxPriorityFeePerGas: 1n,
    nonce: 0n,
    nonceKeys: [],
    proofs: prepared.proofs,
    sender: account.address,
  })
  const { r, s, yParity } = Secp256k1.sign({ payload, privateKey })

  expect(signed.hash).toBe(payload)
  expect(signed.proofs).toEqual([
    Hex_ox.concat(
      Hex_ox.fromNumber(yParity, { size: 1 }),
      Hex_ox.fromNumber(r, { size: 32 }),
      Hex_ox.fromNumber(s, { size: 32 }),
    ),
  ])
  expect(prepared.proofs![0]).toMatchInlineSnapshot(`
    {
      "commit": false,
      "executionGas": 3100n,
      "key": "0x0000000000000000000000007e5f4552091a69125d5dfcb7b8c2659029395bdf",
      "proof": "0x0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
      "verifier": "0x00000000000000000000000000000000000081a1",
    }
  `)
})

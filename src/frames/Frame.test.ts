import * as FrameProof_ox from 'ox/FrameProof'
import * as Hex_ox from 'ox/Hex'
import * as Secp256k1 from 'ox/Secp256k1'
import * as TxEnvelopeEip8141 from 'ox/TxEnvelopeEip8141'
import {
  formatTransactionRequest,
  parseTransaction,
  serializeTransaction,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { calls, Frame, verify } from 'viem/frames'
import { describe, expect, test } from 'vitest'
import { accounts } from '~test/constants.js'
import type { FrameProof, Frame as FrameType } from '../types/frame.js'
import type { Hex } from '../types/misc.js'
import * as FrameTransaction from './internal/transaction.js'

const account = privateKeyToAccount(accounts[0].privateKey)
const verifier = '0x00000000000000000000000000000000000000cc'
const key = `0x${'aa'.repeat(32)}` as const
const message = `0x${'11'.repeat(32)}` as const
const zero32 = `0x${'00'.repeat(32)}` as const

function transaction(frames: readonly Frame.Input[] = [verifyFrame()]) {
  return FrameTransaction.resolve({
    chainId: 8141,
    frames,
    maxFee: 20n,
    maxPriorityFeePerGas: 1n,
    nonce: 0,
    sender: account.address,
  })
}

function verifyFrame() {
  return verify({ account, executionGas: 50_000n, stateGas: 0n })
}

/** Builds the ox envelope of a resolved transaction. */
function toEnvelope(request: {
  chainId?: number | undefined
  frames: readonly FrameType[]
  proofs?: readonly FrameProof[] | undefined
  maxFee?: bigint | undefined
  maxPriorityFeePerGas?: bigint | undefined
  nonce?: number | undefined
  nonceKeys?: readonly bigint[] | undefined
  sender?: Hex | undefined
}) {
  return TxEnvelopeEip8141.from({
    chainId: request.chainId!,
    frames: request.frames,
    maxFee: request.maxFee,
    maxPriorityFeePerGas: request.maxPriorityFeePerGas,
    nonce: BigInt(request.nonce ?? 0),
    nonceKeys: request.nonceKeys ?? [],
    proofs: request.proofs,
    sender: request.sender!,
  })
}

/** Recovers the signer of a protocol secp256k1 proof (`yParity || r || s`). */
function recover(payload: Hex, proof: Hex) {
  return Secp256k1.recoverAddress({
    payload,
    signature: {
      yParity: Hex_ox.toNumber(Hex_ox.slice(proof, 0, 1)),
      r: Hex_ox.toBigInt(Hex_ox.slice(proof, 1, 33)),
      s: Hex_ox.toBigInt(Hex_ox.slice(proof, 33, 65)),
    },
  })
}

/** A frame whose proofs prove claims against a contract verifier. */
function custom(proofs: readonly Frame.Proof[]) {
  return Frame.from(() => ({
    frame: { mode: 'default', executionGas: 100n, stateGas: 0n },
    proofs,
  }))
}

describe('sign', () => {
  test('default', async () => {
    const prepared = transaction()

    const signed = await Frame.sign(prepared.frames[0]!, {
      transaction: prepared,
    })
    const request = FrameTransaction.resolve({
      ...prepared,
      frames: [signed],
    })
    const payload = TxEnvelopeEip8141.getSignPayload(toEnvelope(request))
    const proof = request.proofs![0]!

    expect(signed.hash).toBe(payload)
    expect(signed.proofs).toEqual([proof.proof])
    expect(Hex_ox.size(proof.proof)).toMatchInlineSnapshot(`65`)
    expect(recover(payload, proof.proof)).toBe(account.address.toLowerCase())
    expect(proof.key.toLowerCase()).toBe(
      Hex_ox.padLeft(account.address, 32).toLowerCase(),
    )
    expect(proof.verifier).toBe(FrameProof_ox.verifiers.secp256k1)
  })

  test('requires preparation', async () => {
    const request = transaction()

    await expect(
      Frame.sign(request.frames[0]!, {
        transaction: { ...request, nonce: undefined },
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: transaction hashing requires \`chainId\`, \`nonce\`, fee parameters, and gas budgets for every frame and proof. Call \`prepareTransactionRequest\` first.

      Version: viem@x.y.z]
    `)
  })

  test('rejects a frame from another transaction', async () => {
    await expect(
      Frame.sign(transaction().frames[0]!, { transaction: transaction() }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: \`frame\` must reference a prepared transaction frame with allocated signing callbacks.

      Version: viem@x.y.z]
    `)
  })

  test('rejects a frame without signing callbacks', async () => {
    const prepared = transaction([
      verifyFrame(),
      { mode: 'sender', executionGas: 100n, stateGas: 0n },
    ])

    await expect(
      Frame.sign(prepared.frames[1]!, { transaction: prepared }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: \`frame\` must reference a prepared transaction frame with allocated signing callbacks.

      Version: viem@x.y.z]
    `)
  })

  test('preserves the prepared transaction and returns a cached signed frame', async () => {
    const prepared = transaction()
    const before = prepared.frames.map((frame) => ({ ...frame }))

    const signed = await Frame.sign(prepared.frames[0]!, {
      transaction: prepared,
    })
    const request = { ...prepared, frames: [signed] }

    expect(prepared.frames).toEqual(before)
    expect(signed.frame).toBe(prepared.frames[0])
    expect(Object.keys(signed)).toMatchInlineSnapshot(`
      [
        "frame",
        "proofs",
        "hash",
      ]
    `)
    expect(await Frame.sign(signed, { transaction: request })).toBe(signed)
  })

  test('returns the signed proofs of a frame in a signed transaction', async () => {
    const prepared = transaction()
    const signed = await Frame.sign(prepared.frames[0]!, {
      transaction: prepared,
    })
    const request = FrameTransaction.resolve({
      ...prepared,
      frames: [signed],
    })

    const again = await Frame.sign(request.frames[0]!, { transaction: request })

    expect(again).toEqual(signed)
  })

  test('rejects a modified transaction after signing', async () => {
    const prepared = transaction()
    const signed = await Frame.sign(prepared.frames[0]!, {
      transaction: prepared,
    })
    const request = { ...prepared, frames: [signed] }

    await expect(
      Frame.sign(signed, { transaction: { ...request, chainId: 1 } }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: transaction hash differs from the signed frame hash. Prepare and sign the modified transaction again.

      Version: viem@x.y.z]
    `)
    expect(() =>
      FrameTransaction.resolve({
        ...request,
        frames: [
          { ...signed, frame: { ...signed.frame, flags: 'approvePayment' } },
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: transaction hash differs from the signed frame hash. Prepare and sign the modified transaction again.

      Version: viem@x.y.z]
    `)
  })

  test('requires the original context and proof count', async () => {
    const prepared = transaction()
    const signed = await Frame.sign(prepared.frames[0]!, {
      transaction: prepared,
    })

    expect(() =>
      FrameTransaction.resolve({
        ...prepared,
        frameContext: undefined,
        frames: [signed],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: signed frames require the prepared transaction they were signed against.

      Version: viem@x.y.z]
    `)
    expect(() =>
      FrameTransaction.resolve({
        ...prepared,
        frames: [{ ...signed, proofs: [] }],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: signed frame index or proof count differs from its prepared allocation.

      Version: viem@x.y.z]
    `)
  })

  test('signs explicit-message proofs before signature-hash proofs', async () => {
    const prepared = transaction([
      custom([
        {
          executionGas: 10_000n,
          key,
          placeholder: `0x${'00'.repeat(64)}`,
          verifier,
          async sign(options) {
            const { hash, transaction } = options

            // Carries the explicit-message proof it observed at signing time.
            return Hex_ox.concat(hash, transaction.proofs![1]!.proof)
          },
        },
        {
          executionGas: 10_000n,
          key,
          message,
          placeholder: zero32,
          verifier,
          async sign(options) {
            const { hash } = options

            return hash
          },
        },
      ]),
    ])

    const signed = await Frame.sign(prepared.frames[0]!, {
      transaction: prepared,
    })
    const request = FrameTransaction.resolve({
      ...prepared,
      frames: [signed],
    })
    const payload = TxEnvelopeEip8141.getSignPayload(toEnvelope(request))

    expect(signed.hash).toBe(payload)
    expect(signed.proofs).toEqual([Hex_ox.concat(payload, message), message])
    expect(
      request.proofs!.map((value) => {
        const { proof, ...claim } = value
        return { ...claim, proof: Hex_ox.size(proof) }
      }),
    ).toMatchInlineSnapshot(`
      [
        {
          "commit": false,
          "executionGas": 10000n,
          "key": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          "proof": 64,
          "verifier": "0x00000000000000000000000000000000000000cc",
        },
        {
          "commit": false,
          "executionGas": 10000n,
          "key": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          "message": "0x1111111111111111111111111111111111111111111111111111111111111111",
          "proof": 32,
          "verifier": "0x00000000000000000000000000000000000000cc",
        },
      ]
    `)
  })

  test('payloadsOnly signs only explicit-message proofs', async () => {
    const prepared = transaction([
      custom([
        {
          executionGas: 10_000n,
          key,
          placeholder: zero32,
          verifier,
          async sign() {
            return `0x${'ff'.repeat(32)}`
          },
        },
        {
          executionGas: 10_000n,
          key,
          message,
          placeholder: zero32,
          verifier,
          async sign(options) {
            const { hash } = options

            return hash
          },
        },
      ]),
    ])

    const signed = await Frame.sign(prepared.frames[0]!, {
      transaction: prepared,
      payloadsOnly: true,
    })

    expect(signed).toEqual({
      frame: prepared.frames[0],
      proofs: [zero32, message],
    })
  })

  test('commits committed proof digests to the signature hash', async () => {
    const prepared = transaction([
      custom([
        {
          executionGas: 10_000n,
          key,
          placeholder: zero32,
          verifier,
          async sign(options) {
            const { hash } = options

            return hash
          },
        },
        {
          commit: true,
          executionGas: 10_000n,
          key,
          message,
          placeholder: '0x00000000',
          verifier,
          async sign() {
            return '0xdeadbeef'
          },
        },
      ]),
    ])

    const signed = await Frame.sign(prepared.frames[0]!, {
      transaction: prepared,
    })
    const request = FrameTransaction.resolve({
      ...prepared,
      frames: [signed],
    })
    const payload = TxEnvelopeEip8141.getSignPayload(toEnvelope(request))
    const unsigned = TxEnvelopeEip8141.getSignPayload(toEnvelope(prepared))

    expect(signed.proofs).toEqual([payload, '0xdeadbeef'])
    expect(payload).not.toBe(unsigned)
    expect(request.proofs![1]).toMatchInlineSnapshot(`
      {
        "commit": true,
        "executionGas": 10000n,
        "key": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        "message": "0x1111111111111111111111111111111111111111111111111111111111111111",
        "proof": "0xdeadbeef",
        "verifier": "0x00000000000000000000000000000000000000cc",
      }
    `)
  })

  test('requires committed proofs of other frames first', async () => {
    const committed = custom([
      {
        commit: true,
        executionGas: 10_000n,
        key,
        message,
        placeholder: '0x00000000',
        verifier,
        async sign() {
          return '0xdeadbeef'
        },
      },
    ])
    const prepared = transaction([verifyFrame(), committed])

    await expect(
      Frame.sign(prepared.frames[0]!, { transaction: prepared }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: committed proofs must be populated before signature-hash proofs.

      Version: viem@x.y.z]
    `)

    const serialized = await account.signTransaction(prepared)
    const envelope = TxEnvelopeEip8141.deserialize(
      serialized as TxEnvelopeEip8141.Serialized,
    )
    const payload = TxEnvelopeEip8141.getSignPayload(envelope)
    const [secp256k1, digest] = envelope.proofs!.map((proof) => proof.proof)

    expect(digest).toBe('0xdeadbeef')
    expect(recover(payload, secp256k1!)).toBe(account.address.toLowerCase())
  })

  test('error: signature-hash proof changes its placeholder length', async () => {
    const prepared = transaction([
      custom([
        {
          executionGas: 10_000n,
          key,
          placeholder: zero32,
          verifier,
          async sign() {
            return '0xaa'
          },
        },
      ]),
    ])

    await expect(
      Frame.sign(prepared.frames[0]!, { transaction: prepared }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: a proof must have the byte length of its placeholder, which the signing hash and maxFee account for.

      Version: viem@x.y.z]
    `)
  })

  test('error: proof callback returns no proof', async () => {
    const prepared = transaction([
      custom([
        {
          executionGas: 10_000n,
          key,
          verifier,
          async sign() {
            return undefined as never
          },
        },
      ]),
    ])

    await expect(
      Frame.sign(prepared.frames[0]!, { transaction: prepared }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: a proof callback returned no proof.

      Version: viem@x.y.z]
    `)
  })
})

test('account signing serializes proofs through a custom serializer', async () => {
  const serialized = await account.signTransaction(transaction(), {
    serializer(request) {
      expect(request.proofs![0]!.proof).toMatch(/^0x0[01][0-9a-f]{128}$/)
      return serializeTransaction(request)
    },
  })

  const parsed = parseTransaction(serialized)

  expect(parsed.type).toBe('eip8141')
  expect(
    recover(
      TxEnvelopeEip8141.getSignPayload(
        TxEnvelopeEip8141.deserialize(
          serialized as TxEnvelopeEip8141.Serialized,
        ),
      ),
      parsed.proofs![0]!.proof,
    ),
  ).toBe(account.address.toLowerCase())
})

test('retains filled gas and prepared calldata through signing', async () => {
  const prepared = transaction([
    verifyFrame(),
    Frame.from(() => ({ frame: { mode: 'sender', data: '0x1234' } })),
  ])
  const filled = {
    ...prepared,
    frames: [
      prepared.frames[0]!,
      { ...prepared.frames[1]!, executionGas: 100n, stateGas: 0n },
    ],
  }

  const resolved = FrameTransaction.resolve(filled)
  const serialized = await account.signTransaction(resolved)

  expect(prepared.frames[1]).not.toHaveProperty('executionGas')
  expect(parseTransaction(serialized).frames?.[1]).toMatchInlineSnapshot(`
    {
      "data": "0x1234",
      "executionGas": 100n,
      "flags": 0,
      "mode": 2,
      "stateGas": 0n,
      "value": 0n,
    }
  `)
})

describe('from', () => {
  test('returns the definition directly and resolves it into protocol frames', () => {
    const definition: Frame.Frame = () => ({
      frame: { mode: 'sender', value: 1n },
    })

    const helper = Frame.from(definition)

    expect(helper).toBe(definition)
    expect(
      FrameTransaction.resolve({ frames: [helper] }).frames,
    ).toMatchInlineSnapshot(`
      [
        {
          "mode": "sender",
          "value": 1n,
        },
      ]
    `)
  })

  test('formats definition functions without exposing callbacks', () => {
    const helper = Frame.from(() => ({ frame: { mode: 'sender', value: 1n } }))

    expect(
      formatTransactionRequest({ frames: [helper] }),
    ).toMatchInlineSnapshot(`
      {
        "frames": [
          {
            "data": "0x",
            "flags": "0x0",
            "mode": "0x2",
            "value": "0x1",
          },
        ],
        "nonceKeys": [],
        "type": "0x6",
      }
    `)
  })

  test('allocates proofs for declared proofs', () => {
    const prepared = transaction()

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
            "stateGas": 0n,
            "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          },
        ],
        "proofs": [
          {
            "commit": false,
            "executionGas": 3100n,
            "key": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
            "proof": "0x0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
            "verifier": "0x00000000000000000000000000000000000081a1",
          },
        ],
      }
    `)
  })

  test('keeps supplied proofs ahead of declared proofs', () => {
    const supplied = FrameProof_ox.from({
      key,
      proof: '0x1234',
      verifier,
      executionGas: 1n,
    })

    const prepared = FrameTransaction.resolve({
      frames: [verifyFrame()],
      proofs: [supplied],
    })

    expect({
      frames: prepared.frames.map((frame) => {
        const { mode, to } = frame
        return { mode, to }
      }),
      proofs: prepared.proofs!.map((proof) => {
        const { proof: value, verifier } = proof
        return { proof: Hex_ox.size(value), verifier }
      }),
    }).toMatchInlineSnapshot(`
      {
        "frames": [
          {
            "mode": "verify",
            "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          },
        ],
        "proofs": [
          {
            "proof": 2,
            "verifier": "0x00000000000000000000000000000000000000cc",
          },
          {
            "proof": 65,
            "verifier": "0x00000000000000000000000000000000000081a1",
          },
        ],
      }
    `)
  })

  test('expands multiple frames', () => {
    const prepared = FrameTransaction.resolve({
      frames: [
        Frame.from(() => ({
          frames: [
            { mode: 'sender', to: account.address, value: 1n },
            { mode: 'sender', to: account.address, value: 2n },
          ],
        })),
      ],
    })

    expect(prepared.frames).toMatchInlineSnapshot(`
      [
        {
          "mode": "sender",
          "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "value": 1n,
        },
        {
          "mode": "sender",
          "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "value": 2n,
        },
      ]
    `)
    expect(FrameTransaction.resolve(prepared).frames).toEqual(prepared.frames)
  })

  test('resolves approval peers after a multi-frame expansion', () => {
    const prepared = FrameTransaction.resolve({
      frames: [
        calls([{ value: 1n }, { value: 2n }]),
        verify({ account }),
        Frame.from(() => ({
          frame: {
            flags: 'approvePayment',
            mode: 'verify',
            to: account.address,
          },
          proofs: [
            {
              key: account.address,
              verifier: 'secp256k1',
              sign: async () => `0x${'00'.repeat(65)}`,
            },
          ],
        })),
      ],
    })

    expect(
      prepared.proofs!.map((proof) => proof.verifier),
    ).toMatchInlineSnapshot(`
        [
          "0x00000000000000000000000000000000000081a1",
          "0x00000000000000000000000000000000000081a1",
        ]
      `)
    expect(
      prepared.frames.map((frame) => {
        const { flags, mode } = frame
        return { flags, mode }
      }),
    ).toMatchInlineSnapshot(`
      [
        {
          "flags": "atomicBatch",
          "mode": "sender",
        },
        {
          "flags": undefined,
          "mode": "sender",
        },
        {
          "flags": "approveExecution",
          "mode": "verify",
        },
        {
          "flags": "approvePayment",
          "mode": "verify",
        },
      ]
    `)
  })

  test('error: proofs without a sign function', () => {
    const frame = Frame.from(() => ({
      frame: { mode: 'default' },
      // @ts-expect-error A declared proof requires its own signing callback.
      proofs: [{ key, verifier: 'secp256k1' }],
    }))

    expect(() =>
      FrameTransaction.resolve({ frames: [frame] }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.from: each \`proofs\` entry must define a \`sign\` function.

      Version: viem@x.y.z]
    `)
  })

  test('error: proof claims that change between preparation passes', () => {
    // Peer names settle after the first pass.
    const frame = Frame.from((options) => ({
      name: 'frame',
      frame: { mode: 'default' },
      proofs: [
        {
          key: Hex_ox.fromNumber(options.entries[0]?.name ? 2 : 1, {
            size: 32,
          }),
          verifier: 'secp256k1',
          sign: async () => '0x',
        },
      ],
    }))

    expect(() =>
      FrameTransaction.resolve({ frames: [frame] }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.from: preparation passes must preserve the expanded frame count and each proof claim and placeholder.

      Version: viem@x.y.z]
    `)
  })

  test('error: frame callbacks returned from a definition', () => {
    const frame = Frame.from(() => ({
      frames: [verifyFrame() as never],
    }))

    expect(() =>
      FrameTransaction.resolve({ frames: [frame] }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.from: \`frames\` must contain protocol frame objects, without callbacks or signed frame envelopes.

      Version: viem@x.y.z]
    `)
  })
})

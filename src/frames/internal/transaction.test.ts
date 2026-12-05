import * as Frame_ox from 'ox/Frame'
import * as Hex_ox from 'ox/Hex'
import * as Signature_ox from 'ox/Signature'
import * as TxEnvelopeEip8141 from 'ox/TxEnvelopeEip8141'
import { parseTransaction, recoverAddress } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { Frame } from 'viem/frames'
import { describe, expect, test } from 'vitest'
import type { Frame as FrameType } from '../../types/frame.js'
import type { Hex } from '../../types/misc.js'
import * as FrameTransaction from './transaction.js'

const gas = { executionGas: 50_000n, stateGas: 0n }
const key = `0x${'22'.repeat(32)}` as const
const message = `0x${'33'.repeat(32)}` as const
const contract = '0x00000000000000000000000000000000000000aa'
const secp256k1Proof = `0x${'ab'.repeat(65)}` as const

function transaction(
  frames: readonly Frame.Input[] = [],
): FrameTransaction.Transaction {
  return FrameTransaction.resolve({
    chainId: 8141,
    frames,
    maxFee: 20n,
    maxPriorityFeePerGas: 1n,
    nonce: 0,
    sender: '0x0000000000000000000000000000000000000001',
  })
}

function proof(options: Partial<Frame.Proof> = {}): Frame.Proof {
  return {
    key,
    verifier: 'secp256k1',
    async sign() {
      return secp256k1Proof
    },
    ...options,
  }
}

describe('resolve', () => {
  test.each([
    Frame.calls([{ value: 1n }]),
    Frame.expiry(1),
    Frame.from(() => ({ frame: { mode: 'sender' } })),
    Frame_ox.fromProof({ key, verifier: 'secp256k1' }),
  ])('rejects nested builders and proof frames', (frame) => {
    expect(() =>
      FrameTransaction.resolve({
        frames: [
          Frame.from(() => ({
            // @ts-expect-error Expansions must contain protocol frames, not definitions.
            frames: [frame],
          })),
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.from: \`frames\` must contain non-proof protocol frame objects, without callbacks or signed frame envelopes. Declare proofs through \`proofs\`.

      Version: viem@x.y.z]
    `)
  })

  test('preserves requests without helpers', () => {
    for (const request of [
      {},
      { frames: [] },
      { frames: [{ mode: 'sender' as const }] },
      { frames: [Frame_ox.fromProof({ key, verifier: 'secp256k1' })] },
    ])
      expect(FrameTransaction.resolve(request)).toEqual({
        ...request,
        ...('frames' in request ? { nonceKeys: [] } : {}),
      })
  })

  test('prepares with resolved peers and caches the result without signing', () => {
    const observed: (Hex | undefined)[][] = []
    let signed = false
    const frame = Frame.from((options) => {
      const { entries } = options

      observed.push(entries.map((entry) => entry.frame.data))
      const peer = entries.find((entry) => entry.name === 'peer')
      return {
        frame: { ...gas, mode: 'default', data: peer?.frame.data ?? '0x' },
        proofs: [
          proof({
            async sign() {
              signed = true
              return secp256k1Proof
            },
          }),
        ],
      }
    })

    const prepared = transaction([
      frame,
      Frame.from(() => ({ name: 'peer', frame: { ...gas, data: '0x1234' } })),
    ])

    expect(observed).toMatchInlineSnapshot(`
      [
        [
          undefined,
          undefined,
        ],
        [
          "0x222222222222222222222222222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
          "0x",
          "0x1234",
        ],
      ]
    `)
    expect(prepared.frames[1]?.data).toMatchInlineSnapshot(`"0x1234"`)
    expect(FrameTransaction.resolve(prepared).frames[1]?.data).toBe('0x1234')
    expect(observed).toHaveLength(2)
    expect(signed).toBe(false)
  })

  test('rejects definitions without exactly one of `frame` or `frames`', () => {
    expect(() =>
      FrameTransaction.resolve({
        frames: [Frame.from(() => ({ frames: [] }))],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.from: a frame definition must return at least one protocol frame.

      Version: viem@x.y.z]
    `)
    expect(() =>
      FrameTransaction.resolve({
        frames: [
          Frame.from(
            () =>
              ({
                frame: { mode: 'sender' },
                frames: [{ mode: 'sender' }],
              }) as never,
          ),
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.from: return either \`frame\` or \`frames\`.

      Version: viem@x.y.z]
    `)
  })

  test('rejects a signing callback removed during preparation', () => {
    let pass = 0
    const frame = Frame.from(() => ({
      frame: { ...gas },
      proofs: [
        proof({
          sign: (++pass === 1
            ? async () => secp256k1Proof
            : undefined) as Frame.Proof['sign'],
        }),
      ],
    }))

    expect(() => transaction([frame])).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.from: each \`proofs\` entry must define a \`sign\` function.

      Version: viem@x.y.z]
    `)
  })

  test.each<{
    name: string
    change: (Partial<Frame.Proof> | undefined)[]
    frames?: number
  }>([
    { name: 'key', change: [{ key: `0x${'44'.repeat(32)}` }] },
    { name: 'message', change: [{ message }] },
    { name: 'commit', change: [{ commit: true, message }] },
    { name: 'verifier', change: [{ verifier: 'p256' }] },
    { name: 'placeholder', change: [{ placeholder: `0x${'00'.repeat(64)}` }] },
    { name: 'executionGas', change: [{ executionGas: 1n }] },
    { name: 'proof count', change: [{}, {}] },
    { name: 'frame count', change: [{}], frames: 2 },
  ])('rejects a second preparation pass that changes the $name', (options) => {
    const { change, frames = 1 } = options
    let pass = 0
    const frame = Frame.from(() => {
      pass++
      return {
        frames: Array.from({ length: pass === 1 ? 1 : frames }, () => ({
          ...gas,
        })),
        proofs: pass === 1 ? [proof()] : change.map(proof),
      }
    })

    expect(() => transaction([frame])).toThrow(
      'Frame.from: preparation passes must preserve the expanded frame count and each proof claim and placeholder.',
    )
  })

  test('allocates supplied proof frames, then generated proof frames in definition order', () => {
    const keys = [1, 2, 3, 4].map((byte) =>
      Hex_ox.padLeft(Hex_ox.fromNumber(byte), 32),
    )
    const prepared = FrameTransaction.resolve({
      frames: [
        Frame_ox.fromProof({ key: keys[0]!, verifier: 'p256' }),
        Frame.from(() => ({
          name: 'a',
          frames: [
            { mode: 'verify', flags: 'approvePayment', to: contract },
            { mode: 'sender', data: '0x01' },
          ],
          proofs: [
            proof({ key: keys[1]! }),
            proof({ key: keys[2]!, verifier: 'leanSphincs' }),
          ],
        })),
        { mode: 'sender', data: '0x02' },
        Frame.from(() => ({ name: 'b', frame: { mode: 'default' } })),
        Frame.from(() => ({
          name: 'c',
          frame: { mode: 'verify', flags: 'approveExecution' },
          proofs: [
            proof({ key: keys[3]!, verifier: contract, placeholder: '0x00' }),
          ],
        })),
      ],
    })

    expect(
      prepared.frameContext!.entries.map((entry) => {
        const { frame, frameIndex, frameCount, name, proofIndex, proofs } =
          entry
        return {
          frameIndex,
          frameCount,
          name,
          mode: frame.mode,
          to: frame.to,
          key: entry.proof ? Frame_ox.toProof(frame).key : undefined,
          proofIndex,
          slots: proofs.map(
            (_, offset) =>
              Frame_ox.toProof(prepared.frames[proofIndex + offset]!).key ===
              Hex_ox.padLeft(proofs[offset]!.key, 32),
          ),
        }
      }),
    ).toMatchInlineSnapshot(`
      [
        {
          "frameCount": undefined,
          "frameIndex": 0,
          "key": undefined,
          "mode": 3,
          "name": undefined,
          "proofIndex": 0,
          "slots": [],
          "to": "0x00000000000000000000000000000000000081a2",
        },
        {
          "frameCount": undefined,
          "frameIndex": 1,
          "key": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "mode": 3,
          "name": undefined,
          "proofIndex": 1,
          "slots": [],
          "to": "0x00000000000000000000000000000000000081a1",
        },
        {
          "frameCount": undefined,
          "frameIndex": 2,
          "key": "0x0000000000000000000000000000000000000000000000000000000000000003",
          "mode": 3,
          "name": undefined,
          "proofIndex": 2,
          "slots": [],
          "to": "0x00000000000000000000000000000000000081a3",
        },
        {
          "frameCount": undefined,
          "frameIndex": 3,
          "key": "0x0000000000000000000000000000000000000000000000000000000000000004",
          "mode": 3,
          "name": undefined,
          "proofIndex": 3,
          "slots": [],
          "to": "0x00000000000000000000000000000000000000aa",
        },
        {
          "frameCount": 2,
          "frameIndex": 4,
          "key": undefined,
          "mode": "verify",
          "name": "a",
          "proofIndex": 1,
          "slots": [
            true,
            true,
          ],
          "to": "0x00000000000000000000000000000000000000aa",
        },
        {
          "frameCount": undefined,
          "frameIndex": 5,
          "key": undefined,
          "mode": "sender",
          "name": undefined,
          "proofIndex": 1,
          "slots": [],
          "to": undefined,
        },
        {
          "frameCount": undefined,
          "frameIndex": 6,
          "key": undefined,
          "mode": "sender",
          "name": undefined,
          "proofIndex": 3,
          "slots": [],
          "to": undefined,
        },
        {
          "frameCount": 1,
          "frameIndex": 7,
          "key": undefined,
          "mode": "default",
          "name": "b",
          "proofIndex": 3,
          "slots": [],
          "to": undefined,
        },
        {
          "frameCount": 1,
          "frameIndex": 8,
          "key": undefined,
          "mode": "verify",
          "name": "c",
          "proofIndex": 3,
          "slots": [
            true,
          ],
          "to": undefined,
        },
      ]
    `)
  })

  test('rejects proof frames after other frames', () => {
    expect(() =>
      FrameTransaction.resolve({
        frames: [
          Frame.from(() => ({ frame: { mode: 'sender' } })),
          Frame_ox.fromProof({ key, verifier: 'secp256k1' }),
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.from: proof frames must lead the frame list. Declare proofs through frame \`proofs\` instead.

      Version: viem@x.y.z]
    `)
  })

  test('rejects signed frames without a prepared transaction', () => {
    expect(() =>
      FrameTransaction.resolve({
        frames: [{ frame: { mode: 'sender' }, proofs: [] }],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: signed frames require the prepared transaction they were signed against.

      Version: viem@x.y.z]
    `)
  })

  test('places expiry first after the proof frames', () => {
    const prepared = FrameTransaction.resolve({
      frames: [
        Frame_ox.fromProof({ key, verifier: 'p256' }),
        Frame.expiry(1_800_000_000),
        Frame.from(() => ({
          frame: { mode: 'verify', flags: 'approveExecution' },
          proofs: [proof()],
        })),
      ],
    })

    expect(
      prepared.frames.map((frame) => {
        const { data, mode, to } = frame
        return { mode, to, data: data && Hex_ox.size(data) }
      }),
    ).toMatchInlineSnapshot(`
      [
        {
          "data": 192,
          "mode": 3,
          "to": "0x00000000000000000000000000000000000081a2",
        },
        {
          "data": 129,
          "mode": 3,
          "to": "0x00000000000000000000000000000000000081a1",
        },
        {
          "data": 8,
          "mode": "verify",
          "to": "0x81413f0cf12e9b6a49b1d0439e081c577d57ffff",
        },
        {
          "data": undefined,
          "mode": "verify",
          "to": undefined,
        },
      ]
    `)
    expect(FrameTransaction.resolve(prepared).frames).toEqual(prepared.frames)
  })

  test.each([
    [Frame.from(() => ({ frame: { mode: 'sender' } })), Frame.expiry(1)],
    [Frame.expiry(1), Frame.expiry(2)],
    [
      Frame.from(() => ({
        frame: { mode: 'verify', flags: 'approveExecution' },
        proofs: [proof()],
      })),
      Frame.expiry(1),
    ],
  ])('rejects misplaced or duplicate expiry', (...frames) => {
    expect(() =>
      FrameTransaction.resolve({ frames }),
    ).toThrowErrorMatchingInlineSnapshot(
      `
      [BaseError: Frame.expiry: the expiry verifier must be the first frame after the proof frames and occur exactly once.

      Version: viem@x.y.z]
    `,
    )
  })
})

describe('reallocate', () => {
  const definition = Frame.from(() => ({
    frame: { ...gas, mode: 'sender' },
    proofs: [proof()],
  }))

  test('rejects a changed frame count or redefined frames', () => {
    const prepared = transaction([definition])

    expect(() =>
      FrameTransaction.resolve({
        ...prepared,
        frames: prepared.frames.slice(1),
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.from: a prepared transaction cannot add, remove, or redefine frames. Prepare the modified transaction again.

      Version: viem@x.y.z]
    `)
    expect(() =>
      FrameTransaction.resolve({
        ...prepared,
        frames: [...prepared.frames, { ...gas }],
      }),
    ).toThrow(
      'Frame.from: a prepared transaction cannot add, remove, or redefine frames. Prepare the modified transaction again.',
    )
    expect(() =>
      FrameTransaction.resolve({
        ...prepared,
        frames: [prepared.frames[0]!, definition],
      }),
    ).toThrow(
      'Frame.from: a prepared transaction cannot add, remove, or redefine frames. Prepare the modified transaction again.',
    )
  })

  test('rejects signed frames whose proof count or position differs', () => {
    const prepared = transaction([definition])

    expect(() =>
      FrameTransaction.resolve({
        ...prepared,
        frames: [
          prepared.frames[0]!,
          { frame: prepared.frames[1]!, proofs: [] },
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: signed frame index or proof count differs from its prepared allocation.

      Version: viem@x.y.z]
    `)
    expect(() =>
      FrameTransaction.resolve({
        ...prepared,
        frames: [
          { frame: prepared.frames[0]!, proofs: [secp256k1Proof] },
          prepared.frames[1]!,
        ],
      }),
    ).toThrow(
      'Frame.sign: signed frame index or proof count differs from its prepared allocation.',
    )
  })

  test.each<{ name: string; frame: (frame: FrameType) => FrameType }>([
    {
      name: 'key',
      frame: (frame) => ({
        ...frame,
        data: Hex_ox.concat(
          `0x${'44'.repeat(32)}`,
          Hex_ox.slice(frame.data!, 32),
        ),
      }),
    },
    {
      name: 'message',
      frame: (frame) => ({
        ...frame,
        data: Hex_ox.concat(key, key, Hex_ox.slice(frame.data!, 64)),
      }),
    },
    {
      name: 'proof length',
      frame: (frame) => ({
        ...frame,
        data: Hex_ox.concat(frame.data!, '0x00'),
      }),
    },
    { name: 'commit flag', frame: (frame) => ({ ...frame, flags: 8 }) },
    {
      name: 'verifier',
      frame: (frame) => ({ ...frame, to: Frame_ox.verifiers.p256 }),
    },
    { name: 'mode', frame: (frame) => ({ ...frame, mode: 'sender' }) },
  ])(
    'rejects a proof frame whose $name no longer matches its claim',
    (options) => {
      const prepared = transaction([
        Frame.from(() => ({
          frame: { ...gas, mode: 'sender' },
          proofs: [proof({ message })],
        })),
      ])

      expect(() =>
        FrameTransaction.resolve({
          ...prepared,
          frames: [options.frame(prepared.frames[0]!), prepared.frames[1]!],
        }),
      ).toThrow(
        'Frame.from: proof frames conflict with their declared claims. Supply proofs through frame signing callbacks.',
      )
    },
  )

  test('applies signed proofs to their proof frames and keeps filled execution gas', async () => {
    const prepared = transaction([
      Frame.from(() => ({ frame: { ...gas, mode: 'sender' } })),
      definition,
    ])
    const filled = FrameTransaction.resolve({
      ...prepared,
      frames: [
        { ...prepared.frames[0]!, executionGas: 9_999n },
        ...prepared.frames.slice(1),
      ],
    })

    const signed = await Frame.sign(filled.frames[2]!, { transaction: filled })
    const result = FrameTransaction.resolve({
      ...filled,
      frames: [filled.frames[0]!, filled.frames[1]!, signed],
    })

    expect(result.frames[0]).toMatchInlineSnapshot(`
      {
        "data": "0x22222222222222222222222222222222222222222222222222222222222222220000000000000000000000000000000000000000000000000000000000000000ababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababab",
        "executionGas": 9999n,
        "mode": 3,
        "stateGas": 0n,
        "to": "0x00000000000000000000000000000000000081a1",
      }
    `)
    expect(result.frames.slice(1)).toEqual(filled.frames.slice(1))
    expect(FrameTransaction.getHash(result)).toBe(
      FrameTransaction.getHash(filled),
    )
    expect(FrameTransaction.resolve(result).frames).toEqual(result.frames)
  })
})

describe('Frame.sign', () => {
  test('allocates reused helpers to their own proof frames', async () => {
    const prepared = transaction([definition(), definition()])

    const second = await Frame.sign(prepared.frames[3]!, {
      transaction: prepared,
    })
    const result = FrameTransaction.resolve({
      ...prepared,
      frames: [...prepared.frames.slice(0, 3), second],
    })

    expect(prepared.frames[2]).not.toBe(prepared.frames[3])
    expect(
      result.frames.slice(0, 2).map((frame) => Frame_ox.toProof(frame).proof),
    ).toEqual([`0x${'00'.repeat(65)}`, `0x${'bb'.repeat(65)}`])

    function definition() {
      return Frame.from(() => ({
        frame: { ...gas, mode: 'sender' },
        proofs: [proof({ sign: async () => `0x${'bb'.repeat(65)}` })],
      }))
    }
  })

  test('proves explicit messages and the signature hash with secp256k1', async () => {
    const account = privateKeyToAccount(
      '0x0000000000000000000000000000000000000000000000000000000000000001',
    )
    const request = transaction([
      Frame.verify({ account, ...gas }),
      Frame.from(() => ({
        frame: { mode: 'default', ...gas },
        proofs: [
          {
            key: account.address,
            message,
            verifier: 'secp256k1',
            async sign(options) {
              const { r, s, yParity } = Signature_ox.fromHex(
                await account.sign({ hash: options.hash }),
              )
              return Hex_ox.concat(
                Hex_ox.fromNumber(yParity, { size: 1 }),
                Hex_ox.fromNumber(r, { size: 32 }),
                Hex_ox.fromNumber(s, { size: 32 }),
              )
            },
          },
        ],
      })),
    ])

    const parsed = parseTransaction(
      await account.signTransaction({ ...request, sender: account.address }),
    )
    if (parsed.type !== 'eip8141')
      throw new Error('Expected frame transaction.')
    const payload = TxEnvelopeEip8141.getSignPayload({
      ...parsed,
      nonce: BigInt(parsed.nonce ?? 0),
    })

    expect(
      await Promise.all(
        parsed.frames.slice(0, 2).map((frame, index) => {
          const { proof } = Frame_ox.toProof(frame)
          return recoverAddress({
            hash: index === 0 ? payload : message,
            signature: Signature_ox.toHex({
              r: Hex_ox.toBigInt(Hex_ox.slice(proof, 1, 33)),
              s: Hex_ox.toBigInt(Hex_ox.slice(proof, 33, 65)),
              yParity: Hex_ox.toNumber(Hex_ox.slice(proof, 0, 1)),
            }),
          })
        }),
      ),
    ).toEqual([account.address, account.address])
  })

  test('requires committed proofs before signature-hash proofs', async () => {
    const prepared = transaction([
      Frame.from(() => ({ frame: { ...gas }, proofs: [proof()] })),
      Frame.from(() => ({
        frame: { ...gas },
        proofs: [
          proof({
            commit: true,
            executionGas: 5_000n,
            message,
            placeholder: '0x00',
            verifier: contract,
            sign: async () => '0xbb',
          }),
        ],
      })),
    ])

    await expect(
      Frame.sign(prepared.frames[2]!, { transaction: prepared }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: committed proofs must be populated before signature-hash proofs.

      Version: viem@x.y.z]
    `)

    const committed = await Frame.sign(prepared.frames[3]!, {
      transaction: prepared,
    })
    const ready = FrameTransaction.resolve({
      ...prepared,
      frames: [...prepared.frames.slice(0, 3), committed],
    })
    const canonical = await Frame.sign(ready.frames[2]!, { transaction: ready })
    const result = FrameTransaction.resolve({
      ...ready,
      frames: [ready.frames[0]!, ready.frames[1]!, canonical, ready.frames[3]!],
    })

    expect(
      result.frames.slice(0, 2).map((frame) => Frame_ox.toProof(frame).proof),
    ).toEqual([secp256k1Proof, '0xbb'])
    expect(canonical.hash).toBe(FrameTransaction.getHash(ready))
  })

  test.each(['chainId', 'nonce', 'maxFee', 'maxPriorityFeePerGas'] as const)(
    'requires %s',
    async (field) => {
      const prepared = transaction([Frame.from(() => ({ frame: { ...gas } }))])

      await expect(
        Frame.sign(prepared.frames[0]!, {
          transaction: { ...prepared, [field]: undefined },
        }),
      ).rejects.toThrowErrorMatchingInlineSnapshot(`
        [BaseError: Frame.sign: transaction hashing requires \`chainId\`, \`nonce\`, fee parameters, and execution/state gas budgets for every frame. Call \`prepareTransactionRequest\` first.

        Version: viem@x.y.z]
      `)
    },
  )

  test.each(['executionGas', 'stateGas'] as const)(
    'requires frame %s',
    async (field) => {
      const prepared = transaction([
        Frame.from(() => ({ frame: { ...gas, [field]: undefined } })),
      ])

      await expect(
        Frame.sign(prepared.frames[0]!, { transaction: prepared }),
      ).rejects.toThrow(
        'Frame.sign: transaction hashing requires `chainId`, `nonce`, fee parameters, and execution/state gas budgets for every frame. Call `prepareTransactionRequest` first.',
      )
    },
  )

  test('proof bytes do not change the signature hash', async () => {
    const hashes: Hex[] = []
    const prepared = transaction([
      Frame.from(() => ({
        frame: { ...gas },
        proofs: [
          proof({
            async sign(options) {
              hashes.push(options.hash)
              return secp256k1Proof
            },
          }),
        ],
      })),
    ])

    const signed = await Frame.sign(prepared.frames[1]!, {
      transaction: prepared,
    })
    const result = FrameTransaction.resolve({
      ...prepared,
      frames: [prepared.frames[0]!, signed],
    })

    expect(hashes).toEqual([
      TxEnvelopeEip8141.getSignPayload({
        ...result,
        nonce: BigInt(result.nonce!),
      }),
    ])
    expect(signed.hash).toBe(hashes[0])
    expect(Frame_ox.toProof(result.frames[0]!).proof).toBe(secp256k1Proof)
    expect(
      await Frame.sign(result.frames[1]!, { transaction: result }),
    ).toEqual({ ...signed, frame: result.frames[1] })
    expect(hashes).toHaveLength(1)
    expect(() =>
      FrameTransaction.resolve({ ...result, nonce: 1 }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: transaction hash differs from the signed frame hash. Prepare and sign the modified transaction again.

      Version: viem@x.y.z]
    `)
    expect(() =>
      FrameTransaction.resolve({ ...result, nonceKeys: [123n] }),
    ).toThrow(
      'Frame.sign: transaction hash differs from the signed frame hash. Prepare and sign the modified transaction again.',
    )
  })

  test.each([undefined, null])('rejects missing proof %s', async (value) => {
    const prepared = transaction([
      Frame.from(() => ({
        frame: { ...gas },
        proofs: [proof({ sign: async () => value as never })],
      })),
    ])

    await expect(
      Frame.sign(prepared.frames[1]!, { transaction: prepared }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.sign: a proof callback returned no proof.

      Version: viem@x.y.z]
    `)
  })

  test.each([
    { placeholder: undefined, value: '0xaa' },
    { placeholder: '0x00', value: '0xaabb' },
  ] as const)(
    'rejects signature-hash proofs that differ from the placeholder length: $value',
    async (options) => {
      const { placeholder, value } = options
      const prepared = transaction([
        Frame.from(() => ({
          frame: { ...gas },
          proofs: [
            proof({
              executionGas: 5_000n,
              placeholder,
              verifier: contract,
              sign: async () => value,
            }),
          ],
        })),
      ])

      await expect(
        Frame.sign(prepared.frames[1]!, { transaction: prepared }),
      ).rejects.toThrowErrorMatchingInlineSnapshot(`
        [BaseError: Frame.sign: a proof must have the byte length of its placeholder, which the signing hash and maxFee account for.

        Version: viem@x.y.z]
      `)
    },
  )

  test('rejects raw frames even when they belong to the transaction', async () => {
    const prepared = transaction([
      { ...gas },
      Frame.from(() => ({ frame: { ...gas }, proofs: [proof()] })),
    ])

    for (const index of [0, 1])
      await expect(
        Frame.sign(prepared.frames[index]!, { transaction: prepared }),
      ).rejects.toThrow(
        'Frame.sign: `frame` must reference a prepared transaction frame with allocated signing callbacks.',
      )
  })
})

describe('isUnsigned', () => {
  test('detects placeholders of generated proof frames', () => {
    const prepared = transaction([
      Frame.from(() => ({ frame: { ...gas }, proofs: [proof()] })),
    ])
    const [entry, owner] = prepared.frameContext!.entries

    expect(FrameTransaction.isUnsigned(entry!)).toBe(true)
    expect(FrameTransaction.isUnsigned(owner!)).toBe(false)
    expect(
      FrameTransaction.isUnsigned({
        ...entry!,
        frame: FrameTransaction.toProofFrame(entry!.proof!, secp256k1Proof),
      }),
    ).toBe(false)
  })
})

describe('getSimulationFrames', () => {
  test('strips unsigned protocol-verifier proofs to their claim', () => {
    const prepared = transaction([
      Frame_ox.fromProof({ key, verifier: 'p256', executionGas: 1n }),
      Frame_ox.fromProof({
        key,
        proof: `0x${'00'.repeat(64)}01`,
        verifier: 'secp256k1',
        executionGas: 1n,
      }),
      Frame.from(() => ({
        frame: { ...gas, data: `0x${'00'.repeat(100)}` },
        proofs: [
          proof(),
          proof({ verifier: 'leanSphincs' }),
          proof({
            executionGas: 1n,
            placeholder: `0x${'00'.repeat(8)}`,
            verifier: contract,
          }),
        ],
      })),
    ])

    const frames = FrameTransaction.getSimulationFrames(prepared.frames)

    expect(
      frames.map((frame) => Hex_ox.size(frame.data ?? '0x')),
    ).toMatchInlineSnapshot(`
      [
        64,
        129,
        64,
        64,
        72,
        100,
      ]
    `)
    expect(
      frames.map((frame, index) => frame === prepared.frames[index]),
    ).toMatchInlineSnapshot(`
      [
        false,
        true,
        false,
        false,
        true,
        true,
      ]
    `)
    expect(frames[2]).toEqual({
      ...prepared.frames[2],
      data: Hex_ox.slice(prepared.frames[2]!.data!, 0, 64),
    })
    expect(prepared.frames[2]!.data).toHaveLength(2 + 2 * (64 + 65))
  })

  test('recognizes numeric modes and checksummed verifier addresses', () => {
    const frame = {
      ...Frame_ox.fromProof({ key, verifier: 'secp256k1' }),
      mode: 3,
      to: '0x00000000000000000000000000000000000081A1',
    } as const

    expect(
      FrameTransaction.getSimulationFrames([frame])[0]?.data,
    ).toMatchInlineSnapshot(
      `"0x22222222222222222222222222222222222222222222222222222222222222220000000000000000000000000000000000000000000000000000000000000000"`,
    )
  })

  test('returns the same array when nothing changes', async () => {
    const prepared = transaction([
      Frame.from(() => ({ frame: { ...gas }, proofs: [proof()] })),
    ])
    const signed = await Frame.sign(prepared.frames[1]!, {
      transaction: prepared,
    })
    const result = FrameTransaction.resolve({
      ...prepared,
      frames: [prepared.frames[0]!, signed],
    })
    const claim = [
      Frame_ox.fromProof({ key, proof: '0x', verifier: 'secp256k1' }),
    ]
    const inputs = [signed, Frame.calls([{ data: '0x00' }])]

    expect(FrameTransaction.getSimulationFrames(result.frames)).toBe(
      result.frames,
    )
    expect(FrameTransaction.getSimulationFrames(claim)).toBe(claim)
    expect(FrameTransaction.getSimulationFrames(inputs)).toBe(inputs)
  })
})

describe('getMaxGas', () => {
  const sender = '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266'
  const base = {
    chainId: 8141,
    frames: [
      {
        flags: 'approveExecutionAndPayment',
        mode: 'verify',
        executionGas: 100n,
        stateGas: 0n,
      },
      {
        mode: 'sender',
        to: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
        value: 1n,
        executionGas: 3_000n,
        stateGas: 0n,
      },
    ],
    nonce: 0,
    nonceKeys: [],
    sender,
  } as const satisfies FrameTransaction.Transaction

  test('standard gas binds', () => {
    // shared: 12000 + 2 * 475 + 6000 (value transfer) = 18950
    // tokens: rlp([]) = 0xc0 (4) + rlp(0) = 0x80 (4) = 8; bytes: 2
    // standard: 18950 + 8 * 4 + 3100 = 22082; floor: 18950 + 2 * 64 = 19078
    expect(FrameTransaction.getMaxGas(base)).toMatchInlineSnapshot(`22082n`)
  })

  test('keyed nonce with frame data and state gas', () => {
    // shared: 18950 + 12100 = 31050
    // tokens: rlp([5]) = 0xc105 (8) + 0x80 (4) + 0x0001 (5) = 17; bytes: 5
    // standard: 31050 + 17 * 4 + 101100 = 132218; floor: 31050 + 5 * 64 + 1000 = 32370
    expect(
      FrameTransaction.getMaxGas({
        ...base,
        frames: [
          base.frames[0],
          {
            ...base.frames[1],
            data: '0x0001',
            executionGas: 100_000n,
            stateGas: 1_000n,
          },
        ],
        nonceKeys: [5n],
      }),
    ).toMatchInlineSnapshot(`132218n`)
  })

  describe('leanSPHINCS proof', () => {
    const publicKey = `0x${'11'.repeat(32)}` as const
    const declaration = proof({ key: publicKey, verifier: 'leanSphincs' })
    const leanSphincs = {
      chainId: 8141,
      frames: [
        FrameTransaction.toProofFrame(declaration),
        { ...base.frames[0], to: sender },
      ],
      nonce: 0,
      nonceKeys: [],
      sender,
    } satisfies FrameTransaction.Transaction

    test('prices proof bytes as non-zero calldata', () => {
      const signed = {
        ...leanSphincs,
        frames: [
          FrameTransaction.toProofFrame(
            declaration,
            Hex_ox.padLeft('0x01', Frame_ox.verifierProofSize.leanSphincs),
          ),
          leanSphincs.frames[1],
        ],
      }

      // shared: 12000 + 2 * 475 = 12950
      // tokens: 8 (nonce) + 32 * 4 (key) + 32 (zero message) + 7740 * 4 (proof) = 31128
      // bytes: 2 + 64 + 7740 = 7806
      // standard: 12950 + 31128 * 4 + 13300 + 100 = 150862; floor: 12950 + 7806 * 64 = 512534
      expect(FrameTransaction.getMaxGas(leanSphincs)).toMatchInlineSnapshot(
        `512534n`,
      )
      expect(FrameTransaction.getMaxGas(signed)).toBe(
        FrameTransaction.getMaxGas(leanSphincs),
      )
    })

    test('matches the envelope intrinsic gas limit', () => {
      const limit = 16_777_216n
      const executionGas = limit - 150_862n + 100n
      const at = {
        ...leanSphincs,
        frames: [
          leanSphincs.frames[0],
          { ...leanSphincs.frames[1], executionGas },
        ],
      }
      const over = {
        ...at,
        frames: [
          at.frames[0],
          { ...at.frames[1], executionGas: executionGas + 1n },
        ],
      }

      expect(FrameTransaction.getMaxGas(at)).toBe(limit)
      expect(() => TxEnvelopeEip8141.assert({ ...at, nonce: 0n })).not.toThrow()
      expect(FrameTransaction.getMaxGas(over)).toBe(limit + 1n)
      expect(() =>
        TxEnvelopeEip8141.assert({ ...over, nonce: 0n }),
      ).toThrowErrorMatchingInlineSnapshot(
        `[TxEnvelopeEip8141.InvalidError: Transaction execution gas exceeds 16777216.]`,
      )
    })
  })
})

describe('applyDataSuffix', () => {
  test('preserves calldata for undefined and empty suffixes, and appends to omitted calldata', () => {
    const request = FrameTransaction.resolve({
      frames: [
        Frame.from(() => ({
          frame: { mode: 'sender', data: '0x12' },
          dataSuffix: () => undefined,
        })),
        Frame.from(() => ({
          frame: { mode: 'sender' },
          dataSuffix: () => '0x',
        })),
        Frame.from(() => ({
          frame: { mode: 'sender' },
          dataSuffix: () => '0xcd',
        })),
      ],
    })

    expect(
      FrameTransaction.applyDataSuffix(request, '0xab').frames,
    ).toMatchInlineSnapshot(`
      [
        {
          "data": "0x12",
          "mode": "sender",
        },
        {
          "mode": "sender",
        },
        {
          "data": "0xcd",
          "mode": "sender",
        },
      ]
    `)
  })

  test('appends custom suffixes with helper-local indexes and preserves raw defaults', () => {
    const request = FrameTransaction.resolve({
      frames: [
        { mode: 'sender', data: '0x00' },
        Frame.from(() => ({
          frames: [
            { mode: 'sender', data: '0x12' },
            { mode: 'default', data: '0x34' },
          ],
          dataSuffix(context) {
            const { index } = context
            return index === 0 ? undefined : '0xcd'
          },
        })),
        { mode: 'verify', data: '0x56' },
      ],
    })

    const result = FrameTransaction.applyDataSuffix(request, '0xab')

    expect(result.frames.map((frame) => frame.data)).toMatchInlineSnapshot(`
      [
        "0x00ab",
        "0x12",
        "0x34cd",
        "0x56",
      ]
    `)
    expect(FrameTransaction.applyDataSuffix(result, '0xab')).toEqual(result)
    expect(FrameTransaction.applyDataSuffix(request, undefined)).toBe(request)
  })

  test('appends to frames after proof frames without changing proofs', () => {
    const request = FrameTransaction.resolve({
      frames: [
        Frame_ox.fromProof({ key, proof: '0x', verifier: contract }),
        Frame.from(() => ({
          frames: [{ mode: 'verify' }, { mode: 'sender' }],
          proofs: [proof({ placeholder: '0x', verifier: contract })],
          dataSuffix(context) {
            return context.index === 0 ? undefined : context.suffix
          },
        })),
      ],
    })

    const result = FrameTransaction.applyDataSuffix(request, '0xbeef')

    expect(result.frames.slice(0, 2)).toEqual(request.frames.slice(0, 2))
    expect(
      result.frames.slice(2).map((frame) => frame.data),
    ).toMatchInlineSnapshot(`
      [
        undefined,
        "0xbeef",
      ]
    `)
  })

  test('appends once to sender frames and preserves per-call overrides', () => {
    const request = FrameTransaction.resolve({
      frames: [
        Frame.calls([
          { data: '0x12' },
          { data: '0x34', dataSuffix: '0xab' },
          { data: '0x56', dataSuffix: '0x' },
          { dataSuffix: '0xcd' },
        ]),
        { mode: 2, data: '0x78' },
        { mode: 'verify', data: '0x90' },
        { mode: 'default', data: '0x11' },
        { mode: 'sender' },
      ] as const,
    })

    const result = FrameTransaction.applyDataSuffix(request, '0xbeef')

    expect(
      result.frames.map((frame: FrameType) => frame.data),
    ).toMatchInlineSnapshot(`
      [
        "0x12beef",
        "0x34ab",
        "0x56",
        "0xcd",
        "0x78beef",
        "0x90",
        "0x11",
        "0xbeef",
      ]
    `)
    expect(FrameTransaction.applyDataSuffix(result, '0xbeef')).toEqual(result)
    expect(request.frames[0]?.data).toBe('0x12')
  })

  test('preserves signed requests', async () => {
    const account = privateKeyToAccount(`0x${'01'.repeat(32)}`)
    const request = transaction([
      Frame.verify({ account, ...gas }),
      { mode: 'sender', data: '0x12', ...gas },
    ])
    request.sender = account.address

    const frame = await Frame.sign(request.frames[1]!, { transaction: request })
    const signed = FrameTransaction.resolve({
      ...request,
      frames: [request.frames[0]!, frame, request.frames[2]!],
    })

    expect(FrameTransaction.applyDataSuffix(signed, '0xbeef')).toBe(signed)
  })
})

describe('resolveNonceKeys', () => {
  test('generates distinct, nonzero uint256 keys in ascending order', () => {
    const keys = FrameTransaction.resolveNonceKeys(['random', 1n, 'random'])

    expect(keys.length).toMatchInlineSnapshot(`3`)
    expect(keys[0]).toMatchInlineSnapshot(`1n`)
    expect(
      keys.every((key) => key > 0n && key < 2n ** 256n),
    ).toMatchInlineSnapshot(`true`)
    expect(keys[1]! < keys[2]!).toMatchInlineSnapshot(`true`)
    expect(FrameTransaction.resolveNonceKeys(keys)).toBe(keys)
    expect(
      FrameTransaction.resolveNonceKeys(['random'])[0] === keys[1],
    ).toMatchInlineSnapshot(`false`)
  })

  test('preserves explicit keys for validation', () => {
    expect(FrameTransaction.resolveNonceKeys([2n, 1n])).toMatchInlineSnapshot(`
      [
        2n,
        1n,
      ]
    `)
    expect(FrameTransaction.resolveNonceKeys()).toMatchInlineSnapshot(`[]`)
  })
})

describe('hasSigningFrames', () => {
  test('routes resolved proofs and post-fill hooks through local preparation', () => {
    const hooked = FrameTransaction.resolve({
      frames: [
        Frame.from(() => ({
          frame: { mode: 'sender' },
          async afterFill() {
            return undefined
          },
        })),
      ],
    })
    const proved = FrameTransaction.resolve({
      frames: [
        Frame.from(() => ({ frame: { mode: 'sender' }, proofs: [proof()] })),
      ],
    })
    const plain = FrameTransaction.resolve({
      frames: [Frame.from(() => ({ frame: { mode: 'sender' } }))],
    })

    expect(FrameTransaction.hasSigningFrames(hooked)).toBe(true)
    expect(FrameTransaction.hasSigningFrames(proved)).toBe(true)
    expect(FrameTransaction.hasSigningFrames(plain)).toBe(false)
    expect(
      FrameTransaction.hasSigningFrames({
        frames: [Frame_ox.fromProof({ key, verifier: 'secp256k1' })],
      }),
    ).toBe(false)
  })
})

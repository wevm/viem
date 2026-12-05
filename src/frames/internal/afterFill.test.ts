import { createClient, http } from 'viem'
import { Frame } from 'viem/frames'
import { expect, test } from 'vitest'
import * as FrameAfterFill from './afterFill.js'
import * as FrameTransaction from './transaction.js'

const client = createClient({ transport: http('http://127.0.0.1:1') })
const sender = '0x1111111111111111111111111111111111111111'
const proof = {
  key: sender,
  verifier: 'secp256k1',
  async sign() {
    return `0x${'ab'.repeat(65)}`
  },
} as const satisfies Frame.Proof

function request(hook: Frame.AfterFill, proofs: readonly Frame.Proof[] = []) {
  return FrameTransaction.resolve({
    chainId: 8141,
    sender: sender as `0x${string}`,
    nonce: 0,
    maxFee: 1n,
    maxPriorityFeePerGas: 0n,
    frames: [
      Frame.from(() => ({
        name: 'test',
        frame: { mode: 'sender', executionGas: 100n, stateGas: 0n },
        afterFill: hook,
        proofs,
      })),
    ],
  })
}

test('runs unchanged hooks once per transaction hash', async () => {
  let calls = 0
  const original = request(async () => {
    calls++
    return undefined
  })

  const prepared = await FrameAfterFill.afterFill(
    client,
    original,
    original.frames,
  )
  await FrameAfterFill.afterFill(client, prepared, original.frames)

  expect(calls).toBe(1)

  await FrameAfterFill.afterFill(
    client,
    { ...prepared, nonce: 1 },
    original.frames,
  )

  expect(calls).toBe(2)
  expect(original.frameContext?.afterFillHash).toBeUndefined()
})

test('runs hooks before proofs are signed', async () => {
  const original = request(async () => undefined, [proof])

  const prepared = await FrameAfterFill.afterFill(
    client,
    original,
    original.frames,
  )

  expect(prepared.frameContext?.afterFillHash).toBe(
    FrameTransaction.getHash(original),
  )
})

test('preserves the marker after signing explicit-message proofs and rejects mutations', async () => {
  const original = request(
    async () => undefined,
    [{ ...proof, message: `0x${'11'.repeat(32)}` }],
  )
  const prepared = await FrameAfterFill.afterFill(
    client,
    original,
    original.frames,
  )

  const signed = await Frame.sign(prepared.frames[1]!, {
    transaction: prepared,
  })
  const transaction = FrameTransaction.resolve({
    ...prepared,
    frames: [prepared.frames[0]!, signed],
  })

  expect(signed.hash).toBeUndefined()
  expect(FrameTransaction.getHash(transaction)).toBe(
    FrameTransaction.getHash(prepared),
  )
  expect(
    await FrameAfterFill.afterFill(client, transaction, original.frames),
  ).toEqual(transaction)
  for (const mutation of [
    { nonce: 1 },
    { maxFee: 2n },
    {
      frames: [
        transaction.frames[0]!,
        { ...transaction.frames[1]!, data: '0x12' as const },
      ],
    },
  ])
    await expect(
      FrameAfterFill.afterFill(
        client,
        { ...transaction, ...mutation },
        original.frames,
      ),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [BaseError: Frame.from: \`afterFill\` cannot update a transaction containing completed proofs.

      Version: viem@x.y.z]
    `)
})

test('does not invoke hooks once a proof is completed', async () => {
  const transaction = request(async () => {
    throw new Error('afterFill must not run.')
  }, [proof])
  const completed = FrameTransaction.toProofFrame(proof, `0x${'cd'.repeat(65)}`)

  await expect(
    FrameAfterFill.afterFill(
      client,
      {
        ...transaction,
        frames: [
          { ...transaction.frames[0]!, data: completed.data },
          transaction.frames[1]!,
        ],
      },
      transaction.frames,
    ),
  ).rejects.toThrow(
    'Frame.from: `afterFill` cannot update a transaction containing completed proofs.',
  )
})

test.each([-1, 1, 0.5])('rejects frame index %s', async (index) => {
  const transaction = request(async () => ({
    frames: [{ index, data: '0x12' }],
  }))

  await expect(
    FrameAfterFill.afterFill(client, transaction, transaction.frames),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Frame.from: each \`afterFill\` patch index must be an integer within the transaction frame array.

    Version: viem@x.y.z]
  `)
})

test('rejects conflicting patches', async () => {
  const transaction = request(async () => ({
    frames: [
      { index: 0, data: '0x12' },
      { index: 0, data: '0x34' },
    ],
  }))

  await expect(
    FrameAfterFill.afterFill(client, transaction, transaction.frames),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Frame.from: multiple \`afterFill\` patches target the same frame index.

    Version: viem@x.y.z]
  `)
})

test('rejects patches with preparation fields', async () => {
  const transaction = request(async () => ({
    frames: [{ index: 0, prepare: () => undefined } as never],
  }))

  await expect(
    FrameAfterFill.afterFill(client, transaction, transaction.frames),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Frame.from: \`afterFill\` patches must contain protocol frame fields, without \`prepare\` or signed frame envelopes.

    Version: viem@x.y.z]
  `)
})

test('bounds unsuccessful validation attempts', async () => {
  let attempts = 0
  const transaction = request(async () => {
    attempts++
    return { frames: [], validate: () => false }
  })

  await expect(
    FrameAfterFill.afterFill(client, transaction, transaction.frames),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Frame.from: \`afterFill\` gas validation failed after three fill attempts.

    Version: viem@x.y.z]
  `)
  expect(attempts).toBe(3)
})

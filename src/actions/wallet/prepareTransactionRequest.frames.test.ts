import { Frame as Frame_ox } from 'ox'
import {
  defineChain,
  http,
  pad,
  parseTransaction,
  serializeTransaction,
  type TransactionSerializableEIP8141,
  toBlobs,
} from 'viem'
import { prepareTransactionRequest } from 'viem/actions'
import { Frame } from 'viem/frames'
import { describe, expect, test } from 'vitest'
import { accounts, chain, getClient } from '~test/frames/config.js'
import { kzg } from '~test/kzg.js'

const client = getClient({ account: accounts[0] })

const proof = Frame_ox.fromProof({
  key: accounts[0].address,
  verifier: 'secp256k1',
})

const request = {
  frames: [
    proof,
    { flags: 'approveExecutionAndPayment', mode: 'verify' },
    { mode: 'sender', to: accounts[1].address, value: 1n },
  ],
} as const

function claims(frames: readonly { mode?: unknown; to?: unknown }[]) {
  return frames.flatMap((frame) =>
    Object.values(Frame_ox.verifiers).includes(frame.to as never)
      ? [Frame_ox.toProof(frame as Frame_ox.Frame).key]
      : [],
  )
}

describe('frames: Frame', () => {
  test('resolves signing frames without signing', async () => {
    const owner = {
      ...accounts[0],
      async sign(): Promise<`0x${string}`> {
        throw new Error('Must not sign during preparation.')
      },
    }
    const frames = [
      Frame.verify({ account: owner }),
      Frame.from(() => ({
        frame: {
          flags: 'approvePayment',
          mode: 'verify',
          to: accounts[1].address,
        },
        proofs: [
          {
            key: accounts[1].address,
            verifier: 'secp256k1',
            async sign() {
              throw new Error('Must not sign during preparation.')
            },
          },
        ],
      })),
      Frame.calls([{ to: accounts[1].address, value: 1n }]),
    ]

    const prepared = await prepareTransactionRequest(client, { frames })

    expect(claims(prepared.frames)).toMatchInlineSnapshot(`
      [
        "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
      ]
    `)
    expect(
      prepared.frames.map(
        ({ flags, executionGas, mode, stateGas, to, value }) => ({
          flags,
          executionGas,
          mode,
          stateGas,
          to,
          value,
        }),
      ),
    ).toMatchInlineSnapshot(`
      [
        {
          "executionGas": 3100n,
          "flags": undefined,
          "mode": 3,
          "stateGas": 0n,
          "to": "0x00000000000000000000000000000000000081a1",
          "value": undefined,
        },
        {
          "executionGas": 3100n,
          "flags": undefined,
          "mode": 3,
          "stateGas": 0n,
          "to": "0x00000000000000000000000000000000000081a1",
          "value": undefined,
        },
        {
          "executionGas": 100n,
          "flags": "approveExecution",
          "mode": "verify",
          "stateGas": 0n,
          "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "value": undefined,
        },
        {
          "executionGas": 3000n,
          "flags": "approvePayment",
          "mode": "verify",
          "stateGas": 0n,
          "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
          "value": undefined,
        },
        {
          "executionGas": 100n,
          "flags": undefined,
          "mode": "sender",
          "stateGas": 0n,
          "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
          "value": 1n,
        },
      ]
    `)
    expect(frames[0]).not.toHaveProperty('executionGas')
    expect(frames[0]).not.toHaveProperty('flags')
  })

  test('adds verification from the client account', async () => {
    const prepared = await prepareTransactionRequest(client, {
      frames: [Frame.calls([{ to: accounts[1].address, value: 1n }])],
    })

    expect(prepared.frames[1]).toMatchObject({
      flags: 'approveExecutionAndPayment',
      mode: 'verify',
      stateGas: 0n,
      to: accounts[0].address,
    })
    expect(claims(prepared.frames)).toEqual([
      pad(accounts[0].address.toLowerCase() as `0x${string}`),
    ])
  })

  test('uses the account override for automatic verification', async () => {
    const prepared = await prepareTransactionRequest(client, {
      account: accounts[1],
      frames: [Frame.calls([{ to: accounts[0].address, value: 1n }])],
    })

    expect(prepared.frames[1]?.to).toBe(accounts[1].address)
    expect(claims(prepared.frames)).toEqual([
      pad(accounts[1].address.toLowerCase() as `0x${string}`),
    ])
  })
})

describe('frames: explicit', () => {
  test('default', async () => {
    const {
      account,
      chain: chain_,
      ...result
    } = await prepareTransactionRequest(client, request)

    expect(account).toBe(accounts[0])
    expect(chain_).toBeUndefined()
    expect(result).toMatchInlineSnapshot(`
      {
        "chainId": 8141,
        "frames": [
          {
            "data": "0x000000000000000000000000f39Fd6e51aad88F6F4ce6aB8827279cffFb9226600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
            "executionGas": 3100n,
            "mode": 3,
            "stateGas": 0n,
            "to": "0x00000000000000000000000000000000000081a1",
          },
          {
            "executionGas": 100n,
            "flags": "approveExecutionAndPayment",
            "mode": "verify",
            "stateGas": 0n,
          },
          {
            "executionGas": 3000n,
            "mode": "sender",
            "stateGas": 0n,
            "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
            "value": 1n,
          },
        ],
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "maxFee": 61179800000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 0,
        "nonceKeys": [],
        "sender": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "type": "eip8141",
      }
    `)
    expect(request.frames[1]).not.toHaveProperty('executionGas')
  })

  test('args: nonce and frame gas', async () => {
    const result = await prepareTransactionRequest(client, {
      ...request,
      maxFee: 10_000_000_000_000_000n,
      maxPriorityFeePerGas: 1n,
      nonce: 7,
      frames: [
        proof,
        {
          flags: 'approveExecutionAndPayment',
          executionGas: 50_000n,
          mode: 'verify',
          stateGas: 0n,
        },
      ],
    })

    expect(result.nonce).toBe(7)
    expect(result.maxFee).toBe(10_000_000_000_000_000n)
    expect(result.maxPriorityFeePerGas).toBe(1n)
    expect(result.frames).toEqual([
      { ...proof, stateGas: 0n },
      {
        flags: 'approveExecutionAndPayment',
        executionGas: 50_000n,
        mode: 'verify',
        stateGas: 0n,
      },
    ])
  })

  test('rejects already signed transactions', async () => {
    const serialized = await accounts[0].signTransaction({
      ...request,
      chainId: chain.id,
      sender: accounts[0].address,
    })

    const parsed = parseTransaction(serialized)
    if (parsed.type !== 'eip8141')
      throw new Error('Expected a frame transaction.')

    await expect(
      prepareTransactionRequest(client, {
        ...request,
        frames: parsed.frames,
      }),
    ).rejects.toThrow(
      'Signed frame transactions must be sent with sendRawTransaction.',
    )

    await expect(
      prepareTransactionRequest(client, {
        ...request,
        blobs: toBlobs({ data: '0x1234' }),
        kzg,
        parameters: ['blobVersionedHashes'],
        frames: parsed.frames,
      } as never),
    ).rejects.toThrow(
      'Signed frame transactions must be sent with sendRawTransaction.',
    )
  })

  test('does not fill a fully prepared frame transaction', async () => {
    const prepared = await prepareTransactionRequest(client, request)
    const offline = getClient({
      account: accounts[0],
      transport: http('http://127.0.0.1:1', { retryCount: 0 }),
    })

    const result = await prepareTransactionRequest(offline, prepared)
    expect(result).toEqual(prepared)
    expect(result.gas).toBeUndefined()
  })

  test.each([true, false])(
    'preserves pre-fill hook frames with input frames: %s',
    async (hasFrames) => {
      const frames = [
        proof,
        request.frames[1],
        { ...request.frames[2], value: 42n },
      ] as const
      const result = await prepareTransactionRequest(client, {
        ...(hasFrames ? request : {}),
        chain: defineChain({
          ...chain,
          prepareTransactionRequest: async (parameters) => ({
            account: parameters.account,
            chain: parameters.chain,
            frames,
          }),
        }),
      })
      expect(result.frames).toMatchInlineSnapshot(`
        [
          {
            "data": "0x000000000000000000000000f39Fd6e51aad88F6F4ce6aB8827279cffFb9226600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
            "executionGas": 3100n,
            "mode": 3,
            "stateGas": 0n,
            "to": "0x00000000000000000000000000000000000081a1",
          },
          {
            "executionGas": 100n,
            "flags": "approveExecutionAndPayment",
            "mode": "verify",
            "stateGas": 0n,
          },
          {
            "executionGas": 3000n,
            "mode": "sender",
            "stateGas": 0n,
            "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
            "value": 42n,
          },
        ]
      `)
      expect(result).toHaveProperty('sender', accounts[0].address)
    },
  )

  test('preserves a fully prepared signed frame transaction', async () => {
    const prepared = await prepareTransactionRequest(client, request)
    const serialized = await accounts[0].signTransaction(
      prepared as TransactionSerializableEIP8141,
    )
    const transaction = parseTransaction(serialized)
    if (transaction.type !== 'eip8141')
      throw new Error('Expected a frame transaction.')
    const { sidecars: _sidecars, ...parsed } = transaction

    const { from: _, ...result } = await prepareTransactionRequest(
      client,
      parsed,
    )
    expect(serializeTransaction(result as TransactionSerializableEIP8141)).toBe(
      serialized,
    )

    const { from: _otherFrom, ...withOtherAccount } =
      await prepareTransactionRequest(
        getClient({ account: accounts[1] }),
        parsed,
      )
    expect(
      serializeTransaction(withOtherAccount as TransactionSerializableEIP8141),
    ).toBe(serialized)

    for (const field of [
      'chainId',
      'nonce',
      'maxFee',
      'maxPriorityFeePerGas',
    ] as const)
      await expect(
        prepareTransactionRequest(client, { ...parsed, [field]: undefined }),
      ).rejects.toThrow(
        'Signed frame transactions must be sent with sendRawTransaction.',
      )

    for (const field of ['executionGas', 'stateGas'] as const)
      await expect(
        prepareTransactionRequest(client, {
          ...parsed,
          frames: parsed.frames.map((frame) => ({
            ...frame,
            [field]: undefined,
          })),
        }),
      ).rejects.toThrow(
        'Signed frame transactions must be sent with sendRawTransaction.',
      )

    const unchanged = await prepareTransactionRequest(client, {
      ...parsed,
      blobs: toBlobs({ data: '0x1234' }),
      kzg,
      parameters: ['blobVersionedHashes'],
    } as never)
    expect(unchanged.blobVersionedHashes).toEqual(parsed.blobVersionedHashes)
  })
})

import { FrameProof as FrameProof_ox } from 'ox'
import {
  http,
  parseTransaction,
  type TransactionSerializableEIP8141,
} from 'viem'
import { estimateGas, getBalance, getTransactionCount } from 'viem/actions'
import { Frame } from 'viem/frames'
import { describe, expect, test } from 'vitest'
import { accounts, chain, getClient } from '~test/frames/config.js'

import { rpcUrl } from '~test/frames/prool.js'

const client = getClient({ account: accounts[0].address })
const proof = FrameProof_ox.from({
  key: accounts[0].address,
  verifier: 'secp256k1',
})

describe('frames: Frame', () => {
  test('allocates the automatic verification proof', async () => {
    const frames: unknown[] = []
    const client = getClient({
      account: accounts[0],
      transport: http(rpcUrl, {
        async onFetchRequest(request) {
          const body = await request.clone().json()
          if (body.method === 'eth_estimateGas')
            frames.push(
              body.params[0].frames.map(
                (frame: { mode: string; target?: string }) => [
                  frame.mode,
                  frame.target,
                ],
              ),
            )
        },
      }),
    })

    const gas = await estimateGas(client, {
      frames: [
        Frame.from(() => ({
          frame: {
            mode: 'sender',
            to: accounts[1].address,
            executionGas: 50_000n,
            stateGas: 0n,
          },
        })),
      ],
    })

    expect(gas).toBeGreaterThan(0n)
    expect(frames).toMatchInlineSnapshot(`
      [
        [
          [
            "0x3",
            "0x00000000000000000000000000000000000081a1",
          ],
          [
            "0x1",
            "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          ],
          [
            "0x2",
            "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
          ],
        ],
      ]
    `)
  })

  test.each([true, false])('prepare: %s', async (prepare) => {
    const result = await estimateGas(client, {
      prepare,
      frames: [Frame.verify({ account: accounts[0] })],
    })

    expect(result).toMatchInlineSnapshot(`17238n`)
  })
})

describe('frames: explicit', () => {
  test('default', async () => {
    const result = await estimateGas(client, {
      frames: [{ flags: 'approveExecutionAndPayment', mode: 'verify' }],
      proofs: [proof],
    })

    expect(result).toMatchInlineSnapshot(`17238n`)
  })

  test('args: signed proof', async () => {
    const balance = await getBalance(client, { address: accounts[1].address })

    const nonce = await getTransactionCount(client, {
      address: accounts[0].address,
    })

    const transaction = {
      blobVersionedHashes: [],
      chainId: chain.id,
      frames: [
        {
          flags: 'approveExecutionAndPayment',
          executionGas: 50_000n,
          stateGas: 0n,
          mode: 'verify',
        },
        {
          executionGas: 50_000n,
          stateGas: 0n,
          mode: 'sender',
          to: accounts[1].address,
          value: 1n,
        },
        {
          data: '0xdeadbeef',
          executionGas: 50_000n,
          stateGas: 0n,
          mode: 'sender',
          to: '0x0000000000000000000000000000000000000004',
        },
      ],
      maxFee: 10_000_000_000_000_000n,
      maxPriorityFeePerGas: 1_000_000_000n,
      nonce,
      proofs: [proof],
      sender: accounts[0].address,
    } satisfies TransactionSerializableEIP8141

    const serialized = await accounts[0].signTransaction(transaction)
    const parsed = parseTransaction(serialized)
    if (parsed.type !== 'eip8141')
      throw new Error('Expected a frame transaction.')
    const { sender, ...request } = transaction
    const parameters = {
      ...request,
      account: sender,
      frames: parsed.frames,
      proofs: parsed.proofs,
    } as const

    expect(await estimateGas(client, parameters)).toMatchInlineSnapshot(
      `174636n`,
    )

    await expect(
      estimateGas(client, {
        ...parameters,
        frames: [
          ...parsed.frames.slice(0, 1),
          { executionGas: 50_000n, stateGas: 0n, mode: 255 },
        ],
      }),
    ).rejects.toMatchObject({ cause: { code: -32602 } })

    expect(await getBalance(client, { address: accounts[1].address })).toBe(
      balance,
    )
    expect(
      await getTransactionCount(client, { address: accounts[0].address }),
    ).toBe(nonce)
  })
})

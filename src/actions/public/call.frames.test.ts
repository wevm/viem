import { FrameProof as FrameProof_ox } from 'ox'
import { parseTransaction, type TransactionSerializableEIP8141 } from 'viem'
import { call, getBalance, getTransactionCount } from 'viem/actions'
import { Frame } from 'viem/frames'
import { describe, expect, test } from 'vitest'
import { accounts, chain, getClient } from '~test/frames/config.js'

const client = getClient({ account: accounts[0].address })
const proof = FrameProof_ox.from({
  key: accounts[0].address,
  verifier: 'secp256k1',
})

describe('frames: Frame', () => {
  test('default', async () => {
    const result = await call(client, {
      frames: [
        Frame.verify({
          account: accounts[0],
          executionGas: 50_000n,
          stateGas: 0n,
        }),
      ],
    })

    expect(result).toEqual({ data: undefined })
  })
})

describe('frames: explicit', () => {
  test('default', async () => {
    const result = await call(client, {
      frames: [
        {
          flags: 'approveExecutionAndPayment',
          executionGas: 50_000n,
          stateGas: 0n,
          mode: 'verify',
        },
      ],
      proofs: [proof],
    })

    expect(result).toMatchInlineSnapshot(`
      {
        "data": undefined,
      }
    `)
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

    expect(await call(client, parameters)).toMatchInlineSnapshot(`
      {
        "data": undefined,
      }
    `)

    await expect(
      call(client, {
        ...parameters,
        frames: [{ executionGas: 50_000n, stateGas: 0n, mode: 255 }],
      }),
    ).rejects.toMatchObject({ cause: { code: -32602 } })

    expect(await getBalance(client, { address: accounts[1].address })).toBe(
      balance,
    )
    expect(
      await getTransactionCount(client, { address: accounts[0].address }),
    ).toBe(nonce)
  })

  test('rejects EOA verification without a proof', async () => {
    await expect(
      call(client, {
        frames: [
          {
            flags: 'approveExecutionAndPayment',
            executionGas: 50_000n,
            stateGas: 0n,
            mode: 'verify',
          },
        ],
      }),
    ).rejects.toThrow('EIP-8141 VERIFY frame failed')
  })
})

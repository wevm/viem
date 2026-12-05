import { Frame as Frame_ox, TxEnvelopeEip8141 } from 'ox'
import {
  fillTransaction,
  getBalance,
  sendRawTransaction,
  sendRawTransactionSync,
  signTransaction,
  waitForTransactionReceipt,
} from 'viem/actions'
import { Frame } from 'viem/frames'
import { describe, expect, test } from 'vitest'
import { accounts, getClient, secp256k1Proof } from '~test/frames/config.js'
import type * as FrameTransaction from '../../frames/internal/transaction.js'

const client = getClient({ account: accounts[0].address })
const proof = Frame_ox.fromProof({
  key: accounts[0].address,
  verifier: 'secp256k1',
})

describe('frames: Frame', () => {
  test('default', async () => {
    const result = await fillTransaction(client, {
      frames: [Frame.verify({ account: accounts[0] })],
    })

    const {
      frameContext,
      hash: _hash,
      ...transaction
    } = result.transaction as FrameTransaction.Prepared<
      typeof result.transaction
    >
    expect(frameContext?.entries.length).toBeGreaterThan(0)
    expect(transaction).toMatchInlineSnapshot(`
      {
        "blobVersionedHashes": [],
        "chainId": 8141,
        "data": undefined,
        "frames": [
          {
            "data": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb9226600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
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
            "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          },
        ],
        "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "gas": undefined,
        "maxFee": 64194000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 0,
        "nonceKeys": [],
        "to": null,
        "type": "eip8141",
        "typeHex": "0x6",
        "value": undefined,
      }
    `)
  })

  test('expands atomic calls without signing or changing state', async () => {
    const balance = await getBalance(client, { address: accounts[1].address })
    const frames = [
      Frame.verify({
        account: {
          ...accounts[0],
          async sign() {
            throw new Error('Simulation must not sign.')
          },
        },
        executionGas: 50_000n,
        stateGas: 0n,
      }),
      Frame.calls([
        {
          to: accounts[1].address,
          value: 1n,
          executionGas: 50_000n,
          stateGas: 0n,
        },
        {
          to: accounts[1].address,
          value: 2n,
          executionGas: 50_000n,
          stateGas: 0n,
        },
      ]),
    ]
    const result = await fillTransaction(client, { frames })

    expect(result.transaction.frames).toMatchInlineSnapshot(`
      [
        {
          "data": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb9226600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
          "executionGas": 3100n,
          "mode": 3,
          "stateGas": 0n,
          "to": "0x00000000000000000000000000000000000081a1",
        },
        {
          "executionGas": 50000n,
          "flags": "approveExecutionAndPayment",
          "mode": "verify",
          "stateGas": 0n,
          "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        },
        {
          "executionGas": 50000n,
          "flags": "atomicBatch",
          "mode": "sender",
          "stateGas": 0n,
          "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
          "value": 1n,
        },
        {
          "executionGas": 50000n,
          "mode": "sender",
          "stateGas": 0n,
          "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
          "value": 2n,
        },
      ]
    `)
    expect(frames).toHaveLength(2)
    expect(await getBalance(client, { address: accounts[1].address })).toBe(
      balance,
    )
  })
})

describe('frames: explicit', () => {
  test('default', async () => {
    const {
      raw,
      transaction: { hash, ...transaction },
    } = await fillTransaction(client, {
      frames: [proof, { flags: 'approveExecutionAndPayment', mode: 'verify' }],
    })

    expect(transaction).toMatchInlineSnapshot(`
      {
        "blobVersionedHashes": [],
        "chainId": 8141,
        "data": undefined,
        "frames": [
          {
            "data": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb922660000000000000000000000000000000000000000000000000000000000000000",
            "executionGas": 3100n,
            "flags": 0,
            "mode": 3,
            "stateGas": 0n,
            "to": "0x00000000000000000000000000000000000081a1",
            "value": 0n,
          },
          {
            "data": "0x",
            "executionGas": 100n,
            "flags": 3,
            "mode": 1,
            "stateGas": 0n,
            "value": 0n,
          },
        ],
        "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "gas": undefined,
        "maxFee": 64194000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 0,
        "nonceKeys": [],
        "to": null,
        "type": "eip8141",
        "typeHex": "0x6",
        "value": undefined,
      }
    `)
    expect(hash).toBe(
      TxEnvelopeEip8141.hash(
        TxEnvelopeEip8141.deserialize(raw as TxEnvelopeEip8141.Serialized),
      ),
    )
  })

  test('fills a frame transaction for signing', async () => {
    const balance = await getBalance(client, { address: accounts[1].address })

    const { transaction } = await fillTransaction(client, {
      frames: [
        proof,
        { flags: 'approveExecutionAndPayment', mode: 'verify' },
        { mode: 'sender', to: accounts[1].address, value: 1n },
      ],
    })
    if (transaction.type !== 'eip8141')
      throw new Error('Expected a frame transaction.')

    expect(await getBalance(client, { address: accounts[1].address })).toBe(
      balance,
    )

    const serializedTransaction = await accounts[0].signTransaction({
      chainId: transaction.chainId,
      frames: transaction.frames,
      maxFee: transaction.maxFee,
      maxPriorityFeePerGas: transaction.maxPriorityFeePerGas,
      nonce: transaction.nonce,
      sender: transaction.from,
    })
    const hash = await sendRawTransaction(client, { serializedTransaction })

    expect((await waitForTransactionReceipt(client, { hash })).status).toBe(
      'success',
    )
    expect(await getBalance(client, { address: accounts[1].address })).toBe(
      balance + 1n,
    )
  })

  test('args: frames.executionGas', async () => {
    const { transaction } = await fillTransaction(client, {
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

    expect(transaction.frames).toMatchInlineSnapshot(`
      [
        {
          "data": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb922660000000000000000000000000000000000000000000000000000000000000000",
          "executionGas": 3100n,
          "flags": 0,
          "mode": 3,
          "stateGas": 0n,
          "to": "0x00000000000000000000000000000000000081a1",
          "value": 0n,
        },
        {
          "data": "0x",
          "executionGas": 50000n,
          "flags": 3,
          "mode": 1,
          "stateGas": 0n,
          "value": 0n,
        },
      ]
    `)
  })

  test('fills state gas for a new recipient', async () => {
    const { transaction } = await fillTransaction(client, {
      frames: [
        proof,
        { flags: 'approveExecutionAndPayment', mode: 'verify' },
        {
          mode: 'sender',
          to: '0x000000000000000000000000000000000000dead',
          value: 1n,
        },
      ],
    })

    expect(transaction.frames).toMatchInlineSnapshot(`
      [
        {
          "data": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb922660000000000000000000000000000000000000000000000000000000000000000",
          "executionGas": 3100n,
          "flags": 0,
          "mode": 3,
          "stateGas": 0n,
          "to": "0x00000000000000000000000000000000000081a1",
          "value": 0n,
        },
        {
          "data": "0x",
          "executionGas": 100n,
          "flags": 3,
          "mode": 1,
          "stateGas": 0n,
          "value": 0n,
        },
        {
          "data": "0x",
          "executionGas": 3000n,
          "flags": 0,
          "mode": 2,
          "stateGas": 183600n,
          "to": "0x000000000000000000000000000000000000dead",
          "value": 1n,
        },
      ]
    `)
  })
})

describe('filled signing helpers', () => {
  test.each(['verify', 'from'] as const)(
    'preserves %s signing callbacks',
    async (kind) => {
      const frame =
        kind === 'verify'
          ? Frame.verify({
              account: accounts[0],
              executionGas: 50_000n,
              stateGas: 50_000n,
            })
          : Frame.from(() => ({
              frame: {
                mode: 'verify',
                flags: 'approveExecutionAndPayment',
                to: accounts[0].address,
                executionGas: 50_000n,
                stateGas: 50_000n,
              },
              proofs: [secp256k1Proof(accounts[0])],
            }))
      const { transaction } = await fillTransaction(client, {
        frames: [frame],
      })
      const { to: _to, ...request } = transaction
      const prepared = {
        ...request,
        sender: accounts[0].address,
      } as FrameTransaction.Transaction
      const [proof, verify] = prepared.frames
      const signed =
        kind === 'verify'
          ? await Frame.sign(verify!, { transaction: prepared })
          : verify!
      const serialized = await signTransaction(client, {
        ...prepared,
        frames: [proof!, signed],
      })
      const receipt = await sendRawTransactionSync(client, {
        serializedTransaction: serialized,
      })
      expect(receipt.status).toMatchInlineSnapshot(`"success"`)
    },
  )
})

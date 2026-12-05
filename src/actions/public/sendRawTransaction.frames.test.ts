import { size, type TransactionSerializableEIP8141 } from 'viem'
import {
  getBalance,
  getBlock,
  getTransaction,
  getTransactionCount,
  getTransactionReceipt,
  prepareTransactionRequest,
  sendRawTransaction,
  signTransaction,
  waitForTransactionReceipt,
} from 'viem/actions'
import { Frame } from 'viem/frames'
import { describe, expect, test } from 'vitest'
import { accounts, chain, getClient } from '~test/frames/config.js'

const client = getClient()

describe('frames: Frame', () => {
  test('sends and reads a transaction with atomic calls', async () => {
    const balance = await getBalance(client, { address: accounts[0].address })
    const prepared = await prepareTransactionRequest(client, {
      account: accounts[1],
      frames: [
        Frame.verify({ account: accounts[1] }),
        Frame.calls([
          { to: accounts[0].address, value: 1n },
          { to: accounts[0].address, value: 2n },
        ]),
      ],
    })
    const serializedTransaction = await signTransaction(client, {
      ...prepared,
      account: accounts[1],
    })
    const hash = await sendRawTransaction(client, { serializedTransaction })
    const receipt = await waitForTransactionReceipt(client, { hash })
    const transaction = await getTransaction(client, { hash })

    expect(receipt.status).toBe('success')
    // The leading proof frame carries the signature: a 64-byte claim and a 65-byte proof.
    expect(size(transaction.frames![0]!.data!)).toBe(129)
    expect(transaction.frames!.slice(1)).toMatchInlineSnapshot(`
      [
        {
          "data": "0x",
          "executionGas": 100n,
          "flags": 3,
          "mode": 1,
          "stateGas": 0n,
          "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
          "value": 0n,
        },
        {
          "data": "0x",
          "executionGas": 3000n,
          "flags": 4,
          "mode": 2,
          "stateGas": 0n,
          "to": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "value": 1n,
        },
        {
          "data": "0x",
          "executionGas": 100n,
          "flags": 0,
          "mode": 2,
          "stateGas": 0n,
          "to": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "value": 2n,
        },
      ]
    `)
    expect(await getBalance(client, { address: accounts[0].address })).toBe(
      balance + 3n,
    )
  })
})

describe('frames: explicit', () => {
  test('sends and reads a frame transaction', async () => {
    const balance = await getBalance(client, { address: accounts[1].address })

    const transaction = {
      chainId: chain.id,
      frames: [
        {
          flags: 'approveExecutionAndPayment',
          executionGas: 50_000n,
          mode: 'verify',
        },
        {
          executionGas: 50_000n,
          mode: 'sender',
          to: accounts[1].address,
          value: 1n,
        },
      ],
      maxFee: 10_000_000_000_000_000n,
      maxPriorityFeePerGas: 1_000_000_000n,
      nonce: await getTransactionCount(client, {
        address: accounts[0].address,
      }),
      sender: accounts[0].address,
    } satisfies TransactionSerializableEIP8141

    const serializedTransaction = await accounts[0].signTransaction(transaction)
    const hash = await sendRawTransaction(client, { serializedTransaction })

    const receipt = await waitForTransactionReceipt(client, { hash })
    expect(await getTransactionReceipt(client, { hash })).toEqual(receipt)

    expect(await getBalance(client, { address: accounts[1].address })).toBe(
      balance + 1n,
    )

    const result = await getTransaction(client, { hash })
    const block = await getBlock(client, {
      blockNumber: receipt.blockNumber,
      includeTransactions: true,
    })
    expect(
      block.transactions.find((transaction) => transaction.hash === hash),
    ).toEqual(result)
    const {
      blockHash: _blockHash,
      blockNumber: _blockNumber,
      blockTimestamp: _blockTimestamp,
      gasPrice: _gasPrice,
      hash: _hash,
      ...rest
    } = result
    expect(size(rest.frames![0]!.data!)).toBe(129)
    expect({ ...rest, frames: rest.frames!.slice(1) }).toMatchInlineSnapshot(`
      {
        "blobVersionedHashes": [],
        "chainId": 8141,
        "frames": [
          {
            "data": "0x",
            "executionGas": 50000n,
            "flags": 3,
            "mode": 1,
            "stateGas": 0n,
            "value": 0n,
          },
          {
            "data": "0x",
            "executionGas": 50000n,
            "flags": 0,
            "mode": 2,
            "stateGas": 0n,
            "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
            "value": 1n,
          },
        ],
        "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "gas": undefined,
        "maxFee": 10000000000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 0,
        "nonceKeys": [],
        "to": null,
        "transactionIndex": 0,
        "type": "eip8141",
        "typeHex": "0x6",
        "value": undefined,
      }
    `)
    const {
      blockHash: _receiptBlockHash,
      blockNumber: _receiptBlockNumber,
      effectiveGasPrice: _effectiveGasPrice,
      logs,
      ...receipt_
    } = receipt
    expect({
      ...receipt_,
      frameReceipts: receipt_.frameReceipts?.map(({ logs, ...frame }) => ({
        ...frame,
        logs: logs.map(({ address, data, topics }) => ({
          address,
          data,
          topics,
        })),
      })),
      logs: logs.map(
        ({
          blockHash: _blockHash,
          blockNumber: _blockNumber,
          blockTimestamp: _blockTimestamp,
          ...log
        }) => log,
      ),
    }).toMatchInlineSnapshot(`
      {
        "blobGasPrice": 1n,
        "blobGasUsed": 0n,
        "contractAddress": null,
        "cumulativeGasUsed": 27873n,
        "frameReceipts": [
          {
            "executionGasUsed": 3100n,
            "gasUsed": 3100n,
            "logs": [],
            "stateGasUsed": 0n,
            "status": "success",
          },
          {
            "executionGasUsed": 100n,
            "gasUsed": 100n,
            "logs": [],
            "stateGasUsed": 0n,
            "status": "success",
          },
          {
            "executionGasUsed": 3000n,
            "gasUsed": 3000n,
            "logs": [
              {
                "address": "0xfffffffffffffffffffffffffffffffffffffffe",
                "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
                "topics": [
                  "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
                  "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
                  "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
                ],
              },
            ],
            "stateGasUsed": 0n,
            "status": "success",
          },
        ],
        "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "gasUsed": 27873n,
        "logs": [
          {
            "address": "0xfffffffffffffffffffffffffffffffffffffffe",
            "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
              "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
              "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
            ],
            "transactionHash": "0x8b4986fa10943960c3ed9a033656c48f05bc43fc1c8395812487e8387e149e35",
            "transactionIndex": 0,
          },
        ],
        "logsBloom": "0x00000000000000000002000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000800000000002000000100000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000002000000200008000000000000000000002000000000000000000000400000000000000000000000000000000001000000000000000000000000000000",
        "payer": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "status": "success",
        "to": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "transactionHash": "0x8b4986fa10943960c3ed9a033656c48f05bc43fc1c8395812487e8387e149e35",
        "transactionIndex": 0,
        "type": "eip8141",
      }
    `)
  })

  test('rolls back an atomic batch and skips the remaining frames', async () => {
    const balance = await getBalance(client, { address: accounts[1].address })

    const transaction = {
      chainId: chain.id,
      frames: [
        {
          flags: 'approveExecutionAndPayment',
          executionGas: 50_000n,
          mode: 'verify',
        },
        {
          flags: 'atomicBatch',
          executionGas: 50_000n,
          mode: 'sender',
          to: accounts[1].address,
          value: 1n,
        },
        // The expiry verifier reverts for a timestamp in the past.
        {
          data: '0x0000000000000000',
          flags: 'atomicBatch',
          executionGas: 50_000n,
          mode: 'sender',
          to: '0x81413f0cf12e9b6a49b1d0439e081c577d57ffff',
        },
        {
          executionGas: 50_000n,
          mode: 'sender',
          to: accounts[1].address,
          value: 2n,
        },
      ],
      maxFee: 10_000_000_000_000_000n,
      maxPriorityFeePerGas: 1_000_000_000n,
      nonce: await getTransactionCount(client, {
        address: accounts[0].address,
      }),
      sender: accounts[0].address,
    } satisfies TransactionSerializableEIP8141

    const serializedTransaction = await accounts[0].signTransaction(transaction)
    const hash = await sendRawTransaction(client, { serializedTransaction })

    const receipt = await waitForTransactionReceipt(client, { hash })

    expect(await getBalance(client, { address: accounts[1].address })).toBe(
      balance,
    )
    const {
      blockHash: _receiptBlockHash,
      blockNumber: _receiptBlockNumber,
      effectiveGasPrice: _effectiveGasPrice,
      logs,
      ...receipt_
    } = receipt
    expect({
      ...receipt_,
      frameReceipts: receipt_.frameReceipts?.map(({ logs, ...frame }) => ({
        ...frame,
        logs: logs.map(({ address, data, topics }) => ({
          address,
          data,
          topics,
        })),
      })),
      logs: logs.map(
        ({
          blockHash: _blockHash,
          blockNumber: _blockNumber,
          blockTimestamp: _blockTimestamp,
          ...log
        }) => log,
      ),
    }).toMatchInlineSnapshot(`
      {
        "blobGasPrice": 1n,
        "blobGasUsed": 0n,
        "contractAddress": null,
        "cumulativeGasUsed": 37235n,
        "frameReceipts": [
          {
            "executionGasUsed": 3100n,
            "gasUsed": 3100n,
            "logs": [],
            "stateGasUsed": 0n,
            "status": "success",
          },
          {
            "executionGasUsed": 100n,
            "gasUsed": 100n,
            "logs": [],
            "stateGasUsed": 0n,
            "status": "success",
          },
          {
            "executionGasUsed": 3000n,
            "gasUsed": 3000n,
            "logs": [],
            "stateGasUsed": 0n,
            "status": "success",
          },
          {
            "executionGasUsed": 3056n,
            "gasUsed": 3056n,
            "logs": [],
            "stateGasUsed": 0n,
            "status": "reverted",
          },
          {
            "executionGasUsed": 0n,
            "gasUsed": 0n,
            "logs": [],
            "stateGasUsed": 0n,
            "status": "skipped",
          },
        ],
        "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "gasUsed": 37235n,
        "logs": [],
        "logsBloom": "0x00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
        "payer": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "status": "reverted",
        "to": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "transactionHash": "0x689eb782eb6caae58c1ef983028f8ceb6719468a7f6eebf9e27dede3f66af4e3",
        "transactionIndex": 0,
        "type": "eip8141",
      }
    `)
  })
})

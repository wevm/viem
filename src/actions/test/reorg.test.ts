import { createTestClient, defineChain, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import {
  getBlock,
  getTransactionCount,
  mine,
  reorg,
  sendTransaction,
} from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'
import { celo } from '../../chains/index.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  await mine(client, { blocks: 1 })
  const hash = await sendTransaction(client, {
    account: accounts[0].address,
    to: accounts[1].address,
    value: 1n,
  })
  await mine(client, { blocks: 1 })
  const block = await getBlock(client)
  expect(block.transactions).toEqual([hash])

  await reorg(client, { depth: 1 })

  const reorged = await getBlock(client)
  expect(reorged.number - block.number).toMatchInlineSnapshot(`0n`)
  expect(reorged.transactions).toMatchInlineSnapshot(`[]`)

  const formatted = createTestClient({
    chain: defineChain({
      ...client.chain,
      formatters: {
        transactionRequest: celo.formatters.transactionRequest,
      },
      serializers: undefined,
    }),
    mode: 'anvil',
    transport: http(),
  })
  await expect(() =>
    reorg(formatted, {
      depth: 1,
      transactions: [
        {
          block: 1,
          transaction: {
            feeCurrency: '0x765de816845861e75a25fca122bb6898b8b1282a',
            from: accounts[0].address,
            to: accounts[1].address,
          },
        },
      ],
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [InvalidParamsRpcError: Invalid parameters were provided to the RPC method.
    Double check you have provided the correct parameters.

    URL: http://localhost
    Request body: {"method":"anvil_reorg","params":[1,[[{"from":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","to":"0x70997970c51812dc3a010c7d01b50e0d17dc79c8","feeCurrency":"0x765de816845861e75a25fca122bb6898b8b1282a"},1]]]}

    Details: Block number for reorg tx will exceed the reorged chain height. Block number 1 must not exceed (depth-1) 0
    Version: viem@x.y.z]
  `)
})

test('behavior: transactions', async () => {
  await mine(client, { blocks: 2 })
  const block = await getBlock(client)
  const account = privateKeyToAccount(accounts[3].privateKey)
  const serialized = await account.signTransaction({
    chainId: anvilMainnet.chain.id,
    gas: 21_000n,
    maxFeePerGas: 100_000_000_000n,
    nonce: await getTransactionCount(client, { address: account.address }),
    to: accounts[4].address,
    value: 3n,
  })

  await reorg(client, {
    depth: 2,
    transactions: [
      {
        block: 0,
        transaction: {
          from: accounts[2].address,
          to: accounts[1].address,
          value: 2n,
        },
      },
      { block: 1, transaction: serialized },
    ],
  })

  const blocks = await Promise.all(
    [block.number - 1n, block.number].map((blockNumber) =>
      getBlock(client, { blockNumber, includeTransactions: true }),
    ),
  )
  expect(
    blocks.map(({ transactions }) =>
      transactions.map(({ from, to, value }) => ({ from, to, value })),
    ),
  ).toMatchInlineSnapshot(`
    [
      [
        {
          "from": "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc",
          "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
          "value": 2n,
        },
      ],
      [
        {
          "from": "0x90f79bf6eb2c4f870365e785982e1f101e93b906",
          "to": "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65",
          "value": 3n,
        },
      ],
    ]
  `)
})

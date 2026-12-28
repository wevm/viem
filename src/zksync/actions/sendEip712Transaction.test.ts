import { createClient, createWalletClient, custom, http } from 'viem'
import { getTransaction } from 'viem/actions'
import { zksync } from 'viem/chains'
import { expect, test } from 'vitest'
import { anvilZksync } from '~test/anvil.js'
import { accounts } from '~test/constants.js'
import { createRpcProxy } from '~test/utils.js'
import { privateKeyToAccount } from '../../accounts/privateKeyToAccount.js'
import type { EIP1193RequestFn } from '../../index.js'
import type { NonceManager } from '../../utils/nonceManager.js'
import type { ZksyncTransactionRequestEIP712 } from '../../zksync/index.js'
import { sendEip712Transaction } from './sendEip712Transaction.js'

const sourceAccount = accounts[0]

const client = anvilZksync.getClient()

client.request = (async ({ method, params }) => {
  if (method === 'eth_sendRawTransaction')
    return '0x9afe47f3d95eccfc9210851ba5f877f76d372514a26b48bad848a07f77c33b87'
  if (method === 'eth_estimateGas') return 158774n
  return anvilZksync.getClient().request({ method, params } as any)
}) as EIP1193RequestFn

const base: ZksyncTransactionRequestEIP712 = {
  from: '0x0000000000000000000000000000000000000000',
  paymaster: '0xFD9aE5ebB0F6656f4b77a0E99dCbc5138d54b0BA',
  paymasterInput:
    '0x8c5a344500000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000000',
}

test('default', async () => {
  expect(
    await sendEip712Transaction(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      ...base,
    }),
  ).toMatchInlineSnapshot(
    `"0x9afe47f3d95eccfc9210851ba5f877f76d372514a26b48bad848a07f77c33b87"`,
  )
})

test('behavior: null account', async () => {
  const requests: unknown[] = []
  const url = await createRpcProxy(anvilZksync.rpcUrl.http, (request) => {
    requests.push(request)
    return undefined
  })
  const client = createClient({
    account: privateKeyToAccount(accounts[1].privateKey),
    chain: anvilZksync.chain,
    transport: http(url),
  })

  const hash = await sendEip712Transaction(client, {
    account: null,
    to: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
    type: 'eip712',
    value: 1n,
  })

  expect(requests).toMatchInlineSnapshot(`
    [
      {
        "id": 1,
        "jsonrpc": "2.0",
        "method": "eth_chainId",
      },
      {
        "id": 2,
        "jsonrpc": "2.0",
        "method": "eth_sendTransaction",
        "params": [
          {
            "eip712Meta": {
              "gasPerPubdata": "0xc350",
            },
            "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
            "type": "0x71",
            "value": "0x1",
          },
        ],
      },
    ]
  `)

  const {
    blockHash: _blockHash,
    blockNumber: _blockNumber,
    blockTimestamp: _blockTimestamp,
    gasPrice: _gasPrice,
    hash: _hash,
    maxFeePerGas: _maxFeePerGas,
    nonce: _nonce,
    r: _r,
    s: _s,
    transactionIndex: _transactionIndex,
    v: _v,
    yParity: _yParity,
    ...transaction
  } = await getTransaction(client, { hash })
  expect(transaction).toMatchInlineSnapshot(`
    {
      "accessList": [],
      "chainId": 324,
      "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
      "gas": 21000n,
      "input": "0x",
      "l1BatchNumber": null,
      "l1BatchTxIndex": null,
      "maxPriorityFeePerGas": 1000000000n,
      "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
      "type": "eip1559",
      "typeHex": "0x2",
      "value": 1n,
    }
  `)
})

test('failed send resets consumed nonce', async () => {
  type Reset = Parameters<NonceManager['reset']>[0]
  const resets: Reset[] = []
  const nonceManager: NonceManager = {
    async consume() {
      return 1
    },
    async get() {
      return 1
    },
    increment() {},
    reset(parameters) {
      resets.push(parameters)
    },
  }
  const account = privateKeyToAccount(sourceAccount.privateKey, {
    nonceManager,
  })
  const client = createWalletClient({
    chain: zksync,
    transport: custom({
      async request({ method }) {
        if (method === 'eth_chainId') return '0x144'
        if (method === 'eth_sendRawTransaction')
          throw new Error('rate limit exceeded')
        return '0x0'
      },
    }),
  })

  await expect(
    sendEip712Transaction(client, {
      account,
      gas: 21_000n,
      maxFeePerGas: 1n,
      maxPriorityFeePerGas: 1n,
      to: account.address,
      type: 'eip712',
      value: 1n,
    }),
  ).rejects.toThrow()

  expect(resets).toMatchInlineSnapshot(`
    [
      {
        "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "chainId": 324,
        "nonce": 1,
      },
    ]
  `)
})

test('failed send with an explicit nonce does not reset', async () => {
  type Reset = Parameters<NonceManager['reset']>[0]
  const resets: Reset[] = []
  const nonceManager: NonceManager = {
    async consume() {
      return 1
    },
    async get() {
      return 1
    },
    increment() {},
    reset(parameters) {
      resets.push(parameters)
    },
  }
  const account = privateKeyToAccount(sourceAccount.privateKey, {
    nonceManager,
  })
  const client = createWalletClient({
    chain: zksync,
    transport: custom({
      async request({ method }) {
        if (method === 'eth_chainId') return '0x144'
        if (method === 'eth_sendRawTransaction')
          throw new Error('rate limit exceeded')
        return '0x0'
      },
    }),
  })

  await expect(
    sendEip712Transaction(client, {
      account,
      gas: 21_000n,
      maxFeePerGas: 1n,
      maxPriorityFeePerGas: 1n,
      nonce: 7,
      to: account.address,
      type: 'eip712',
      value: 1n,
    }),
  ).rejects.toThrow()

  expect(resets).toMatchInlineSnapshot(`[]`)
})

test('errors: no account', async () => {
  await expect(() =>
    // @ts-expect-error
    sendEip712Transaction(client, base),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [AccountNotFoundError: Could not find an Account to execute with this Action.
    Please provide an Account with the \`account\` argument on the Action, or by supplying an \`account\` to the Client.

    Docs: https://viem.sh/docs/actions/wallet/sendTransaction
    Version: viem@x.y.z]
  `)
})

test('errors: invalid eip712 tx', async () => {
  await expect(() =>
    sendEip712Transaction(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [TransactionExecutionError: Transaction is not an EIP712 transaction.

    Transaction must:
      - include \`type: "eip712"\`
      - include one of the following: \`customSignature\`, \`paymaster\`, \`paymasterInput\`, \`gasPerPubdata\`, \`factoryDeps\`

    Request Arguments:
      chain:  ZKsync Era (Local) (id: 324)
      from:   0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266

    Version: viem@x.y.z]
  `)
})

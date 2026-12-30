import { fallback, http, webSocket } from 'viem'
import { describe, expect, test, vi } from 'vitest'
import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'
import { createRpcProxy } from '~test/utils.js'
import { type Client, createClient } from '../../clients/createClient.js'
import { parseEther } from '../../utils/unit/parseEther.js'
import { wait } from '../../utils/wait.js'
import { mine } from '../test/mine.js'
import { sendTransaction } from '../wallet/sendTransaction.js'

import * as createPendingTransactionFilter from './createPendingTransactionFilter.js'
import * as getFilterChanges from './getFilterChanges.js'
import {
  type OnTransactionsParameter,
  watchPendingTransactions,
} from './watchPendingTransactions.js'

const client = anvilMainnet.getClient()
const webSocketClient = createClient({
  ...anvilMainnet.clientConfig,
  transport: webSocket(),
})

describe('poll', () => {
  test('watches for pending transactions', { timeout: 10_000 }, async () => {
    await wait(1000)

    let transactions: OnTransactionsParameter = []
    const unwatch = watchPendingTransactions(client, {
      onTransactions: (transactions_) => {
        transactions = [...transactions, ...transactions_]
      },
      poll: true,
    })
    await wait(1000)
    await sendTransaction(client, {
      account: accounts[0].address,
      to: accounts[1].address,
      value: parseEther('1'),
    })
    await wait(1000)
    await sendTransaction(client, {
      account: accounts[2].address,
      to: accounts[3].address,
      value: parseEther('1'),
    })
    await wait(1500)
    unwatch()
    expect(transactions.length).toBe(2)

    await mine(client, { blocks: 1 })
  })

  test('watches for pending transactions (unbatched)', async () => {
    await wait(1000)

    let transactions: OnTransactionsParameter = []
    const unwatch = watchPendingTransactions(client, {
      batch: false,
      onTransactions: (transactions_) => {
        transactions = [...transactions, ...transactions_]
      },
      poll: true,
    })
    await wait(1000)
    await sendTransaction(client, {
      account: accounts[0].address,
      to: accounts[1].address,
      value: parseEther('1'),
    })
    await wait(1000)
    await sendTransaction(client, {
      account: accounts[0].address,
      to: accounts[1].address,
      value: parseEther('1'),
    })
    await sendTransaction(client, {
      account: accounts[0].address,
      to: accounts[1].address,
      value: parseEther('1'),
    })
    await wait(2000)
    unwatch()
    expect(transactions.length).toBe(3)

    await mine(client, { blocks: 1 })
  })

  describe('errors', () => {
    test('handles error thrown from creating filter', async () => {
      vi.spyOn(
        createPendingTransactionFilter,
        'createPendingTransactionFilter',
      ).mockRejectedValueOnce(new Error('foo'))

      let unwatch: () => void = () => null
      const error = await new Promise((resolve) => {
        unwatch = watchPendingTransactions(client, {
          onTransactions: () => null,
          onError: resolve,
          poll: true,
        })
      })
      expect(error).toMatchInlineSnapshot('[Error: foo]')
      unwatch()
    })

    test('handles error thrown from filter changes', async () => {
      vi.spyOn(getFilterChanges, 'getFilterChanges').mockRejectedValueOnce(
        new Error('bar'),
      )

      let unwatch: () => void = () => null
      const error = await new Promise((resolve) => {
        unwatch = watchPendingTransactions(client, {
          onTransactions: () => null,
          onError: resolve,
          poll: true,
        })
      })
      expect(error).toMatchInlineSnapshot('[Error: bar]')
      unwatch()
    })
  })

  test('re-creates the filter if the active filter uninstalls', async () => {
    // The node uninstalls the filter (e.g. it expired) before the first poll.
    const recreated = Promise.withResolvers<void>()
    let uninstalled = false
    const url = await createRpcProxy(
      anvilMainnet.rpcUrl.http,
      async ({ method, params }) => {
        if (method === 'eth_getFilterChanges') {
          if (uninstalled) recreated.resolve()
          else
            uninstalled = await client.request({
              method: 'eth_uninstallFilter',
              params: [params[0] as `0x${string}`],
            })
        }
        return undefined
      },
    )
    const client_ = createClient({
      ...anvilMainnet.clientConfig,
      transport: http(url),
    })

    const errors: string[] = []
    const received = Promise.withResolvers<OnTransactionsParameter>()
    const unwatch = watchPendingTransactions(client_, {
      onError: (error) => errors.push(error.name),
      onTransactions: received.resolve,
      poll: true,
      pollingInterval: 100,
    })
    await recreated.promise
    const hash = await sendTransaction(client, {
      account: accounts[0].address,
      to: accounts[1].address,
      value: parseEther('1'),
    })
    const transactions = await received.promise
    unwatch()

    expect(transactions).toEqual([hash])
    expect(errors).toMatchInlineSnapshot(`
      [
        "InvalidInputRpcError",
      ]
    `)

    await mine(client, { blocks: 1 })
  })

  test('uninstalls a filter created after unwatch', async () => {
    const started = Promise.withResolvers<void>()
    const hold = Promise.withResolvers<void>()
    let filterId: `0x${string}` | undefined

    const url = await createRpcProxy(
      anvilMainnet.rpcUrl.http,
      async ({ method, params }) => {
        if (method !== 'eth_newPendingTransactionFilter') return undefined
        const response = await fetch(anvilMainnet.rpcUrl.http, {
          body: JSON.stringify({
            id: 0,
            jsonrpc: '2.0',
            method,
            params,
          }),
          headers: { 'Content-Type': 'application/json' },
          method: 'POST',
        })
        const json = (await response.json()) as { result: `0x${string}` }
        filterId = json.result
        started.resolve()
        await hold.promise
        return { result: json.result }
      },
    )
    const client_ = createClient({
      ...anvilMainnet.clientConfig,
      transport: http(url),
    })

    const unwatch = watchPendingTransactions(client_, {
      onTransactions: () => {},
      poll: true,
      pollingInterval: 100,
    })
    await started.promise
    unwatch()
    hold.resolve()

    const status = await (async () => {
      const deadline = Date.now() + 2_000
      while (Date.now() < deadline) {
        try {
          await client.request({
            method: 'eth_getFilterChanges',
            params: [filterId!],
          })
        } catch {
          return 'uninstalled'
        }
        await wait(50)
      }
      return 'alive'
    })()
    expect(status).toMatchInlineSnapshot(`"uninstalled"`)
  })
})

describe('subscribe', () => {
  test.each(['http', 'webSocket'])(
    'subscribes through a fallback transport with %s first',
    async (first) => {
      const client_ = createClient({
        chain: anvilMainnet.chain,
        transport: fallback(
          first === 'http' ? [http(), webSocket()] : [webSocket(), http()],
        ),
      })
      const rpc = await webSocketClient.transport.getRpcClient()
      const transactions: OnTransactionsParameter = []
      const unwatch = watchPendingTransactions(client_, {
        onTransactions: (hashes) => transactions.push(...hashes),
        poll: false,
      })

      try {
        await expect.poll(() => rpc.subscriptions.size).toBe(1)
        const hash = await sendTransaction(client, {
          account: accounts[0].address,
          to: accounts[1].address,
          value: parseEther('1'),
        })

        await expect.poll(() => transactions).toEqual([hash])
      } finally {
        unwatch()
        await mine(client, { blocks: 1 })
      }
      expect(rpc.subscriptions.size).toBe(0)
    },
  )

  test('watches for pending transactions', { timeout: 10_000 }, async () => {
    await wait(1000)

    let transactions: OnTransactionsParameter = []
    const unwatch = watchPendingTransactions(webSocketClient, {
      onTransactions: (transactions_) => {
        transactions = [...transactions, ...transactions_]
      },
    })
    await wait(1000)
    await sendTransaction(client, {
      account: accounts[0].address,
      to: accounts[1].address,
      value: parseEther('1'),
    })
    await wait(1000)
    await sendTransaction(client, {
      account: accounts[2].address,
      to: accounts[3].address,
      value: parseEther('1'),
    })
    await wait(1500)
    unwatch()
    expect(transactions.length).toBe(2)

    await mine(client, { blocks: 1 })
  })

  describe('errors', () => {
    test('handles error thrown on init', async () => {
      const client = {
        ...webSocketClient,
        transport: {
          ...webSocketClient.transport,
          subscribe() {
            throw new Error('error')
          },
        },
      }

      let unwatch: () => void = () => null
      const error = await new Promise((resolve) => {
        unwatch = watchPendingTransactions(client, {
          onTransactions: () => null,
          onError: resolve,
        })
      })
      expect(error).toMatchInlineSnapshot('[Error: error]')
      unwatch()
    })

    test('handles error thrown on event', async () => {
      const client = {
        ...webSocketClient,
        transport: {
          ...webSocketClient.transport,
          subscribe({ onError }: any) {
            onError(new Error('error'))
          },
        },
      }

      let unwatch: () => void = () => null
      const error = await new Promise((resolve) => {
        unwatch = watchPendingTransactions(client as Client, {
          onTransactions: () => null,
          onError: resolve,
        })
      })
      expect(error).toMatchInlineSnapshot('[Error: error]')
      unwatch()
    })
  })
})

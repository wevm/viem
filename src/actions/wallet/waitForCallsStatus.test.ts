import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'
import { mainnet } from '../../chains/index.js'
import { createClient } from '../../clients/createClient.js'
import { custom } from '../../clients/transports/custom.js'
import { BundleFailedError } from '../../errors/calls.js'
import { RpcRequestError } from '../../errors/request.js'
import type {
  WalletCallReceipt,
  WalletGetCallsStatusReturnType,
} from '../../types/eip1193.js'
import type { Hex } from '../../types/misc.js'
import { getHttpRpcClient, parseEther } from '../../utils/index.js'
import { uid } from '../../utils/uid.js'
import { mine } from '../index.js'
import { sendCalls } from './sendCalls.js'
import { waitForCallsStatus } from './waitForCallsStatus.js'

const testClient = anvilMainnet.getClient()

type Uid = string
type TxHashes = Hex[]
const calls = new Map<Uid, TxHashes>()

const getClient = ({
  onRequest,
}: {
  onRequest?: ({ method, params }: any) => void
} = {}) =>
  createClient({
    pollingInterval: 100,
    transport: custom({
      async request({ method, params }) {
        onRequest?.({ method, params })

        const rpcClient = getHttpRpcClient(anvilMainnet.rpcUrl.http)

        if (method === 'wallet_getCallsStatus') {
          const hashes = calls.get(params[0])
          if (!hashes)
            return {
              atomic: false,
              chainId: '0x1',
              id: params[0],
              receipts: [],
              status: 100,
              version: '2.0.0',
            } satisfies WalletGetCallsStatusReturnType

          const receipts = await Promise.all(
            hashes.map(async (hash) => {
              const { result, error } = await rpcClient.request({
                body: {
                  method: 'eth_getTransactionReceipt',
                  params: [hash],
                  id: 0,
                },
              })
              if (error)
                throw new RpcRequestError({
                  body: { method, params },
                  error,
                  url: anvilMainnet.rpcUrl.http,
                })
              return {
                blockHash: result.blockHash,
                blockNumber: result.blockNumber,
                gasUsed: result.gasUsed,
                logs: result.logs,
                status: result.status,
                transactionHash: result.transactionHash,
              } satisfies WalletCallReceipt
            }),
          )
          return {
            atomic: false,
            chainId: '0x1',
            id: params[0],
            receipts,
            status: 200,
            version: '2.0.0',
          } satisfies WalletGetCallsStatusReturnType
        }

        if (method === 'wallet_sendCalls') {
          const hashes: TxHashes = []
          for (const call of params[0].calls) {
            const { result, error } = await rpcClient.request({
              body: {
                method: 'eth_sendTransaction',
                params: [call],
                id: 0,
              },
            })
            if (error)
              throw new RpcRequestError({
                body: { method, params },
                error,
                url: anvilMainnet.rpcUrl.http,
              })
            hashes.push(result)
          }
          const uid_ = uid()
          setTimeout(() => {
            calls.set(uid_, hashes)
          }, 1000)
          return uid_
        }

        return null
      },
    }),
  })

test('default', async () => {
  const requests: unknown[] = []

  const client = getClient({
    onRequest({ params }) {
      requests.push(params)
    },
  })

  const { id } = await sendCalls(client, {
    account: accounts[0].address,
    calls: [
      {
        to: accounts[1].address,
        value: parseEther('1'),
      },
      {
        to: accounts[2].address,
      },
      {
        data: '0xcafebabe',
        to: accounts[3].address,
        value: parseEther('100'),
      },
    ],
    chain: mainnet,
  })

  expect(id).toBeDefined()

  await mine(testClient, { blocks: 1 })

  const {
    id: id_,
    receipts,
    ...rest
  } = await waitForCallsStatus(client, {
    id,
  })
  expect(id_).toBeDefined()
  expect(rest).toMatchInlineSnapshot(`
    {
      "atomic": false,
      "chainId": 1,
      "status": "success",
      "statusCode": 200,
      "version": "2.0.0",
    }
  `)
  expect(receipts!.length).toBe(3)
})

test('behavior: timeout exceeded', async () => {
  const client = getClient()

  const { id } = await sendCalls(client, {
    account: accounts[0].address,
    calls: [
      {
        to: accounts[1].address,
        value: parseEther('1'),
      },
      {
        to: accounts[2].address,
      },
      {
        data: '0xcafebabe',
        to: accounts[3].address,
        value: parseEther('100'),
      },
    ],
    chain: mainnet,
  })

  expect(id).toBeDefined()

  await mine(testClient, { blocks: 1 })

  await expect(() =>
    waitForCallsStatus(client, {
      id,
      timeout: 100,
    }),
  ).rejects.toThrowError('Timed out while waiting for call bundle')
})

test('behavior: `wallet_getCallsStatus` failure', async () => {
  const client = getClient({
    onRequest({ method }) {
      if (method === 'wallet_getCallsStatus') {
        throw new RpcRequestError({
          body: { method, params: [id] },
          error: { code: 1, message: 'test' },
          url: anvilMainnet.rpcUrl.http,
        })
      }
    },
  })

  const { id } = await sendCalls(client, {
    account: accounts[0].address,
    calls: [
      {
        to: accounts[1].address,
        value: parseEther('1'),
      },
      {
        to: accounts[2].address,
      },
      {
        data: '0xcafebabe',
        to: accounts[3].address,
        value: parseEther('100'),
      },
    ],
    chain: mainnet,
  })

  expect(id).toBeDefined()

  await mine(testClient, { blocks: 1 })

  await expect(() =>
    waitForCallsStatus(client, {
      id,
    }),
  ).rejects.toThrowError('RPC Request failed.')
})

test('behavior: throwOnFailure = true with failed bundle', async () => {
  const client = createClient({
    pollingInterval: 100,
    transport: custom({
      async request({ params }) {
        return {
          atomic: false,
          chainId: '0x1',
          id: params[0],
          receipts: [],
          status: 400,
          version: '2.0.0',
        } satisfies WalletGetCallsStatusReturnType
      },
    }),
  })

  try {
    await waitForCallsStatus(client, {
      id: 'test-bundle-id',
      throwOnFailure: true,
    })
  } catch (e) {
    const error = e as BundleFailedError
    expect(error).toBeInstanceOf(BundleFailedError)
    expect((error as BundleFailedError).name).toBe('BundleFailedError')
    expect((error as BundleFailedError).result.status).toBe('failure')
    expect((error as BundleFailedError).result.statusCode).toBe(400)
  }
})

test('behavior: throwOnFailure = false with failed bundle (default)', async () => {
  const client = createClient({
    pollingInterval: 100,
    transport: custom({
      async request({ params }) {
        return {
          atomic: false,
          chainId: '0x1',
          id: params[0],
          receipts: [],
          status: 400,
          version: '2.0.0',
        } satisfies WalletGetCallsStatusReturnType
      },
    }),
  })

  const id = 'test-bundle-id'

  // Should not throw by default (throwOnFailure = false)
  const result = await waitForCallsStatus(client, {
    id,
  })

  expect(result.status).toBe('failure')
  expect(result.statusCode).toBe(400)
  expect(result.id).toBe(id)
})

test('behavior: throwOnFailure = false explicitly with failed bundle', async () => {
  const client = createClient({
    pollingInterval: 100,
    transport: custom({
      async request({ params }) {
        return {
          atomic: false,
          chainId: '0x1',
          id: params[0],
          receipts: [],
          status: 500,
          version: '2.0.0',
        } satisfies WalletGetCallsStatusReturnType
      },
    }),
  })

  const id = 'test-bundle-id'

  const result = await waitForCallsStatus(client, {
    id,
    throwOnFailure: false,
  })

  expect(result.status).toBe('failure')
  expect(result.statusCode).toBe(500)
  expect(result.id).toBe(id)
})

test('behavior: throwOnFailure = true with successful bundle', async () => {
  const client = getClient()

  const { id } = await sendCalls(client, {
    account: accounts[0].address,
    calls: [
      {
        to: accounts[1].address,
        value: parseEther('1'),
      },
    ],
    chain: mainnet,
  })

  expect(id).toBeDefined()

  await mine(testClient, { blocks: 1 })

  const result = await waitForCallsStatus(client, {
    id,
    throwOnFailure: true,
  })

  expect(result.status).toBe('success')
  expect(result.statusCode).toBe(200)
})

const getStatusClient = (statusOf: (request: number) => number) => {
  let requests = 0

  return createClient({
    chain: mainnet,
    pollingInterval: 50,
    transport: custom({
      async request({ method, params }) {
        if (method !== 'wallet_getCallsStatus')
          throw new Error(`unexpected method: ${method}`)

        return {
          atomic: true,
          chainId: '0x1',
          id: params[0],
          receipts: [],
          status: statusOf(++requests),
          version: '2.0.0',
        }
      },
    }),
  })
}

test('behavior: concurrent waits resolve according to their own options', async () => {
  const client = getStatusClient((request) => (request === 1 ? 100 : 200))

  const [, second] = await Promise.all([
    waitForCallsStatus(client, { id: '0x01', status: () => true }),
    waitForCallsStatus(client, { id: '0x01' }),
  ])

  expect(second.statusCode).toBe(200)
})

test('behavior: concurrent waits with same-source status predicates do not share an observer', async () => {
  const client = getStatusClient((request) => (request <= 2 ? 100 : 200))

  const atLeast =
    (code: number) =>
    ({ statusCode }: { statusCode: number }) =>
      statusCode >= code

  const [pending, confirmed] = await Promise.all([
    waitForCallsStatus(client, { id: '0x03', status: atLeast(100) }),
    waitForCallsStatus(client, { id: '0x03', status: atLeast(200) }),
  ])

  expect(pending.statusCode).toBe(100)
  expect(confirmed.statusCode).toBe(200)
})

test('behavior: resolves a later wait after concurrent waits', async () => {
  const client = getStatusClient(() => 200)

  await Promise.all([
    waitForCallsStatus(client, { id: '0x02' }),
    waitForCallsStatus(client, { id: '0x02' }),
  ])

  // A later wait for the same id must poll again and resolve.
  // Before the fix, it never polled and only failed on timeout.
  const later = await waitForCallsStatus(client, {
    id: '0x02',
    timeout: 2_000,
  })

  expect(later.statusCode).toBe(200)
})

describe('behavior: timeout timers', () => {
  const pollingInterval = 50

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  // `poll` still waits one interval after `unpoll`, so flush that wait
  // before asserting that no timeout timers remain.
  const drainPollWait = () => vi.advanceTimersByTimeAsync(pollingInterval)

  test('single caller settle leaves no pending timers', async () => {
    const client = getStatusClient(() => 200)

    const result = await waitForCallsStatus(client, {
      id: '0xtimer-single',
      timeout: 60_000,
    })
    expect(result.statusCode).toBe(200)

    await drainPollWait()
    expect(vi.getTimerCount()).toBe(0)
  })

  test('concurrent callers settle with no pending timers', async () => {
    const client = getStatusClient(() => 200)

    const [first, second] = await Promise.all([
      waitForCallsStatus(client, {
        id: '0xtimer-concurrent',
        timeout: 60_000,
      }),
      waitForCallsStatus(client, {
        id: '0xtimer-concurrent',
        timeout: 60_000,
      }),
    ])
    expect(first.statusCode).toBe(200)
    expect(second.statusCode).toBe(200)

    await drainPollWait()
    expect(vi.getTimerCount()).toBe(0)
  })

  test('concurrent callers reject with no pending timers', async () => {
    const client = createClient({
      chain: mainnet,
      pollingInterval,
      transport: custom(
        {
          async request({ method }) {
            throw new Error(`unexpected method: ${method}`)
          },
        },
        { retryCount: 0 },
      ),
    })

    await expect(
      Promise.all([
        waitForCallsStatus(client, {
          id: '0xtimer-reject',
          retryCount: 0,
          timeout: 60_000,
        }),
        waitForCallsStatus(client, {
          id: '0xtimer-reject',
          retryCount: 0,
          timeout: 60_000,
        }),
      ]),
    ).rejects.toThrowError()

    await drainPollWait()
    expect(vi.getTimerCount()).toBe(0)
  })
})

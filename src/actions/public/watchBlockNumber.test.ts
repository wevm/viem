import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { Instance, Pool } from 'prool'
import { createTestClient } from 'viem'
import { describe, expect, onTestFinished, test, vi } from 'vitest'
import { WebSocketServer } from 'ws'
import { anvilMainnet } from '~test/anvil.js'
import { createRpcProxy } from '~test/utils.js'
import { foundry, localhost } from '../../chains/index.js'
import { type Client, createClient } from '../../clients/createClient.js'
import { createPublicClient } from '../../clients/createPublicClient.js'
import { fallback } from '../../clients/transports/fallback.js'
import { http } from '../../clients/transports/http.js'
import { webSocket } from '../../clients/transports/webSocket.js'
import { wait } from '../../utils/wait.js'
import { mine } from '../test/mine.js'
import * as getBlockNumber from './getBlockNumber.js'
import {
  type OnBlockNumberFn,
  type OnBlockNumberParameter,
  watchBlockNumber,
} from './watchBlockNumber.js'

const client = anvilMainnet.getClient()
const httpClient = createClient({
  ...anvilMainnet.clientConfig,
  transport: http(),
})
const webSocketClient = createClient({
  ...anvilMainnet.clientConfig,
  transport: webSocket(),
})

describe('poll', () => {
  test('watches for new block numbers', async () => {
    const blockNumber = await getBlockNumber.getBlockNumber(client, {
      cacheTime: 0,
    })
    const blockNumbers: OnBlockNumberParameter[] = []
    const unwatch = watchBlockNumber(client, {
      onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
      poll: true,
      pollingInterval: 100,
    })
    onTestFinished(unwatch)

    await expect.poll(() => blockNumbers).toEqual([blockNumber])
    for (let i = 1; i <= 4; i++) {
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(i + 1)
    }
    unwatch()
    expect(blockNumbers).toEqual([
      blockNumber,
      blockNumber + 1n,
      blockNumber + 2n,
      blockNumber + 3n,
      blockNumber + 4n,
    ])
  })

  describe('emitMissed', () => {
    test('emits on missed blocks', async () => {
      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatch = watchBlockNumber(client, {
        emitMissed: true,
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch)
      await expect.poll(() => blockNumbers.length).toBe(1)
      blockNumbers.length = 0
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(1)
      await mine(client, { blocks: 5 })
      await expect.poll(() => blockNumbers.length).toBe(6)
      unwatch()
      expect(blockNumbers.length).toBe(6)
    })

    test('defaults to true when polling less than twice per block', async () => {
      const fastClient = createClient({
        ...anvilMainnet.clientConfig,
        chain: { ...anvilMainnet.chain, blockTime: 4_000 },
      })
      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatch = watchBlockNumber(fastClient, {
        emitOnBegin: true,
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 4_000,
      })
      onTestFinished(unwatch)
      await expect.poll(() => blockNumbers.length).toBe(1)
      const start = blockNumbers[0]!

      // Mine between two polls, so the next poll sees all the new blocks.
      await mine(client, { blocks: 5 })
      await expect.poll(() => blockNumbers.length, { timeout: 10_000 }).toBe(6)

      expect(
        blockNumbers.map((blockNumber) => Number(blockNumber - start)),
      ).toEqual([0, 1, 2, 3, 4, 5])
    })

    test('defaults to false when polling at least twice per block', async () => {
      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatch = watchBlockNumber(client, {
        emitOnBegin: true,
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 4_000,
      })
      onTestFinished(unwatch)
      await expect.poll(() => blockNumbers.length).toBe(1)
      const start = blockNumbers[0]!

      // Mine between two polls, so the next poll sees all the new blocks.
      await mine(client, { blocks: 5 })
      await expect
        .poll(() => blockNumbers.at(-1), { timeout: 10_000 })
        .toBe(start + 5n)

      expect(blockNumbers.length).toBeLessThan(6)
    })

    test('caps default catch-up without limiting explicit emitMissed', async () => {
      // Mining 102 blocks on the shared fork can exceed a minute, so mine
      // them on a fresh local node.
      const pool = Pool.define({ instance: Instance.anvil({ noMining: true }) })
      onTestFinished(() => pool.destroyAll())
      const node = await pool.start(1)
      let mining = Promise.resolve()
      const url = await createRpcProxy(node.url, async () => {
        await mining
        return undefined
      })
      const miningClient = createTestClient({
        chain: foundry,
        mode: 'anvil',
        transport: http(node.url, { retryCount: 0 }),
      })
      const fastClient = createClient({
        chain: { ...foundry, blockTime: 4_000 },
        transport: http(url),
      })
      const defaultBlockNumbers: OnBlockNumberParameter[] = []
      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatchDefault = watchBlockNumber(fastClient, {
        emitOnBegin: true,
        onBlockNumber: (blockNumber) => defaultBlockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 4_000,
      })
      onTestFinished(unwatchDefault)
      const unwatch = watchBlockNumber(fastClient, {
        emitMissed: true,
        emitOnBegin: true,
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 4_000,
      })
      onTestFinished(unwatch)
      await expect
        .poll(() => [defaultBlockNumbers.length, blockNumbers.length])
        .toEqual([1, 1])
      const start = blockNumbers[0]!

      // Hold RPC reads until the entire batch is mined, even if it spans a poll.
      // Mining is not retried: a timed-out request may already have mined blocks.
      mining = mine(miningClient, { blocks: 102 })
      await mining
      await expect
        .poll(() => blockNumbers.length, { timeout: 10_000 })
        .toBe(103)
      await expect
        .poll(() => defaultBlockNumbers.at(-1), { timeout: 10_000 })
        .toBe(start + 102n)

      expect(
        defaultBlockNumbers.map((blockNumber) => Number(blockNumber - start)),
      ).toEqual([0, 102])
      expect(
        blockNumbers.map((blockNumber) => Number(blockNumber - start)),
      ).toEqual(Array.from({ length: 103 }, (_, i) => i))
    })
  })

  describe('emitOnBegin', () => {
    test('watches for new block numbers', async () => {
      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatch = watchBlockNumber(client, {
        emitOnBegin: true,
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch)
      await expect.poll(() => blockNumbers.length).toBe(1)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(2)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(3)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(4)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(5)
      unwatch()
      expect(blockNumbers.length).toBe(5)
    })
  })

  describe('pollingInterval on client', () => {
    test('watches for new block numbers', async () => {
      const client_2 = createPublicClient({
        chain: localhost,
        transport: http(anvilMainnet.rpcUrl.http),
        pollingInterval: 100,
      })

      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatch = watchBlockNumber(client_2, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
      })
      onTestFinished(unwatch)
      await expect.poll(() => blockNumbers.length).toBe(1)
      blockNumbers.length = 0
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(1)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(2)
      unwatch()
      expect(blockNumbers.length).toBe(2)
    })
  })

  describe('transports', () => {
    test('http transport', async () => {
      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatch = watchBlockNumber(httpClient, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        pollingInterval: 100,
      })
      onTestFinished(unwatch)
      await expect.poll(() => blockNumbers.length).toBe(1)
      blockNumbers.length = 0
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(1)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(2)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(3)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(4)
      unwatch()
      expect(blockNumbers.length).toBe(4)
    })

    test('fallback transport', async () => {
      const client_2 = createClient({
        chain: anvilMainnet.chain,
        transport: fallback([http(), webSocket()]),
        pollingInterval: 200,
      })

      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatch = watchBlockNumber(client_2, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch)
      await expect.poll(() => blockNumbers.length).toBe(1)
      blockNumbers.length = 0
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(1)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(2)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(3)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(4)
      unwatch()
      expect(blockNumbers.length).toBe(4)
    })
  })

  describe('behavior', () => {
    test('does not emit when no new incoming blocks', async () => {
      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatch = watchBlockNumber(client, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch)
      await expect.poll(() => blockNumbers.length).toBe(1)
      blockNumbers.length = 0
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(1)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(2)
      await wait(300)
      unwatch()
      expect(blockNumbers.length).toBe(2)
    })

    test('watch > unwatch > watch', async () => {
      let blockNumbers: OnBlockNumberParameter[] = []
      let unwatch = watchBlockNumber(client, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch)
      await expect.poll(() => blockNumbers.length).toBe(1)
      blockNumbers.length = 0
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(1)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(2)
      unwatch()
      expect(blockNumbers.length).toBe(2)

      blockNumbers = []
      unwatch = watchBlockNumber(client, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch)
      await expect.poll(() => blockNumbers.length).toBe(1)
      blockNumbers.length = 0
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(1)
      unwatch()
      expect(blockNumbers.length).toBe(1)
    })

    test('multiple watchers', async () => {
      let blockNumbers: OnBlockNumberParameter[] = []

      let unwatch1 = watchBlockNumber(client, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch1)
      let unwatch2 = watchBlockNumber(client, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch2)
      let unwatch3 = watchBlockNumber(client, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch3)
      await expect.poll(() => blockNumbers.length).toBe(3)
      blockNumbers.length = 0
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(3)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(6)
      unwatch1()
      unwatch2()
      unwatch3()
      expect(blockNumbers.length).toBe(6)

      blockNumbers = []

      unwatch1 = watchBlockNumber(client, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch1)
      unwatch2 = watchBlockNumber(client, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch2)
      unwatch3 = watchBlockNumber(client, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
        pollingInterval: 100,
      })
      onTestFinished(unwatch3)
      await expect.poll(() => blockNumbers.length).toBe(3)
      blockNumbers.length = 0
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(3)
      await mine(client, { blocks: 1 })
      await expect.poll(() => blockNumbers.length).toBe(6)
      unwatch1()
      unwatch2()
      unwatch3()
      expect(blockNumbers.length).toBe(6)
    })

    test('immediately unwatch', async () => {
      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatch = watchBlockNumber(client, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
        poll: true,
      })
      unwatch()
      await mine(client, { blocks: 1 })
      await wait(200)
      expect(blockNumbers.length).toBe(0)
    })

    test('out of order blocks', async () => {
      vi.spyOn(getBlockNumber, 'getBlockNumber')
        .mockResolvedValueOnce(420n)
        .mockResolvedValueOnce(421n)
        .mockResolvedValueOnce(419n)
        .mockResolvedValueOnce(424n)
        .mockResolvedValueOnce(424n)
        .mockResolvedValueOnce(426n)
        .mockResolvedValueOnce(423n)
        .mockResolvedValueOnce(424n)
        .mockResolvedValueOnce(429n)
        .mockResolvedValueOnce(430n)

      const blockNumbers: [
        OnBlockNumberParameter,
        OnBlockNumberParameter | undefined,
      ][] = []
      const unwatch = watchBlockNumber(client, {
        poll: true,
        pollingInterval: 100,
        onBlockNumber: (blockNumber, prevBlockNumber) =>
          blockNumbers.push([blockNumber, prevBlockNumber]),
      })
      await wait(1000)
      unwatch()
      expect(blockNumbers).toMatchInlineSnapshot(`
        [
          [
            420n,
            undefined,
          ],
          [
            421n,
            420n,
          ],
          [
            424n,
            421n,
          ],
          [
            426n,
            424n,
          ],
          [
            429n,
            426n,
          ],
        ]
      `)
    })

    test('out of order blocks (emitMissed)', async () => {
      vi.spyOn(getBlockNumber, 'getBlockNumber')
        .mockResolvedValueOnce(420n)
        .mockResolvedValueOnce(421n)
        .mockResolvedValueOnce(419n)
        .mockResolvedValueOnce(424n)
        .mockResolvedValueOnce(424n)
        .mockResolvedValueOnce(426n)
        .mockResolvedValueOnce(423n)
        .mockResolvedValueOnce(424n)
        .mockResolvedValueOnce(429n)
        .mockResolvedValueOnce(430n)

      const blockNumbers: [
        OnBlockNumberParameter,
        OnBlockNumberParameter | undefined,
      ][] = []
      const unwatch = watchBlockNumber(client, {
        emitMissed: true,
        poll: true,
        pollingInterval: 100,
        onBlockNumber: (blockNumber, prevBlockNumber) =>
          blockNumbers.push([blockNumber, prevBlockNumber]),
      })
      await wait(1000)
      unwatch()
      expect(blockNumbers).toMatchInlineSnapshot(`
        [
          [
            420n,
            undefined,
          ],
          [
            421n,
            420n,
          ],
          [
            422n,
            421n,
          ],
          [
            423n,
            422n,
          ],
          [
            424n,
            423n,
          ],
          [
            425n,
            424n,
          ],
          [
            426n,
            425n,
          ],
          [
            427n,
            426n,
          ],
          [
            428n,
            427n,
          ],
          [
            429n,
            428n,
          ],
        ]
      `)
    })
  })

  describe('errors', () => {
    test('handles error thrown', async () => {
      vi.spyOn(getBlockNumber, 'getBlockNumber').mockRejectedValue(
        new Error('foo'),
      )

      let unwatch: () => void = () => null
      const error = await new Promise((resolve) => {
        unwatch = watchBlockNumber(client, {
          onBlockNumber: () => null,
          onError: resolve,
          poll: true,
        })
      })
      expect(error).toMatchInlineSnapshot('[Error: foo]')
      unwatch()
    })
  })
})

describe('subscribe', () => {
  test('watches for new block numbers', async () => {
    const blockNumbers: OnBlockNumberParameter[] = []
    const unwatch = watchBlockNumber(webSocketClient, {
      onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
    })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()
    expect(blockNumbers.length).toBe(5)
  })

  test('args: emitOnBegin', async () => {
    const blockNumber = await getBlockNumber.getBlockNumber(client, {
      cacheTime: 0,
    })
    const emitted: Parameters<OnBlockNumberFn>[] = []
    const unwatch = watchBlockNumber(webSocketClient, {
      emitOnBegin: true,
      onBlockNumber: (...args) => emitted.push(args),
    })
    onTestFinished(unwatch)

    // The first read on a fresh socket can take over a second.
    await expect.poll(() => emitted.length, { timeout: 10_000 }).toBe(1)
    await mine(client, { blocks: 1 })
    await expect.poll(() => emitted.length).toBe(2)

    expect(
      emitted.map((args) => args.map((x) => x && Number(x - blockNumber))),
    ).toMatchInlineSnapshot(`
      [
        [
          0,
          undefined,
        ],
        [
          1,
          0,
        ],
      ]
    `)
  })

  test('args: emitOnBegin (heads behind the initial block)', async () => {
    const server = new WebSocketServer({ host: '127.0.0.1', port: 0 })
    onTestFinished(() => {
      for (const peer of server.clients) peer.terminate()
      server.close()
    })
    await once(server, 'listening')
    server.on('connection', (peer) =>
      peer.on('message', (message) => {
        const { id, method } = JSON.parse(message.toString())
        const result = method === 'eth_blockNumber' ? '0x2' : '0x1'
        peer.send(JSON.stringify({ id, jsonrpc: '2.0', result }))
      }),
    )

    const { port } = server.address() as AddressInfo
    const emitted: Parameters<OnBlockNumberFn>[] = []
    const unwatch = watchBlockNumber(
      createClient({ transport: webSocket(`ws://127.0.0.1:${port}`) }),
      {
        emitOnBegin: true,
        onBlockNumber: (...args) => emitted.push(args),
      },
    )
    onTestFinished(unwatch)

    await expect.poll(() => emitted.length).toBe(1)
    // The last head re-orgs block 3.
    for (const number of ['0x1', '0x2', '0x3', '0x3'])
      for (const peer of server.clients)
        peer.send(
          JSON.stringify({
            jsonrpc: '2.0',
            method: 'eth_subscription',
            params: { result: { number }, subscription: '0x1' },
          }),
        )
    await expect.poll(() => emitted.at(-1)).toEqual([3n, 3n])

    expect(emitted).toMatchInlineSnapshot(`
      [
        [
          2n,
          undefined,
        ],
        [
          3n,
          2n,
        ],
        [
          3n,
          3n,
        ],
      ]
    `)
  })

  test('fallback transport', async () => {
    const client_2 = createClient({
      chain: anvilMainnet.chain,
      transport: fallback([webSocket(), http()]),
      pollingInterval: 200,
    })

    const blockNumbers: OnBlockNumberParameter[] = []
    const unwatch = watchBlockNumber(client_2, {
      onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
    })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()
    expect(blockNumbers.length).toBe(5)
  })

  test('fallback transport (poll: false)', async () => {
    const client_2 = createClient({
      chain: anvilMainnet.chain,
      transport: fallback([http(), webSocket()]),
      pollingInterval: 200,
    })

    const blockNumbers: OnBlockNumberParameter[] = []
    const unwatch = watchBlockNumber(client_2, {
      poll: false,
      onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
    })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()
    expect(blockNumbers.length).toBe(5)
  })

  describe('behavior', () => {
    test('watch > unwatch > watch', async () => {
      let blockNumbers: OnBlockNumberParameter[] = []
      let unwatch = watchBlockNumber(webSocketClient, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
      })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      unwatch()
      expect(blockNumbers.length).toBe(3)

      blockNumbers = []
      unwatch = watchBlockNumber(webSocketClient, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
      })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      unwatch()
      expect(blockNumbers.length).toBe(3)
    })

    test('multiple watchers', async () => {
      let blockNumbers: OnBlockNumberParameter[] = []

      let unwatch1 = watchBlockNumber(webSocketClient, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
      })
      let unwatch2 = watchBlockNumber(webSocketClient, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
      })
      let unwatch3 = watchBlockNumber(webSocketClient, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
      })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      unwatch1()
      unwatch2()
      unwatch3()
      expect(blockNumbers.length).toBe(9)

      blockNumbers = []

      unwatch1 = watchBlockNumber(webSocketClient, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
      })
      unwatch2 = watchBlockNumber(webSocketClient, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
      })
      unwatch3 = watchBlockNumber(webSocketClient, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
      })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      await mine(client, { blocks: 1 })
      await wait(200)
      unwatch1()
      unwatch2()
      unwatch3()
      expect(blockNumbers.length).toBe(9)
    })

    test('immediately unwatch', async () => {
      const blockNumbers: OnBlockNumberParameter[] = []
      const unwatch = watchBlockNumber(webSocketClient, {
        onBlockNumber: (blockNumber) => blockNumbers.push(blockNumber),
      })
      unwatch()
      await wait(1000)
      expect(blockNumbers.length).toBe(0)
    })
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
        unwatch = watchBlockNumber(client, {
          onBlockNumber: () => null,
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
        unwatch = watchBlockNumber(client as Client, {
          onBlockNumber: () => null,
          onError: resolve,
        })
      })
      expect(error).toMatchInlineSnapshot('[Error: error]')
      unwatch()
    })
  })
})

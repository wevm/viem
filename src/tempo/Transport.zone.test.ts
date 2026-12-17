import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { Secp256k1 } from 'ox'
import { createClient, createWalletClient, defineChain } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { getBlockNumber, getChainId } from 'viem/actions'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { WebSocketServer } from 'ws'
import { createHttpServer } from '~test/utils.js'
import { decorator } from './Decorator.js'
import * as Store from './Store.js'
import { http, webSocket } from './Transport.js'
import * as Zone from './Zone.js'

const zone = Zone.internalTestnet

describe('http transport', () => {
  test('injects X-Authorization-Token header from store', async () => {
    const store = Store.memory()
    await store.setItem(`auth:token:${zone.id}`, 'deadbeef1234')

    const headers: Record<string, string>[] = []
    const server = await createHttpServer(async (req, res) => {
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) body += chunk

      headers.push({
        'x-authorization-token': req.headers['x-authorization-token'] as string,
      })

      const request = JSON.parse(body)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ id: request.id, jsonrpc: '2.0', result: '0x1' }))
    })

    try {
      const chain = defineChain({
        ...zone,
        rpcUrls: { default: { http: [server.url] } },
      })

      const client = createClient({
        chain,
        transport: http(undefined, { store }),
      })

      await getBlockNumber(client)

      expect(headers).toHaveLength(1)
      expect(headers[0]!['x-authorization-token']).toBe('deadbeef1234')
    } finally {
      await server.close()
    }
  })

  test('proceeds without header when no token in store', async () => {
    const store = Store.memory()

    const headers: Record<string, string | undefined>[] = []
    const server = await createHttpServer(async (req, res) => {
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) body += chunk

      headers.push({
        'x-authorization-token': req.headers['x-authorization-token'] as
          | string
          | undefined,
      })

      const request = JSON.parse(body)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ id: request.id, jsonrpc: '2.0', result: '0x1' }))
    })

    try {
      const chain = defineChain({
        ...zone,
        rpcUrls: { default: { http: [server.url] } },
      })

      const client = createClient({
        chain,
        transport: http(undefined, { store }),
      })

      await getBlockNumber(client)

      expect(headers).toHaveLength(1)
      expect(headers[0]!['x-authorization-token']).toBeUndefined()
    } finally {
      await server.close()
    }
  })

  test('proceeds without header when no chain is configured', async () => {
    const store = Store.memory()

    const headers: (string | undefined)[] = []
    const server = await createHttpServer(async (req, res) => {
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) body += chunk

      headers.push(req.headers['x-authorization-token'] as string | undefined)

      const request = JSON.parse(body)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ id: request.id, jsonrpc: '2.0', result: '0x1' }))
    })

    try {
      const client = createClient({
        transport: http(server.url, { store }),
      })

      await getBlockNumber(client)

      expect(headers).toEqual([undefined])
    } finally {
      await server.close()
    }
  })

  test('signed token is injected into subsequent requests', async () => {
    const store = Store.memory()
    const account = privateKeyToAccount(Secp256k1.randomPrivateKey())

    const receivedHeaders: (string | undefined)[] = []
    const server = await createHttpServer(async (req, res) => {
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) body += chunk

      receivedHeaders.push(
        req.headers['x-authorization-token'] as string | undefined,
      )

      const request = JSON.parse(body)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ id: request.id, jsonrpc: '2.0', result: '0x1' }))
    })

    try {
      const chain = defineChain({
        ...zone,
        rpcUrls: { default: { http: [server.url] } },
      })

      const client = createWalletClient({
        account,
        chain,
        transport: http(undefined, { store }),
      }).extend(decorator())

      await client.zone.signAuthorizationToken({ store })
      await getBlockNumber(client)

      expect(receivedHeaders).toHaveLength(1)
      expect(receivedHeaders[0]).toBeDefined()
      expect(typeof receivedHeaders[0]).toBe('string')
      expect(receivedHeaders[0]!.length).toBeGreaterThan(0)
    } finally {
      await server.close()
    }
  })
})

describe('webSocket transport', () => {
  // Records each connection's path and query, and answers every request.
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 })
  const listening = once(server, 'listening')
  const connections: string[] = []
  server.on('connection', (peer, request) => {
    connections.push(request.url!)
    peer.on('message', (message) => {
      const { id, method } = JSON.parse(message.toString())
      if (method === 'eth_chainId')
        return peer.send(
          JSON.stringify({
            id,
            jsonrpc: '2.0',
            error: { code: -32001, message: 'unauthorized' },
          }),
        )
      const result = method === 'eth_subscribe' ? '0xsubscription' : '0x1'
      peer.send(JSON.stringify({ id, jsonrpc: '2.0', result }))
      if (method === 'eth_subscribe')
        peer.send(
          JSON.stringify({
            jsonrpc: '2.0',
            method: 'eth_subscription',
            params: {
              subscription: '0xsubscription',
              result: { number: '0x1' },
            },
          }),
        )
    })
  })

  beforeAll(() => listening)

  afterAll(async () => {
    for (const peer of server.clients) peer.terminate()
    await new Promise((resolve) => server.close(resolve))
  })

  function chain(path: string) {
    const { port } = server.address() as AddressInfo
    return defineChain({
      ...zone,
      rpcUrls: {
        default: {
          http: ['http://127.0.0.1'],
          webSocket: [`ws://127.0.0.1:${port}${path}`],
        },
      },
    })
  }

  function since(index: number) {
    return connections.slice(index)
  }

  test('appends the token from the store', async () => {
    const store = Store.memory()
    await store.setItem(`auth:token:${zone.id}`, '0xdeadbeef')
    const start = connections.length

    const client = createClient({
      chain: chain('/with-token'),
      transport: webSocket(undefined, { store }),
    })
    await getBlockNumber(client)

    expect(since(start)).toMatchInlineSnapshot(`
      [
        "/with-token?token=0xdeadbeef",
      ]
    `)
  })

  test('authenticates requests through client.transport.request', async () => {
    const store = Store.memory()
    await store.setItem(`auth:token:${zone.id}`, '0xdeadbeef')
    const start = connections.length

    const client = createClient({
      chain: chain('/transport-request'),
      transport: webSocket(undefined, { store }),
    })
    await client.transport.request({ method: 'eth_blockNumber' })

    expect(since(start)).toMatchInlineSnapshot(`
      [
        "/transport-request?token=0xdeadbeef",
      ]
    `)
  })

  test('connects without a token', async () => {
    const start = connections.length

    const client = createClient({
      chain: chain('/without-token'),
      transport: webSocket(undefined, { store: Store.memory() }),
    })
    await getBlockNumber(client)

    expect(since(start)).toMatchInlineSnapshot(`
      [
        "/without-token",
      ]
    `)
  })

  test('opens a new socket when the token changes', async () => {
    const store = Store.memory()
    const start = connections.length

    const client = createClient({
      cacheTime: 0,
      chain: chain('/rotate'),
      transport: webSocket(undefined, { store }),
    })
    await store.setItem(`auth:token:${zone.id}`, '0x01')
    await getBlockNumber(client, { cacheTime: 0 })
    await getBlockNumber(client, { cacheTime: 0 })
    await store.setItem(`auth:token:${zone.id}`, '0x02')
    await getBlockNumber(client, { cacheTime: 0 })

    expect(since(start)).toMatchInlineSnapshot(`
      [
        "/rotate?token=0x01",
        "/rotate?token=0x02",
      ]
    `)
  })

  test('subscribes with the token', async () => {
    const store = Store.memory()
    await store.setItem(`auth:token:${zone.id}`, '0xdeadbeef')
    const start = connections.length

    const transport = webSocket(undefined, { store })({
      chain: chain('/subscribe'),
      retryCount: 0,
    })
    const data = await new Promise((resolve) =>
      transport.value!.subscribe({
        params: ['newHeads'],
        onData: resolve,
      }),
    )

    expect(data).toMatchInlineSnapshot(`
      {
        "result": {
          "number": "0x1",
        },
        "subscription": "0xsubscription",
      }
    `)
    expect(since(start)).toMatchInlineSnapshot(`
      [
        "/subscribe?token=0xdeadbeef",
      ]
    `)
  })

  test('redacts the token in errors', async () => {
    const store = Store.memory()
    await store.setItem(`auth:token:${zone.id}`, '0xdeadbeef')

    const client = createClient({
      chain: chain('/error'),
      transport: webSocket(undefined, { retryCount: 0, store }),
    })
    const error = await getChainId(client).catch((error) => error)

    expect(error.message).not.toContain('deadbeef')
    expect(
      error.message.replace(/127\.0\.0\.1:\d+/, 'localhost'),
    ).toMatchInlineSnapshot(`
      "Requested resource not found.

      URL: ws://localhost/error?token=redacted
      Request body: {"method":"eth_chainId"}

      Details: unauthorized
      Version: viem@x.y.z"
    `)
  })
})

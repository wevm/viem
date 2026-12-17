import { describe, expect, test } from 'vitest'

import * as allChains from '../../src/chains/index.js'
import { withTimeout } from '../../src/utils/promise/withTimeout.js'
import { getHttpRpcClient } from '../../src/utils/rpc/http.js'
import { getWebSocketRpcClient } from '../../src/utils/rpc/webSocket.js'

const defaultTimeout = 10_000

const chains = Object.values(allChains) as readonly allChains.Chain[]

test('Tempo factory addresses', () => {
  expect({
    tempo: allChains.tempo.contracts,
    tempoModerato: allChains.tempoModerato.contracts,
  }).toMatchInlineSnapshot(`
    {
      "tempo": {
        "earnFactory": {
          "address": "0x1aBC0AF878fa97baad738A2549b354Ec175fb3Cb",
        },
        "erc4626EngineFactory": {
          "address": "0x176859D2983ff25F095BF767F4F49dDd02a1Be62",
        },
        "multicall3": {
          "address": "0xcA11bde05977b3631167028862bE2a173976CA11",
          "blockCreated": 0,
        },
      },
      "tempoModerato": {
        "earnFactory": {
          "address": "0x8A6ac99A223CCF08bfe45dc98e228038e3B1Be77",
        },
        "erc4626EngineFactory": {
          "address": "0xFcc94b4bBCA392F94b12dabCe653599ADC3CcF18",
        },
        "multicall3": {
          "address": "0xcA11bde05977b3631167028862bE2a173976CA11",
          "blockCreated": 0,
        },
      },
    }
  `)
})

describe.each(chains)('$name', ({ name, ...chain }) => {
  const rpcUrls = chain.rpcUrls
  const blockExplorer = chain.blockExplorers?.default

  test.concurrent(
    'http',
    async () => {
      for (const url of rpcUrls.default.http) {
        if (isLocalNetwork(url)) continue

        const client = getHttpRpcClient(url, {
          fetchOptions: { headers: { 'Content-Type': 'application/json' } },
          timeout: defaultTimeout,
        })
        const chainId = await client
          .request({
            body: { method: 'eth_chainId' },
          })
          .then((r) => Number(r.result))

        expect(chainId).toBe(chain.id)
      }
    },
    defaultTimeout,
  )

  test.concurrent(
    'webSocket',
    async () => {
      for (const url of rpcUrls.default.webSocket ?? []) {
        if (isLocalNetwork(url)) continue

        const client = await withTimeout(() => getWebSocketRpcClient(url), {
          timeout: defaultTimeout,
        })
        const chainId = await client
          .requestAsync({
            body: { method: 'eth_chainId' },
          })
          .then((r) => Number(r.result))
        client.close()

        expect(chainId).toBe(chain.id)
      }
    },
    defaultTimeout,
  )

  test.concurrent(
    'blockExplorer.url',
    async () => {
      if (!blockExplorer) return
      await fetch(blockExplorer.url, { method: 'HEAD' })
    },
    defaultTimeout,
  )

  test.concurrent(
    'blockExplorer.apiUrl',
    async () => {
      if (!blockExplorer?.apiUrl) return

      const apiUrl = new URL(blockExplorer.apiUrl)
      apiUrl.searchParams.set('module', 'block')
      apiUrl.searchParams.set('action', 'getblocknobytime')
      apiUrl.searchParams.set('closest', 'before')
      apiUrl.searchParams.set('timestamp', `${Math.floor(Date.now() / 1000)}`)

      const response = await fetch(apiUrl, {
        headers: { 'Content-Type': 'application/json' },
      })
      const data = await response.json()
      expect(data).toMatchObject({
        status: '1',
        message: expect.stringContaining('OK'),
      })
    },
    defaultTimeout,
  )
})

function isLocalNetwork(url: string): boolean {
  const { hostname } = new URL(url)
  const localNetworkRegex =
    /^(127\.|10\.|172\.1[6-9]\.|172\.2[0-9]\.|172\.3[0-1]\.|192\.168\.)/
  return localNetworkRegex.test(hostname) || hostname === 'localhost'
}

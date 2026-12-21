import { createClient, http } from 'viem'
import { createNonceManager } from 'viem/nonce'
import { expect, test } from 'vitest'

const client = createClient({
  transport: http('http://127.0.0.1:8545'),
})

const parameters = {
  address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
  chainId: 1,
  client,
} as const

const lowercase = {
  ...parameters,
  address: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
} as const

test('address casing', async () => {
  const manager = createNonceManager({
    source: {
      get: () => 7,
      set() {},
    },
  })

  const nonces = [
    await manager.consume(parameters),
    await manager.consume(lowercase),
    await manager.consume(parameters),
    await manager.consume({ ...lowercase, chainId: 2 }),
  ]

  manager.reset(lowercase)
  nonces.push(await manager.consume(parameters))

  expect(nonces).toMatchInlineSnapshot(`
    [
      7,
      8,
      9,
      7,
      7,
    ]
  `)
})

test('address casing (parallel)', async () => {
  const manager = createNonceManager({
    source: {
      get: () => 7,
      set() {},
    },
  })

  const nonces = await Promise.all([
    manager.consume(parameters),
    manager.consume(lowercase),
    manager.consume(parameters),
  ])

  expect(nonces).toMatchInlineSnapshot(`
    [
      7,
      8,
      9,
    ]
  `)
})

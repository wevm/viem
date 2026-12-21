import { type Address, createPublicClient, http } from 'viem'
import { getImplementation } from 'viem/actions'
import { expectTypeOf, test } from 'vitest'
import { anvilMainnet } from '~test/anvil.js'

const client = anvilMainnet.getClient()

test('return type', async () => {
  expectTypeOf(
    await getImplementation(client, { address: '0x' }),
  ).toEqualTypeOf<Address | undefined>()

  const publicClient = createPublicClient({ transport: http() })
  expectTypeOf(
    await publicClient.getImplementation({ address: '0x', blockNumber: 1n }),
  ).toEqualTypeOf<Address | undefined>()
})

test('block selectors are mutually exclusive', async () => {
  // @ts-expect-error
  await getImplementation(client, {
    address: '0x',
    blockHash: '0x',
    blockNumber: 1n,
  })
  await getImplementation(client, {
    address: '0x',
    blockNumber: 1n,
    // @ts-expect-error
    blockTag: 'latest',
  })
})

import { expectTypeOf, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'
import { createPublicClient, http } from '../../index.js'
import type { BlockAccessList } from '../../types/blockAccessList.js'
import { getBlockAccessList } from './getBlockAccessList.js'

const client = anvilMainnet.getClient()

test('return type', async () => {
  expectTypeOf(
    await getBlockAccessList(client),
  ).toEqualTypeOf<BlockAccessList | null>()

  const publicClient = createPublicClient({ transport: http() })
  expectTypeOf(
    await publicClient.getBlockAccessList({ blockNumber: 1n }),
  ).toEqualTypeOf<BlockAccessList | null>()
})

test('block selectors are mutually exclusive', async () => {
  await getBlockAccessList(client, {
    blockHash: '0x',
    // @ts-expect-error
    blockNumber: 1n,
  })
  await getBlockAccessList(client, {
    blockNumber: 1n,
    // @ts-expect-error
    blockTag: 'latest',
  })
})

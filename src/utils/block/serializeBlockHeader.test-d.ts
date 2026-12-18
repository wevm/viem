import { type Hex, serializeBlockHeader } from 'viem'
import { getBlock } from 'viem/actions'
import { expectTypeOf, test } from 'vitest'
import { anvilMainnet } from '~test/anvil.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  const block = await getBlock(client)
  expectTypeOf(serializeBlockHeader(block)).toEqualTypeOf<Hex>()

  const pending = await getBlock(client, { blockTag: 'pending' })
  // @ts-expect-error a pending block has no number, nonce or logs bloom
  serializeBlockHeader(pending)
})

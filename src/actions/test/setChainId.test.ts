import { getChainId, setChainId } from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  await setChainId(client, { chainId: 1337 })
  const changed = await getChainId(client)
  await setChainId(client, { chainId: anvilMainnet.chain.id })
  const restored = await getChainId(client)

  expect({ changed, restored }).toMatchInlineSnapshot(`
    {
      "changed": 1337,
      "restored": 1,
    }
  `)
})

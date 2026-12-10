import { getChainId, setChainId } from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  try {
    await setChainId(client, { chainId: 1337 })

    expect(await getChainId(client)).toMatchInlineSnapshot(`1337`)
  } finally {
    await setChainId(client, { chainId: anvilMainnet.chain.id })
  }
})

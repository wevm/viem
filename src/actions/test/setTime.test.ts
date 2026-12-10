import { getBlock, mine, setTime } from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  const block1 = await getBlock(client)

  await setTime(client, { timestamp: block1.timestamp - 86400n })
  await mine(client, { blocks: 1 })
  const block2 = await getBlock(client)

  await setTime(client, { timestamp: block1.timestamp + 86400n })
  await mine(client, { blocks: 1 })
  const block3 = await getBlock(client)

  expect({
    movedBack: block2.timestamp < block1.timestamp,
    movedForward: block3.timestamp >= block1.timestamp + 86400n,
  }).toMatchInlineSnapshot(`
    {
      "movedBack": true,
      "movedForward": true,
    }
  `)
})

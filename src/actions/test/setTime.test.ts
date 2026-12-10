import { getBlock, mine, setTime } from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  const { timestamp } = await getBlock(client)

  await setTime(client, { timestamp: timestamp - 86400n })
  await mine(client, { blocks: 1 })
  const back = await getBlock(client)

  await setTime(client, { timestamp: timestamp + 86400n })
  await mine(client, { blocks: 1 })
  const forward = await getBlock(client)

  // The clock keeps ticking after `setTime`, so allow one second of drift.
  const drift = (block: { timestamp: bigint }, target: bigint) =>
    block.timestamp - target >= 0n && block.timestamp - target <= 1n
  expect({
    back: drift(back, timestamp - 86400n),
    forward: drift(forward, timestamp + 86400n),
  }).toMatchInlineSnapshot(`
    {
      "back": true,
      "forward": true,
    }
  `)
})

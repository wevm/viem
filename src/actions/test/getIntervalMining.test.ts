import { createTestClient } from 'viem'
import { getIntervalMining, setIntervalMining } from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilZksync } from '~test/anvil.js'

test('returns the interval in seconds or null when disabled', async () => {
  const client = createTestClient({
    ...anvilZksync.clientConfig,
    mode: 'anvil',
  })

  await setIntervalMining(client, { interval: 5 })
  const interval = await getIntervalMining(client)
  await setIntervalMining(client, { interval: 0 })

  expect(interval).toMatchInlineSnapshot('5')
  expect(await client.getIntervalMining()).toMatchInlineSnapshot('null')
})

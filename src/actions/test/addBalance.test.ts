import { parseEther } from 'viem'
import { addBalance, getBalance, setBalance } from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  const { address } = accounts[9]
  await setBalance(client, { address, value: parseEther('420') })

  await addBalance(client, { address, value: parseEther('69') })

  expect(await getBalance(client, { address })).toMatchInlineSnapshot(
    `489000000000000000000n`,
  )
})

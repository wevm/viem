import {
  getTransaction,
  sendTransaction,
  setAutoImpersonate,
} from 'viem/actions'
import { expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'
import { accounts, address } from '~test/constants.js'
import { parseEther } from '../../utils/unit/parseEther.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  await setAutoImpersonate(client, true)

  const hash = await sendTransaction(client, {
    account: address.vitalik,
    to: accounts[0].address,
    value: parseEther('1'),
  })
  const { from, to, value } = await getTransaction(client, { hash })

  await setAutoImpersonate(client, false)

  expect({ from, to, value }).toMatchInlineSnapshot(`
    {
      "from": "0xd8da6bf26964af9d7eed9e03e53415d37aa96045",
      "to": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
      "value": 1000000000000000000n,
    }
  `)
  await expect(
    sendTransaction(client, {
      account: address.vitalik,
      to: accounts[0].address,
      value: parseEther('1'),
    }),
  ).rejects.toThrowError('No Signer available')
})

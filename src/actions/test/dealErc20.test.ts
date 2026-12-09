import { erc20Abi, parseUnits } from 'viem'
import { dealErc20, readContract } from 'viem/actions'
import { expect, test } from 'vitest'

import { usdcContractConfig } from '~test/abis.js'
import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  const { address } = accounts[9]

  await dealErc20(client, {
    address,
    amount: parseUnits('420', 6),
    token: usdcContractConfig.address,
  })

  expect(
    await readContract(client, {
      abi: erc20Abi,
      address: usdcContractConfig.address,
      functionName: 'balanceOf',
      args: [address],
    }),
  ).toMatchInlineSnapshot('420000000n')

  await dealErc20(client, {
    address,
    amount: 69n,
    token: usdcContractConfig.address,
  })

  expect(
    await readContract(client, {
      abi: erc20Abi,
      address: usdcContractConfig.address,
      functionName: 'balanceOf',
      args: [address],
    }),
  ).toMatchInlineSnapshot('69n')

  await expect(() =>
    dealErc20(client, {
      address,
      amount: 69n,
      token: address,
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [InternalRpcError: An internal error was received.

    URL: http://localhost
    Request body: {"method":"anvil_dealERC20","params":["0xa0ee7a142d267c1f36714e4a8f75612f20a79720","0xa0ee7a142d267c1f36714e4a8f75612f20a79720","0x45"]}

    Details: Unable to set ERC20 balance, no slot found
    Version: viem@x.y.z]
  `)
})

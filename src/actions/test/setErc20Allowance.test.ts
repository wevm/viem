import { erc20Abi, parseUnits } from 'viem'
import { readContract, setErc20Allowance } from 'viem/actions'
import { expect, test } from 'vitest'

import { usdcContractConfig } from '~test/abis.js'
import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  const owner = accounts[9].address
  const spender = accounts[8].address

  await setErc20Allowance(client, {
    amount: parseUnits('420', 6),
    owner,
    spender,
    token: usdcContractConfig.address,
  })

  expect(
    await readContract(client, {
      abi: erc20Abi,
      address: usdcContractConfig.address,
      functionName: 'allowance',
      args: [owner, spender],
    }),
  ).toMatchInlineSnapshot('420000000n')

  await setErc20Allowance(client, {
    amount: 69n,
    owner,
    spender,
    token: usdcContractConfig.address,
  })

  expect(
    await readContract(client, {
      abi: erc20Abi,
      address: usdcContractConfig.address,
      functionName: 'allowance',
      args: [owner, spender],
    }),
  ).toMatchInlineSnapshot('69n')

  await expect(() =>
    setErc20Allowance(client, {
      amount: 69n,
      owner,
      spender,
      token: owner,
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [InternalRpcError: An internal error was received.

    URL: http://localhost
    Request body: {"method":"anvil_setERC20Allowance","params":["0xa0ee7a142d267c1f36714e4a8f75612f20a79720","0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f","0xa0ee7a142d267c1f36714e4a8f75612f20a79720","0x45"]}

    Details: Unable to set ERC20 allowance, no slot found
    Version: viem@x.y.z]
  `)
})

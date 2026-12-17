import { concat, encodeFunctionData } from 'viem'
import { expect, test } from 'vitest'
import { usdcContractConfig } from '~test/abis.js'
import { anvilOptimism } from '~test/anvil.js'

import { estimateContractTotalFee } from './estimateContractTotalFee.js'
import { estimateTotalFee } from './estimateTotalFee.js'

const optimismClient = anvilOptimism.getClient()

test('default', async () => {
  expect(
    await estimateContractTotalFee(optimismClient, {
      ...usdcContractConfig,
      address: '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
      account: '0xc8373edfad6d5c5f600b6b2507f78431c5271ff5',
      functionName: 'transfer',
      args: ['0xc8373edfad6d5c5f600b6b2507f78431c5271ff5', 1n],
    }),
  ).toBeDefined()
})

test('revert', async () => {
  await expect(() =>
    estimateContractTotalFee(optimismClient, {
      ...usdcContractConfig,
      address: '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
      account: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
      functionName: 'transfer',
      args: ['0xc8373edfad6d5c5f600b6b2507f78431c5271ff5', 1n],
    }),
  ).rejects.toMatchInlineSnapshot(`
    [ContractFunctionExecutionError: The contract function "transfer" reverted with the following reason:
    ERC20: transfer amount exceeds balance

    Contract Call:
      address:   0x0000000000000000000000000000000000000000
      function:  transfer(address recipient, uint256 amount)
      args:              (0xc8373edfad6d5c5f600b6b2507f78431c5271ff5, 1)
      sender:    0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC

    Docs: https://viem.sh/docs/chains/op-stack/estimateTotalFee
    Version: viem@x.y.z]
  `)
})

test('args: dataSuffix (client)', async () => {
  // Long and incompressible, so the suffix lifts the L1 fee above its floor.
  const dataSuffix = `0x${Array.from({ length: 200 }, (_, index) =>
    index.toString(16).padStart(2, '0'),
  ).join('')}` as const
  const account = '0xc8373edfad6d5c5f600b6b2507f78431c5271ff5'
  const address = '0x0b2c639c533813f4aa9d7837caf62653d097ff85'
  const args = [account, 1n] as const

  expect(
    await estimateContractTotalFee(anvilOptimism.getClient({ dataSuffix }), {
      ...usdcContractConfig,
      account,
      address,
      args,
      functionName: 'transfer',
    }),
  ).toBe(
    await estimateTotalFee(optimismClient, {
      account,
      data: concat([
        encodeFunctionData({
          abi: usdcContractConfig.abi,
          args,
          functionName: 'transfer',
        }),
        dataSuffix,
      ]),
      to: address,
    }),
  )
})

import { concat, encodeFunctionData } from 'viem'
import { expect, test } from 'vitest'
import { usdcContractConfig } from '~test/abis.js'

import { anvilOptimism } from '~test/anvil.js'
import { estimateContractL1Fee } from './estimateContractL1Fee.js'
import { estimateL1Fee } from './estimateL1Fee.js'

const optimismClient = anvilOptimism.getClient()

test('default', async () => {
  expect(
    await estimateContractL1Fee(optimismClient, {
      ...usdcContractConfig,
      address: '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
      account: '0xc8373edfad6d5c5f600b6b2507f78431c5271ff5',
      functionName: 'transfer',
      args: ['0xc8373edfad6d5c5f600b6b2507f78431c5271ff5', 1n],
    }),
  ).toBeDefined()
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
    await estimateContractL1Fee(anvilOptimism.getClient({ dataSuffix }), {
      ...usdcContractConfig,
      account,
      address,
      args,
      functionName: 'transfer',
    }),
  ).toBe(
    await estimateL1Fee(optimismClient, {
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

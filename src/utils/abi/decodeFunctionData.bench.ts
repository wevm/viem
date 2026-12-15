import { bench, describe } from 'vitest'

import { uniswapV3PositionsContractConfig } from '~test/abis.js'

import { erc20Abi } from '../../constants/abis.js'
import { decodeFunctionData } from './decodeFunctionData.js'
import { encodeFunctionData } from './encodeFunctionData.js'

const transfer = encodeFunctionData({
  abi: erc20Abi,
  functionName: 'transfer',
  args: ['0xd8da6bf26964af9d7eed9e03e53415d37aa96045', 123456789n],
})

const transferFrom = encodeFunctionData({
  abi: uniswapV3PositionsContractConfig.abi,
  functionName: 'transferFrom',
  args: [
    '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
    '0xa5cc3c03994db5b0d9a5eedd10cabab0813678ac',
    123456789n,
  ],
})

describe('Decode Function Data (ERC-20 transfer)', () => {
  bench('viem: `decodeFunctionData`', () => {
    decodeFunctionData({ abi: erc20Abi, data: transfer })
  })
})

describe('Decode Function Data (Uniswap V3 positions transferFrom)', () => {
  bench('viem: `decodeFunctionData`', () => {
    decodeFunctionData({
      abi: uniswapV3PositionsContractConfig.abi,
      data: transferFrom,
    })
  })
})

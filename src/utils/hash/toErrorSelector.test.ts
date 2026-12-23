import {
  type BaseError,
  ContractFunctionRevertedError,
  getAbiItem,
  slice,
  toErrorSelector,
} from 'viem'
import { readContract } from 'viem/actions'
import { expect, test } from 'vitest'
import { ErrorsExample } from '~contracts/generated.js'
import { anvilMainnet } from '~test/anvil.js'
import { deployErrorExample } from '~test/utils.js'

const client = anvilMainnet.getClient()

test('default', () => {
  expect(toErrorSelector('error Error(string)')).toMatchInlineSnapshot(
    `"0x08c379a0"`,
  )
  expect(toErrorSelector('Panic(uint256)')).toMatchInlineSnapshot(
    `"0x4e487b71"`,
  )
  expect(
    toErrorSelector(
      'error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)',
    ),
  ).toMatchInlineSnapshot(`"0xe450d38c"`)
})

test('args: AbiError', async () => {
  const { abi } = ErrorsExample
  const { contractAddress } = await deployErrorExample()

  const getRevertSelector = async (
    functionName:
      | 'complexCustomRead'
      | 'simpleCustomRead'
      | 'simpleCustomReadNoArgs',
  ) => {
    const error = await readContract(client, {
      abi,
      address: contractAddress!,
      functionName,
    }).catch((error) => error as BaseError)
    const { raw } = (error as BaseError).walk(
      (error) => error instanceof ContractFunctionRevertedError,
    ) as ContractFunctionRevertedError
    return slice(raw!, 0, 4)
  }

  expect({
    ComplexError: {
      reverted: await getRevertSelector('complexCustomRead'),
      selector: toErrorSelector(getAbiItem({ abi, name: 'ComplexError' })),
    },
    SimpleError: {
      reverted: await getRevertSelector('simpleCustomRead'),
      selector: toErrorSelector(getAbiItem({ abi, name: 'SimpleError' })),
    },
    SimpleErrorNoArgs: {
      reverted: await getRevertSelector('simpleCustomReadNoArgs'),
      selector: toErrorSelector(getAbiItem({ abi, name: 'SimpleErrorNoArgs' })),
    },
  }).toMatchInlineSnapshot(`
    {
      "ComplexError": {
        "reverted": "0xdb731cf4",
        "selector": "0xdb731cf4",
      },
      "SimpleError": {
        "reverted": "0xf9006398",
        "selector": "0xf9006398",
      },
      "SimpleErrorNoArgs": {
        "reverted": "0x67476b9a",
        "selector": "0x67476b9a",
      },
    }
  `)
})

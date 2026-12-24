import {
  BaseError,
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

test('args: AbiError', () => {
  const { abi } = ErrorsExample

  expect({
    ComplexError: toErrorSelector(getAbiItem({ abi, name: 'ComplexError' })),
    SimpleError: toErrorSelector(getAbiItem({ abi, name: 'SimpleError' })),
    SimpleErrorNoArgs: toErrorSelector(
      getAbiItem({ abi, name: 'SimpleErrorNoArgs' }),
    ),
  }).toMatchInlineSnapshot(`
    {
      "ComplexError": "0xdb731cf4",
      "SimpleError": "0xf9006398",
      "SimpleErrorNoArgs": "0x67476b9a",
    }
  `)
})

test('behavior: matches the revert data of a contract', async () => {
  const { contractAddress } = await deployErrorExample()

  const getRevertSelector = async (
    functionName:
      | 'complexCustomRead'
      | 'simpleCustomRead'
      | 'simpleCustomReadNoArgs',
  ) => {
    const error = await readContract(client, {
      abi: ErrorsExample.abi,
      address: contractAddress!,
      functionName,
    }).catch((error: BaseError) => error)
    if (!(error instanceof BaseError)) return undefined
    const cause = error.walk(
      (error) => error instanceof ContractFunctionRevertedError,
    ) as ContractFunctionRevertedError | null
    return cause?.raw && slice(cause.raw, 0, 4)
  }

  expect({
    ComplexError: await getRevertSelector('complexCustomRead'),
    SimpleError: await getRevertSelector('simpleCustomRead'),
    SimpleErrorNoArgs: await getRevertSelector('simpleCustomReadNoArgs'),
  }).toMatchInlineSnapshot(`
    {
      "ComplexError": "0xdb731cf4",
      "SimpleError": "0xf9006398",
      "SimpleErrorNoArgs": "0x67476b9a",
    }
  `)
})

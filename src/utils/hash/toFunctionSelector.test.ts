import { expect, test } from 'vitest'

import { toFunctionSelector } from './toFunctionSelector.js'

test('creates function signature', () => {
  expect(toFunctionSelector('_compound(uint256,uint256,uint256)')).toEqual(
    '0xf4fbb312',
  )
  expect(
    toFunctionSelector('function _compound(uint256 a, uint256 b, uint256 c)'),
  ).toEqual('0xf4fbb312')
  expect(toFunctionSelector('function ownerOf(uint256 tokenId)')).toEqual(
    '0x6352211e',
  )
  expect(toFunctionSelector('ownerOf(uint256)')).toEqual('0x6352211e')
  expect(toFunctionSelector('processInvestment(address,uint256,bool)')).toEqual(
    '0xcf4b8f61',
  )
  expect(toFunctionSelector('processAccount(uint256 , address )')).toEqual(
    '0x73933128',
  )
  expect(toFunctionSelector('claimed()')).toEqual('0xe834a834')
  expect(toFunctionSelector('function claimed()')).toEqual('0xe834a834')
  expect(toFunctionSelector('function ownerOf( uint256 tokenId )')).toEqual(
    '0x6352211e',
  )
})

test('creates error selector', () => {
  expect(toFunctionSelector('error Unauthorized(address)')).toEqual(
    '0x8e4a23d6',
  )
  expect(toFunctionSelector('error Error(string)')).toEqual('0x08c379a0')
  expect(toFunctionSelector('error Panic(uint256 code)')).toEqual('0x4e487b71')
})

test('expands `uint` and `int` aliases', () => {
  expect(
    toFunctionSelector('function transfer(address to, uint amount)'),
  ).toMatchInlineSnapshot(`"0xa9059cbb"`)
  expect(
    toFunctionSelector({
      type: 'function',
      name: 'transfer',
      inputs: [
        { name: 'to', type: 'address' },
        { name: 'amount', type: 'uint' },
      ],
      outputs: [],
      stateMutability: 'nonpayable',
    }),
  ).toMatchInlineSnapshot(`"0xa9059cbb"`)
})

test('drops the `tuple` keyword', () => {
  expect(
    toFunctionSelector('function f(tuple(uint256 a))'),
  ).toMatchInlineSnapshot(`"0x3fc03eeb"`)
  expect(toFunctionSelector('function f(tuple(uint256 a))')).toBe(
    toFunctionSelector('function f((uint256 a))'),
  )
})

test('ignores whitespace before the parameter list', () => {
  expect(
    toFunctionSelector('function transfer (address to, uint256 amount)'),
  ).toMatchInlineSnapshot(`"0xa9059cbb"`)
})

test('creates function signature from `AbiFunction`', () => {
  expect(
    toFunctionSelector({
      name: '_compound',
      type: 'function',
      inputs: [
        { name: 'a', type: 'uint256' },
        { name: 'b', type: 'uint256' },
        { name: 'c', type: 'uint256' },
      ],
      outputs: [],
      stateMutability: 'nonpayable',
    }),
  ).toEqual('0xf4fbb312')

  expect(
    toFunctionSelector({
      name: '_compound',
      type: 'function',
      inputs: [
        { name: '', type: 'uint256' },
        { name: '', type: 'uint256' },
        { name: '', type: 'uint256' },
      ],
      outputs: [],
      stateMutability: 'nonpayable',
    }),
  ).toEqual('0xf4fbb312')

  expect(
    toFunctionSelector({
      name: 'ownerOf',
      type: 'function',
      inputs: [{ name: 'tokenId', type: 'uint256' }],
      outputs: [],
      stateMutability: 'view',
    }),
  ).toEqual('0x6352211e')

  expect(
    toFunctionSelector({
      name: 'ownerOf',
      type: 'function',
      inputs: [{ name: '', type: 'uint256' }],
      outputs: [],
      stateMutability: 'view',
    }),
  ).toEqual('0x6352211e')

  expect(
    toFunctionSelector({
      name: 'processInvestment',
      type: 'function',
      inputs: [
        { name: '', type: 'address' },
        { name: '', type: 'uint256' },
        { name: '', type: 'bool' },
      ],
      outputs: [],
      stateMutability: 'nonpayable',
    }),
  ).toEqual('0xcf4b8f61')

  expect(
    toFunctionSelector({
      name: 'processAccount',
      type: 'function',
      inputs: [
        { name: '', type: 'uint256' },
        { name: '', type: 'address' },
      ],
      outputs: [],
      stateMutability: 'nonpayable',
    }),
  ).toEqual('0x73933128')

  expect(
    toFunctionSelector({
      name: 'claimed',
      type: 'function',
      inputs: [],
      outputs: [],
      stateMutability: 'view',
    }),
  ).toEqual('0xe834a834')

  expect(
    toFunctionSelector({
      inputs: [
        {
          components: [
            {
              name: 'position',
              type: 'uint64',
            },
            {
              name: 'owner',
              type: 'address',
            },
            {
              name: 'color',
              type: 'uint8',
            },
            {
              name: 'life',
              type: 'uint8',
            },
          ],
          name: 'cells',
          type: 'tuple[]',
        },
      ],
      name: 'forceSimpleCells',
      outputs: [],
      stateMutability: 'nonpayable',
      type: 'function',
    }),
  ).toEqual('0xd703f50a')
})

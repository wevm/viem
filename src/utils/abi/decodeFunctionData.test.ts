import type { Abi } from 'abitype'
import { expect, expectTypeOf, test } from 'vitest'

import { decodeFunctionData } from './decodeFunctionData.js'

test('foo()', () => {
  expect(
    decodeFunctionData({
      abi: [
        {
          inputs: [],
          name: 'foo',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function',
        },
      ] as const,
      data: '0xc2985578',
    }),
  ).toEqual({ args: undefined, functionName: 'foo' })
  expect(
    decodeFunctionData({
      abi: [
        {
          name: 'foo',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function',
        },
      ] as const,
      data: '0xc2985578',
    }),
  ).toEqual({ args: undefined, functionName: 'foo' })
})

test('bar(uint256)', () => {
  expect(
    decodeFunctionData({
      abi: [
        {
          inputs: [
            {
              name: 'a',
              type: 'uint256',
            },
          ],
          name: 'bar',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function',
        },
      ] as const,
      data: '0x0423a1320000000000000000000000000000000000000000000000000000000000000001',
    }),
  ).toEqual({
    args: [1n],
    functionName: 'bar',
  })
})

test('bar(uint256): uppercase hex', () => {
  expect(
    decodeFunctionData({
      abi: [
        {
          inputs: [{ name: 'a', type: 'uint256' }],
          name: 'bar',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function',
        },
      ] as const,
      data: '0x0423A1320000000000000000000000000000000000000000000000000000000000000001',
    }),
  ).toMatchInlineSnapshot(`
    {
      "args": [
        1n,
      ],
      "functionName": "bar",
    }
  `)
})

test('getVoter((uint256,bool,address,uint256))', () => {
  const result = decodeFunctionData({
    abi: [
      {
        inputs: [
          {
            components: [
              {
                name: 'weight',
                type: 'uint256',
              },
              {
                name: 'voted',
                type: 'bool',
              },
              {
                name: 'delegate',
                type: 'address',
              },
              {
                name: 'vote',
                type: 'uint256',
              },
            ],
            name: 'voter',
            type: 'tuple',
          },
        ],
        name: 'getVoter',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      },
    ] as const,
    data: '0xf37414670000000000000000000000000000000000000000000000000000000000010f2c0000000000000000000000000000000000000000000000000000000000000001000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac0000000000000000000000000000000000000000000000000000000000000029',
  })

  expect(result).toEqual({
    args: [
      {
        delegate: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
        vote: 41n,
        voted: true,
        weight: 69420n,
      },
    ],
    functionName: 'getVoter',
  })

  expectTypeOf(result).toEqualTypeOf<{
    functionName: 'getVoter'
    args: readonly [
      {
        delegate: `0x${string}`
        vote: bigint
        voted: boolean
        weight: bigint
      },
    ]
  }>()
})

test('returns discrimated union type for abi with multiple abi items', () => {
  const result = decodeFunctionData({
    abi: [
      {
        inputs: [
          {
            components: [
              {
                name: 'weight',
                type: 'uint256',
              },
              {
                name: 'voted',
                type: 'bool',
              },
              {
                name: 'delegate',
                type: 'address',
              },
              {
                name: 'vote',
                type: 'uint256',
              },
            ],
            name: 'voter',
            type: 'tuple',
          },
        ],
        name: 'getVoter',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      },
      {
        inputs: [
          {
            name: 'a',
            type: 'uint256',
          },
        ],
        name: 'bar',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      },
      {
        inputs: [],
        name: 'foo',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      },
    ] as const,
    data: '0x0423a1320000000000000000000000000000000000000000000000000000000000000001',
  })

  expectTypeOf(result).toEqualTypeOf<
    | {
        functionName: 'getVoter'
        args: readonly [
          {
            delegate: `0x${string}`
            vote: bigint
            voted: boolean
            weight: bigint
          },
        ]
      }
    | {
        functionName: 'bar'
        args: readonly [bigint]
      }
    | {
        functionName: 'foo'
        args: readonly []
      }
  >()
})

test("errors: function doesn't exist", () => {
  expect(() =>
    decodeFunctionData({
      abi: [
        {
          inputs: [],
          name: 'foo',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function',
        },
      ] as const,
      data: '0xa37414670000000000000000000000000000000000000000000000000000000000010f2c0000000000000000000000000000000000000000000000000000000000000001000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac0000000000000000000000000000000000000000000000000000000000000029',
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiFunctionSignatureNotFoundError: Encoded function signature "0xa3741467" not found on ABI.
    Make sure you are using the correct ABI and that the function exists on it.
    You can look up the signature here: https://4byte.sourcify.dev/?q=0xa3741467.

    Docs: https://viem.sh/docs/contract/decodeFunctionData
    Version: viem@x.y.z]
  `)
})

test('behavior: ABI gains a function after decoding', () => {
  const abi: Abi[number][] = [
    {
      inputs: [],
      name: 'foo',
      outputs: [],
      stateMutability: 'nonpayable',
      type: 'function',
    },
  ]
  decodeFunctionData({ abi, data: '0xc2985578' })

  abi.push({
    inputs: [{ name: 'a', type: 'uint256' }],
    name: 'bar',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  })

  expect(
    decodeFunctionData({
      abi,
      data: '0x0423a1320000000000000000000000000000000000000000000000000000000000000001',
    }),
  ).toEqual({ args: [1n], functionName: 'bar' })
})

test('behavior: ABI item replaced after decoding', () => {
  const abi: Abi[number][] = [
    {
      inputs: [],
      name: 'foo',
      outputs: [],
      stateMutability: 'nonpayable',
      type: 'function',
    },
  ]
  decodeFunctionData({ abi, data: '0xc2985578' })

  abi[0] = {
    inputs: [{ name: 'a', type: 'uint256' }],
    name: 'bar',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  }

  expect(
    decodeFunctionData({
      abi,
      data: '0x0423a1320000000000000000000000000000000000000000000000000000000000000001',
    }),
  ).toEqual({ args: [1n], functionName: 'bar' })
  expect(() =>
    decodeFunctionData({ abi, data: '0xc2985578' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiFunctionSignatureNotFoundError: Encoded function signature "0xc2985578" not found on ABI.
    Make sure you are using the correct ABI and that the function exists on it.
    You can look up the signature here: https://4byte.sourcify.dev/?q=0xc2985578.

    Docs: https://viem.sh/docs/contract/decodeFunctionData
    Version: viem@x.y.z]
  `)
})

test('behavior: duplicate selectors decode as the first match', () => {
  expect(
    decodeFunctionData({
      abi: [
        {
          inputs: [],
          name: 'foo',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function',
        },
        {
          inputs: [],
          name: 'foo',
          outputs: [{ type: 'uint256' }],
          stateMutability: 'view',
          type: 'function',
        },
      ],
      data: '0xc2985578',
    }),
  ).toEqual({ args: undefined, functionName: 'foo' })
})

test('behavior: malformed function after the match', () => {
  const abi: Abi = [
    {
      inputs: [],
      name: 'foo',
      outputs: [],
      stateMutability: 'nonpayable',
      type: 'function',
    },
    {
      inputs: [],
      name: 'baz(',
      outputs: [],
      stateMutability: 'nonpayable',
      type: 'function',
    },
  ]

  expect(decodeFunctionData({ abi, data: '0xc2985578' })).toEqual({
    args: undefined,
    functionName: 'foo',
  })
  expect(decodeFunctionData({ abi, data: '0xc2985578' })).toEqual({
    args: undefined,
    functionName: 'foo',
  })
})

test('errors: malformed function before the match', () => {
  const abi: Abi = [
    {
      inputs: [],
      name: 'baz(',
      outputs: [],
      stateMutability: 'nonpayable',
      type: 'function',
    },
    {
      inputs: [],
      name: 'foo',
      outputs: [],
      stateMutability: 'nonpayable',
      type: 'function',
    },
  ]

  expect(() =>
    decodeFunctionData({ abi, data: '0xc2985578' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Unable to normalize signature.

    Version: viem@x.y.z]
  `)
  expect(() =>
    decodeFunctionData({ abi, data: '0xc2985578' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Unable to normalize signature.

    Version: viem@x.y.z]
  `)
})

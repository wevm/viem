import type { Abi } from 'abitype'
import { expect, test } from 'vitest'

import { decodeErrorResult } from './decodeErrorResult.js'

test('revert SoldOutError()', () => {
  expect(
    decodeErrorResult({
      abi: [
        {
          inputs: [],
          name: 'SoldOutError',
          type: 'error',
        },
      ],
      data: '0x7f6df6bb',
    }),
  ).toEqual({
    abiItem: {
      inputs: [],
      name: 'SoldOutError',
      type: 'error',
    },
    errorName: 'SoldOutError',
    args: undefined,
  })
  expect(
    decodeErrorResult({
      abi: [
        {
          name: 'SoldOutError',
          type: 'error',
        },
      ],
      data: '0x7f6df6bb',
    }),
  ).toEqual({
    abiItem: {
      name: 'SoldOutError',
      type: 'error',
    },
    errorName: 'SoldOutError',
    args: undefined,
  })
})

test('revert AccessDeniedError(string)', () => {
  expect(
    decodeErrorResult({
      abi: [
        {
          inputs: [
            {
              name: 'a',
              type: 'string',
            },
          ],
          name: 'AccessDeniedError',
          type: 'error',
        },
      ],
      data: '0x83aa206e0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000001a796f7520646f206e6f7420686176652061636365737320736572000000000000',
    }),
  ).toEqual({
    abiItem: {
      inputs: [
        {
          name: 'a',
          type: 'string',
        },
      ],
      name: 'AccessDeniedError',
      type: 'error',
    },
    errorName: 'AccessDeniedError',
    args: ['you do not have access ser'],
  })
})

test('revert AccessDeniedError((uint256,bool,address,uint256))', () => {
  expect(
    decodeErrorResult({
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
          name: 'AccessDeniedError',
          type: 'error',
        },
      ],
      data: '0x0a1895610000000000000000000000000000000000000000000000000000000000010f2c0000000000000000000000000000000000000000000000000000000000000001000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac0000000000000000000000000000000000000000000000000000000000000029',
    }),
  ).toEqual({
    abiItem: {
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
      name: 'AccessDeniedError',
      type: 'error',
    },
    errorName: 'AccessDeniedError',
    args: [
      {
        delegate: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
        vote: 41n,
        voted: true,
        weight: 69420n,
      },
    ],
  })
})

test('Error(string)', () => {
  expect(
    decodeErrorResult({
      data: '0x08c379a0000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000047465737400000000000000000000000000000000000000000000000000000000',
    }),
  ).toEqual({
    abiItem: {
      inputs: [
        {
          name: 'message',
          type: 'string',
        },
      ],
      name: 'Error',
      type: 'error',
    },
    errorName: 'Error',
    args: ['test'],
  })
})

test('Error(string): uppercase hex', () => {
  expect(
    decodeErrorResult({
      data: '0x08C379A0000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000047465737400000000000000000000000000000000000000000000000000000000',
    }),
  ).toMatchInlineSnapshot(`
    {
      "abiItem": {
        "inputs": [
          {
            "name": "message",
            "type": "string",
          },
        ],
        "name": "Error",
        "type": "error",
      },
      "args": [
        "test",
      ],
      "errorName": "Error",
    }
  `)
})

test.todo('Panic(uint256)')

test('zero data', () => {
  expect(() =>
    decodeErrorResult({
      abi: [
        {
          inputs: [],
          name: 'SoldOutError',
          type: 'error',
        },
      ],
      data: '0x',
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiDecodingZeroDataError: Cannot decode zero data ("0x") with ABI parameters.

    Version: viem@x.y.z]
  `)
})

test("errors: error doesn't exist", () => {
  expect(() =>
    decodeErrorResult({
      abi: [
        {
          inputs: [],
          name: 'SoldOutError',
          type: 'error',
        },
      ],
      data: '0xa37414670000000000000000000000000000000000000000000000000000000000010f2c0000000000000000000000000000000000000000000000000000000000000001000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac0000000000000000000000000000000000000000000000000000000000000029',
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiErrorSignatureNotFoundError: Encoded error signature "0xa3741467" not found on ABI.
    Make sure you are using the correct ABI and that the error exists on it.
    You can look up the decoded signature here: https://4byte.sourcify.dev/?q=0xa3741467.

    Docs: https://viem.sh/docs/contract/decodeErrorResult
    Version: viem@x.y.z]
  `)
})

test('behavior: ABI gains an error after decoding', () => {
  const abi: Abi[number][] = [{ inputs: [], name: 'Bar', type: 'error' }]
  decodeErrorResult({ abi, data: '0xb0a378b0' })

  abi.push({
    inputs: [{ name: 'a', type: 'uint256' }],
    name: 'Foo',
    type: 'error',
  })

  expect(
    decodeErrorResult({
      abi,
      data: '0x1176bd960000000000000000000000000000000000000000000000000000000000000001',
    }),
  ).toMatchInlineSnapshot(`
    {
      "abiItem": {
        "inputs": [
          {
            "name": "a",
            "type": "uint256",
          },
        ],
        "name": "Foo",
        "type": "error",
      },
      "args": [
        1n,
      ],
      "errorName": "Foo",
    }
  `)
})

test('behavior: ABI with duplicate selectors reordered after decoding', () => {
  const a = {
    inputs: [{ name: 'a', type: 'uint256' }],
    name: 'Foo',
    type: 'error',
  } as const
  const b = {
    inputs: [{ name: 'b', type: 'uint256' }],
    name: 'Foo',
    type: 'error',
  } as const
  const abi: Abi[number][] = [a, b]
  const data =
    '0x1176bd960000000000000000000000000000000000000000000000000000000000000001'
  decodeErrorResult({ abi, data })

  abi.reverse()

  expect(decodeErrorResult({ abi, data }).abiItem).toBe(b)
})

test('behavior: ABI error matching `Error(string)` decodes before the built-in', () => {
  const abi: Abi = [
    {
      inputs: [{ name: 'reason', type: 'string' }],
      name: 'Error',
      type: 'error',
    },
  ]

  expect(
    decodeErrorResult({
      abi,
      data: '0x08c379a0000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000026869000000000000000000000000000000000000000000000000000000000000',
    }).abiItem,
  ).toBe(abi[0])
})

test('behavior: malformed error after the match', () => {
  const abi: Abi = [
    { inputs: [], name: 'Bar', type: 'error' },
    { inputs: [], name: 'Baz(', type: 'error' },
  ]

  expect(decodeErrorResult({ abi, data: '0xb0a378b0' }).errorName).toBe('Bar')
  expect(decodeErrorResult({ abi, data: '0xb0a378b0' }).errorName).toBe('Bar')
})

test('errors: malformed error before the match', () => {
  const abi: Abi = [
    { inputs: [], name: 'Baz(', type: 'error' },
    { inputs: [], name: 'Bar', type: 'error' },
  ]

  expect(() =>
    decodeErrorResult({ abi, data: '0xb0a378b0' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Unable to normalize signature.

    Version: viem@x.y.z]
  `)
  expect(() =>
    decodeErrorResult({ abi, data: '0xb0a378b0' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Unable to normalize signature.

    Version: viem@x.y.z]
  `)
})

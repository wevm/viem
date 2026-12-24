import { type Abi, parseAbi } from 'abitype'
import { encodeErrorResult } from 'viem'
import { expect, test } from 'vitest'

test('revert SoldOutError()', () => {
  expect(
    encodeErrorResult({
      abi: [
        {
          inputs: [],
          name: 'SoldOutError',
          type: 'error',
        },
      ],
      errorName: 'SoldOutError',
    }),
  ).toEqual('0x7f6df6bb')
  expect(
    encodeErrorResult({
      abi: [
        {
          name: 'SoldOutError',
          type: 'error',
        },
      ],
      errorName: 'SoldOutError',
    }),
  ).toEqual('0x7f6df6bb')
})

test('revert AccessDeniedError(string)', () => {
  expect(
    encodeErrorResult({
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
      errorName: 'AccessDeniedError',
      args: ['you do not have access ser'],
    }),
  ).toEqual(
    '0x83aa206e0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000001a796f7520646f206e6f7420686176652061636365737320736572000000000000',
  )
})

test('revert AccessDeniedError((uint256,bool,address,uint256))', () => {
  expect(
    encodeErrorResult({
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
      errorName: 'AccessDeniedError',
      args: [
        {
          delegate: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
          vote: 41n,
          voted: true,
          weight: 69420n,
        },
      ],
    }),
  ).toEqual(
    '0x0a1895610000000000000000000000000000000000000000000000000000000000010f2c0000000000000000000000000000000000000000000000000000000000000001000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac0000000000000000000000000000000000000000000000000000000000000029',
  )
})

test('inferred errorName', () => {
  expect(
    encodeErrorResult({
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
      args: ['you do not have access ser'],
    }),
  ).toEqual(
    '0x83aa206e0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000001a796f7520646f206e6f7420686176652061636365737320736572000000000000',
  )
})

test("errors: error doesn't exist", () => {
  expect(() =>
    encodeErrorResult({
      abi: [
        {
          inputs: [],
          name: 'SoldOutError',
          type: 'error',
        },
      ],
      // @ts-expect-error
      errorName: 'AccessDeniedError',
      args: [],
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiErrorNotFoundError: Error "AccessDeniedError" not found on ABI.
    Make sure you are using the correct ABI and that the error exists on it.

    Docs: https://viem.sh/docs/contract/encodeErrorResult
    Version: viem@x.y.z]
  `)
})

test('error: abi item not an error', () => {
  expect(() =>
    // @ts-expect-error
    encodeErrorResult({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              type: 'address',
            },
            {
              indexed: true,
              type: 'address',
            },
            {
              indexed: false,
              type: 'uint256',
            },
          ],
          name: 'Transfer',
          type: 'event',
        },
      ],
      args: [
        {
          delegate: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
          vote: 41n,
          voted: true,
          weight: 69420n,
        },
      ],
    }),
  ).toThrowErrorMatchingInlineSnapshot(
    `
    [AbiErrorNotFoundError: Error not found on ABI.
    Make sure you are using the correct ABI and that the error exists on it.

    Docs: https://viem.sh/docs/contract/encodeErrorResult
    Version: viem@x.y.z]
  `,
  )
})

test('errors: no inputs', () => {
  expect(() =>
    encodeErrorResult({
      abi: [
        {
          name: 'AccessDeniedError',
          type: 'error',
        },
      ],
      errorName: 'AccessDeniedError',
      args: [
        {
          delegate: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
          vote: 41n,
          voted: true,
          weight: 69420n,
        },
      ],
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiErrorInputsNotFoundError: Arguments (\`args\`) were provided to "AccessDeniedError", but "AccessDeniedError" on the ABI does not contain any parameters (\`inputs\`).
    Cannot encode error result without knowing what the parameter types are.
    Make sure you are using the correct ABI and that the inputs exist on it.

    Docs: https://viem.sh/docs/contract/encodeErrorResult
    Version: viem@x.y.z]
  `)
  expect(() =>
    encodeErrorResult({
      abi: [
        {
          inputs: undefined,
          name: 'AccessDeniedError',
          type: 'error',
        },
      ],
      errorName: 'AccessDeniedError',
      args: [
        {
          delegate: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
          vote: 41n,
          voted: true,
          weight: 69420n,
        },
      ],
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiErrorInputsNotFoundError: Arguments (\`args\`) were provided to "AccessDeniedError", but "AccessDeniedError" on the ABI does not contain any parameters (\`inputs\`).
    Cannot encode error result without knowing what the parameter types are.
    Make sure you are using the correct ABI and that the inputs exist on it.

    Docs: https://viem.sh/docs/contract/encodeErrorResult
    Version: viem@x.y.z]
  `)
})

test('overloads: ambiguous errors can be disambiguated by trimming the ABI', () => {
  const abi = parseAbi(['error Foo(bytes32)', 'error Foo(bytes)'])
  const hash = `0x${'00'.repeat(32)}` as const

  expect(() =>
    encodeErrorResult({ abi, errorName: 'Foo', args: [hash] }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiItemAmbiguityError: Found ambiguous types in overloaded ABI items.

    \`bytes\` in \`Foo(bytes)\`, and
    \`bytes32\` in \`Foo(bytes32)\`

    These types encode differently and cannot be distinguished at runtime.
    Remove one of the ambiguous items in the ABI.

    Version: viem@x.y.z]
  `)
  expect(
    encodeErrorResult({ abi: [abi[0]], errorName: 'Foo', args: [hash] }),
  ).toMatchInlineSnapshot(
    `"0x54b5e5710000000000000000000000000000000000000000000000000000000000000000"`,
  )
  expect(
    encodeErrorResult({ abi: [abi[1]], errorName: 'Foo', args: [hash] }),
  ).toMatchInlineSnapshot(
    `"0xefc9afd3000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000000"`,
  )
})

test('error: missing required arguments', () => {
  const abi: Abi = parseAbi(['error InvalidValue(uint256)'])
  expect(() =>
    encodeErrorResult({ abi, errorName: 'InvalidValue', args: undefined }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingLengthMismatchError: ABI encoding params/values length mismatch.
    Expected length (params): 1
    Given length (values): 0

    Version: viem@x.y.z]
  `)
})

test('error: empty required arguments', () => {
  const abi: Abi = parseAbi(['error InvalidValue(uint256)'])
  expect(() =>
    encodeErrorResult({ abi, errorName: 'InvalidValue', args: [] }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingLengthMismatchError: ABI encoding params/values length mismatch.
    Expected length (params): 1
    Given length (values): 0

    Version: viem@x.y.z]
  `)
})

test('mixed ABI item types', () => {
  const abi = parseAbi([
    'function foo(uint256 value) view returns (uint256)',
    'event foo(uint256 indexed value)',
    'error foo(uint256 value)',
  ])

  const abis = [
    abi,
    [abi[0], abi[2], abi[1]],
    [abi[1], abi[0], abi[2]],
    [abi[1], abi[2], abi[0]],
    [abi[2], abi[0], abi[1]],
    [abi[2], abi[1], abi[0]],
  ] as const

  const results = abis.map((abi) =>
    encodeErrorResult({ abi, errorName: 'foo', args: [42n] }),
  )

  expect(results).toMatchInlineSnapshot(`
    [
      "0x2fbebd38000000000000000000000000000000000000000000000000000000000000002a",
      "0x2fbebd38000000000000000000000000000000000000000000000000000000000000002a",
      "0x2fbebd38000000000000000000000000000000000000000000000000000000000000002a",
      "0x2fbebd38000000000000000000000000000000000000000000000000000000000000002a",
      "0x2fbebd38000000000000000000000000000000000000000000000000000000000000002a",
      "0x2fbebd38000000000000000000000000000000000000000000000000000000000000002a",
    ]
  `)
})

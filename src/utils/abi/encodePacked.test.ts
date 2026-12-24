import { expect, test } from 'vitest'

import { address } from '~test/constants.js'

import { encodePacked } from './encodePacked.js'

test('integer array elements', () => {
  expect(
    encodePacked(
      ['uint8[]', 'int8[]', 'uint256[]', 'int256[]'],
      [[255], [-128, 127], [2n ** 256n - 1n], [-(2n ** 255n), 2n ** 255n - 1n]],
    ),
  ).toMatchInlineSnapshot(
    `"0x00000000000000000000000000000000000000000000000000000000000000ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff80000000000000000000000000000000000000000000000000000000000000007fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff80000000000000000000000000000000000000000000000000000000000000007fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff"`,
  )
})

test('error: integer array element out of range', () => {
  expect(() =>
    encodePacked(['uint8[]'], [[256]]),
  ).toThrowErrorMatchingInlineSnapshot(`
    [IntegerOutOfRangeError: Number "256" is not in safe 8-bit unsigned integer range (0 to 255)

    Version: viem@x.y.z]
  `)
  expect(() =>
    encodePacked(['int8[]'], [[-129]]),
  ).toThrowErrorMatchingInlineSnapshot(`
    [IntegerOutOfRangeError: Number "-129" is not in safe 8-bit signed integer range (-128 to 127)

    Version: viem@x.y.z]
  `)
  expect(() =>
    encodePacked(['int8[1][]'], [[[128]]]),
  ).toThrowErrorMatchingInlineSnapshot(`
    [IntegerOutOfRangeError: Number "128" is not in safe 8-bit signed integer range (-128 to 127)

    Version: viem@x.y.z]
  `)
  expect(() =>
    encodePacked(['uint64[]'], [[2n ** 64n]]),
  ).toThrowErrorMatchingInlineSnapshot(`
    [IntegerOutOfRangeError: Number "18446744073709551616n" is not in safe 64-bit unsigned integer range (0n to 18446744073709551615n)

    Version: viem@x.y.z]
  `)
})

test.each([
  {
    types: [],
    values: [],
    expected: '0x',
  },
  {
    types: ['address'],
    values: [address.vitalik],
    expected: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
  },
  {
    types: ['string'],
    values: ['hello world'],
    expected: '0x68656c6c6f20776f726c64',
  },
  {
    types: ['bytes'],
    values: ['0xdeadbeef'],
    expected: '0xdeadbeef',
  },
  {
    types: ['bool'],
    values: [true],
    expected: '0x01',
  },
  {
    types: ['uint'],
    values: [69420n],
    expected:
      '0x0000000000000000000000000000000000000000000000000000000000010f2c',
  },
  {
    types: ['uint8'],
    values: [200],
    expected: '0xc8',
  },
  {
    types: ['uint48'],
    values: [20123120],
    expected: '0x000001330df0',
  },
  {
    types: ['uint128'],
    values: [20123120n],
    expected: '0x00000000000000000000000001330df0',
  },
  {
    types: ['int'],
    values: [69420n],
    expected:
      '0x0000000000000000000000000000000000000000000000000000000000010f2c',
  },
  {
    types: ['int'],
    values: [-69420n],
    expected:
      '0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffffffef0d4',
  },
  {
    types: ['int8'],
    values: [121],
    expected: '0x79',
  },
  {
    types: ['int8'],
    values: [-121],
    expected: '0x87',
  },
  {
    types: ['int48'],
    values: [121231],
    expected: '0x00000001d98f',
  },
  {
    types: ['int48'],
    values: [-1212311],
    expected: '0xffffffed8069',
  },
  {
    types: ['int128'],
    values: [12312312],
    expected: '0x00000000000000000000000000bbdef8',
  },
  {
    types: ['int128'],
    values: [-121231231211],
    expected: '0xffffffffffffffffffffffe3c60e3715',
  },
  {
    types: ['bytes'],
    values: ['0xdeadbeef'],
    expected: '0xdeadbeef',
  },
  {
    types: ['bytes', 'bytes'],
    values: ['0xa', '0xb'],
    expected: '0x0a0b',
  },
  {
    types: ['bytes4'],
    values: ['0xdeadbeef'],
    expected: '0xdeadbeef',
  },
  {
    types: ['bytes8'],
    values: ['0xdeadeefdeaadbeef'],
    expected: '0xdeadeefdeaadbeef',
  },
  {
    types: ['bytes16'],
    values: ['0xdeadeefdeaadbeefdeadeefdeaadbeef'],
    expected: '0xdeadeefdeaadbeefdeadeefdeaadbeef',
  },
  {
    types: ['address[]'],
    values: [[address.vitalik, address.usdcHolder]],
    expected:
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa960450000000000000000000000005414d89a8bf7e99d732bc52f3e6a3ef461c0c078',
  },
  {
    types: ['address[2]'],
    values: [[address.vitalik, address.usdcHolder]],
    expected:
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa960450000000000000000000000005414d89a8bf7e99d732bc52f3e6a3ef461c0c078',
  },
  {
    types: ['address[][]'],
    values: [[[address.vitalik, address.usdcHolder], [address.burn]]],
    expected:
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa960450000000000000000000000005414d89a8bf7e99d732bc52f3e6a3ef461c0c0780000000000000000000000000000000000000000000000000000000000000000',
  },
  {
    types: ['string[]'],
    values: [['hello', 'world']],
    expected: '0x68656c6c6f776f726c64',
  },
  {
    types: ['string[][]'],
    values: [[['hello', 'world'], ['lol']]],
    expected: '0x68656c6c6f776f726c646c6f6c',
  },
  {
    types: ['bytes[]'],
    values: [['0xdead', '0xbeef']],
    expected: '0xdeadbeef',
  },
  {
    types: ['bytes[]'],
    values: [['0x', '0xbeef']],
    expected: '0xbeef',
  },
  {
    types: ['bytes[]'],
    values: [[]],
    expected: '0x',
  },
  {
    types: ['bool[]'],
    values: [[true, false, true]],
    expected:
      '0x000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001',
  },
  {
    types: ['uint[]'],
    values: [[69420n, 42069n]],
    expected:
      '0x0000000000000000000000000000000000000000000000000000000000010f2c000000000000000000000000000000000000000000000000000000000000a455',
  },
  {
    types: ['uint8[]'],
    values: [[200, 201]],
    expected:
      '0x00000000000000000000000000000000000000000000000000000000000000c800000000000000000000000000000000000000000000000000000000000000c9',
  },
  {
    types: ['int[]'],
    values: [[20123120n, 20123121n]],
    expected:
      '0x0000000000000000000000000000000000000000000000000000000001330df00000000000000000000000000000000000000000000000000000000001330df1',
  },
  {
    types: ['bytes4[]'],
    values: [['0xdeadbeef', '0xcafebabe']],
    expected:
      '0xdeadbeef00000000000000000000000000000000000000000000000000000000cafebabe00000000000000000000000000000000000000000000000000000000',
  },
  {
    types: ['bytes16[]'],
    values: [
      [
        '0xdeadbeefdeadbeefdeadbeefdeadbeef',
        '0xcafebabecafebabecafebabecafebabe',
      ],
    ],
    expected:
      '0xdeadbeefdeadbeefdeadbeefdeadbeef00000000000000000000000000000000cafebabecafebabecafebabecafebabe00000000000000000000000000000000',
  },
  {
    types: ['address', 'string'],
    values: [address.vitalik, 'hello world'],
    expected:
      '0xd8da6bf26964af9d7eed9e03e53415d37aa9604568656c6c6f20776f726c64',
  },
  {
    types: ['address', 'string', 'bytes4[]'],
    values: [address.vitalik, 'hello world', ['0xdeadbeef', '0xcafebabe']],
    expected:
      '0xd8da6bf26964af9d7eed9e03e53415d37aa9604568656c6c6f20776f726c64deadbeef00000000000000000000000000000000000000000000000000000000cafebabe00000000000000000000000000000000000000000000000000000000',
  },
])(
  "encodePacked($types, $values) -> '$expected'",
  ({ types, values, expected }) => {
    expect(encodePacked(types, values)).toBe(expected)
  },
)

test('error: invalid address', () => {
  expect(() =>
    encodePacked(['address'], ['0xdeadbeef']),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidAddressError: Address "0xdeadbeef" is invalid.

    - Address must be a hex value of 20 bytes (40 hex characters).
    - Address must match its checksum counterpart.

    Version: viem@x.y.z]
  `)
})

test('error: length mismatch', () => {
  expect(
    // @ts-expect-error
    () => encodePacked(['address'], [address.vitalik, '0x']),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingLengthMismatchError: ABI encoding params/values length mismatch.
    Expected length (params): 1
    Given length (values): 2

    Version: viem@x.y.z]
  `)
})

test('left-pads odd-length bytesN before checking the width', () => {
  expect(
    encodePacked(['bytes1', 'bytes2'], ['0xa', '0xabc']),
  ).toMatchInlineSnapshot('"0x0a0abc"')
  expect(encodePacked(['bytes2[]'], [['0xabc']])).toMatchInlineSnapshot(
    '"0x0abc000000000000000000000000000000000000000000000000000000000000"',
  )
})

test('error: odd-length bytesN exceeding the declared width', () => {
  expect(() =>
    encodePacked(['bytes2'], ['0x12345']),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BytesSizeMismatchError: Expected bytes2, got bytes3.

    Version: viem@x.y.z]
  `)
})

test('error: bytes size mismatch', () => {
  expect(() =>
    encodePacked(['bytes8'], ['0xdeadbeef']),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BytesSizeMismatchError: Expected bytes8, got bytes4.

    Version: viem@x.y.z]
  `)
})

test('error: unsupported type', () => {
  expect(
    // @ts-expect-error
    () => encodePacked(['function'], ['0x']),
  ).toThrowErrorMatchingInlineSnapshot(`
    [UnsupportedPackedAbiType: Type "function" is not supported for packed encoding.

    Version: viem@x.y.z]
  `)
})

test('error: fixed-size array length mismatch', () => {
  expect(() =>
    // @ts-expect-error
    encodePacked(['uint8[2]'], [[1]]),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingArrayLengthMismatchError: ABI encoding array length mismatch for type uint8[2].
    Expected length: 2
    Given length: 1

    Version: viem@x.y.z]
  `)
  expect(() =>
    // @ts-expect-error
    encodePacked(['string[2]'], [['a', 'b', 'c']]),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingArrayLengthMismatchError: ABI encoding array length mismatch for type string[2].
    Expected length: 2
    Given length: 3

    Version: viem@x.y.z]
  `)
  expect(() =>
    encodePacked(['bytes[0]'], [['0x01']]),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingArrayLengthMismatchError: ABI encoding array length mismatch for type bytes[0].
    Expected length: 0
    Given length: 1

    Version: viem@x.y.z]
  `)
  expect(() =>
    // @ts-expect-error
    encodePacked(['uint8[2][]'], [[[1, 2], [3]]]),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingArrayLengthMismatchError: ABI encoding array length mismatch for type uint8[2].
    Expected length: 2
    Given length: 1

    Version: viem@x.y.z]
  `)
  expect(() =>
    // @ts-expect-error
    encodePacked(['uint8[][2]'], [[[1]]]),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingArrayLengthMismatchError: ABI encoding array length mismatch for type uint8[][2].
    Expected length: 2
    Given length: 1

    Version: viem@x.y.z]
  `)
})

test('fixed-size and dynamic arrays', () => {
  expect(
    encodePacked(
      ['uint8[2][]', 'uint8[][2]', 'uint8[0]', 'uint8[]'],
      [
        [
          [1, 2],
          [3, 4],
        ],
        [[5], []],
        [],
        [],
      ],
    ),
  ).toMatchInlineSnapshot(
    `"0x00000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000300000000000000000000000000000000000000000000000000000000000000040000000000000000000000000000000000000000000000000000000000000005"`,
  )
})

test('string validation: non-string values', () => {
  const values = [undefined, null, 42, 42n, false, {}, []]

  const messages = values.map((value) => {
    try {
      return encodePacked(['string'], [value] as never)
    } catch (error) {
      return (error as Error).message.split('\n')[0]
    }
  })

  expect(messages).toMatchInlineSnapshot(`
    [
      "Invalid string value (type: undefined). Expected: \`string\`.",
      "Invalid string value (type: object). Expected: \`string\`.",
      "Invalid string value (type: number). Expected: \`string\`.",
      "Invalid string value (type: bigint). Expected: \`string\`.",
      "Invalid string value (type: boolean). Expected: \`string\`.",
      "Invalid string value (type: object). Expected: \`string\`.",
      "Invalid string value (type: object). Expected: \`string\`.",
    ]
  `)
})

test('string validation: non-string array element', () => {
  expect(() =>
    encodePacked(['string[]'], [['hello', false]] as never),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Invalid string value (type: boolean). Expected: \`string\`.

    Version: viem@x.y.z]
  `)
})

test('string validation: valid values', () => {
  expect(
    encodePacked(['string', 'string', 'string'], ['', 'Привіт', '🚀']),
  ).toMatchInlineSnapshot(`"0xd09fd180d0b8d0b2d196d182f09f9a80"`)
})

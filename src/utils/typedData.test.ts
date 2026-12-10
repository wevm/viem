import { describe, expect, test } from 'vitest'

import { pad, toHex } from './index.js'
import {
  domainSeparator,
  getTypesForEIP712Domain,
  serializeTypedData,
  validateTypedData,
} from './typedData.js'

describe('serializeTypedData', () => {
  test('default', () => {
    expect(
      serializeTypedData({
        domain: {
          name: 'Ether!',
          version: '1',
          chainId: 1,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Foo',
        types: {
          Foo: [
            { name: 'address', type: 'address' },
            { name: 'name', type: 'string' },
            { name: 'foo', type: 'string' },
          ],
        },
        message: {
          address: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          name: 'jxom',
          foo: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
        },
      }),
    ).toMatchInlineSnapshot(
      `"{"domain":{},"message":{"address":"0xb9cab4f0e46f7f6b1024b5a7463734fa68e633f9","name":"jxom","foo":"0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9"},"primaryType":"Foo","types":{"Foo":[{"name":"address","type":"address"},{"name":"name","type":"string"},{"name":"foo","type":"string"}]}}"`,
    )
  })

  test('with domain', () => {
    expect(
      serializeTypedData({
        domain: {
          name: 'Ether!',
          version: '1',
          address: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          chainId: 1,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Foo',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'address', type: 'address' },
            { name: 'chainId', type: 'uint32' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Foo: [
            { name: 'address', type: 'address' },
            { name: 'name', type: 'string' },
            { name: 'foo', type: 'string' },
          ],
        },
        message: {
          address: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          name: 'jxom',
          foo: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
        },
      }),
    ).toMatchInlineSnapshot(
      `"{"domain":{"name":"Ether!","version":"1","address":"0xb9cab4f0e46f7f6b1024b5a7463734fa68e633f9","chainId":1,"verifyingContract":"0xcccccccccccccccccccccccccccccccccccccccc"},"message":{"address":"0xb9cab4f0e46f7f6b1024b5a7463734fa68e633f9","name":"jxom","foo":"0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9"},"primaryType":"Foo","types":{"EIP712Domain":[{"name":"name","type":"string"},{"name":"version","type":"string"},{"name":"address","type":"address"},{"name":"chainId","type":"uint32"},{"name":"verifyingContract","type":"address"}],"Foo":[{"name":"address","type":"address"},{"name":"name","type":"string"},{"name":"foo","type":"string"}]}}"`,
    )
  })

  test('domain as primary type', () => {
    expect(
      serializeTypedData({
        domain: {
          name: 'Ether!',
          version: '1',
          address: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          chainId: 1,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'EIP712Domain',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'address', type: 'address' },
            { name: 'chainId', type: 'uint32' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Foo: [
            { name: 'address', type: 'address' },
            { name: 'name', type: 'string' },
            { name: 'foo', type: 'string' },
          ],
        },
      }),
    ).toMatchInlineSnapshot(
      `"{"domain":{"name":"Ether!","version":"1","address":"0xb9cab4f0e46f7f6b1024b5a7463734fa68e633f9","chainId":1,"verifyingContract":"0xcccccccccccccccccccccccccccccccccccccccc"},"primaryType":"EIP712Domain","types":{"EIP712Domain":[{"name":"name","type":"string"},{"name":"version","type":"string"},{"name":"address","type":"address"},{"name":"chainId","type":"uint32"},{"name":"verifyingContract","type":"address"}],"Foo":[{"name":"address","type":"address"},{"name":"name","type":"string"},{"name":"foo","type":"string"}]}}"`,
    )
  })

  test('no domain', () => {
    expect(
      serializeTypedData({
        primaryType: 'Foo',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint32' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Foo: [
            { name: 'address', type: 'address' },
            { name: 'name', type: 'string' },
            { name: 'foo', type: 'string' },
          ],
        },
        message: {
          address: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
          name: 'jxom',
          foo: '0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9',
        },
      }),
    ).toMatchInlineSnapshot(
      `"{"domain":{},"message":{"address":"0xb9cab4f0e46f7f6b1024b5a7463734fa68e633f9","name":"jxom","foo":"0xb9CAB4F0E46F7F6b1024b5A7463734fa68E633f9"},"primaryType":"Foo","types":{"EIP712Domain":[{"name":"name","type":"string"},{"name":"version","type":"string"},{"name":"chainId","type":"uint32"},{"name":"verifyingContract","type":"address"}],"Foo":[{"name":"address","type":"address"},{"name":"name","type":"string"},{"name":"foo","type":"string"}]}}"`,
    )
  })
})

describe('validateTypedData', () => {
  test('default', () => {
    validateTypedData({
      domain: {
        name: 'Ether!',
        version: '1',
        chainId: 1n,
        verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
      },
      primaryType: 'Mail',
      types: {
        EIP712Domain: [
          { name: 'name', type: 'string' },
          { name: 'version', type: 'string' },
          { name: 'chainId', type: 'uint256' },
          { name: 'verifyingContract', type: 'address' },
        ],
        Mail: [
          { name: 'from', type: 'Person' },
          { name: 'to', type: 'Person' },
          { name: 'contents', type: 'string' },
        ],
        Person: [
          { name: 'name', type: 'string' },
          { name: 'wallet', type: 'address' },
        ],
      },
      message: {
        from: {
          name: 'Cow',
          wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
        },
        to: {
          name: 'Bob',
          wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
        },
        contents: 'Hello, Bob!',
      },
    })
  })

  test.each(['uint', 'int', 'uint[]', 'int[2]'])('invalid type: %s', (type) => {
    expect(() =>
      validateTypedData({
        types: {
          EIP712Domain: [],
          Message: [{ name: 'amount', type }],
        },
        primaryType: 'Message',
        message: {
          amount: type.includes('[') ? [1n, 2n] : 1n,
        },
      } as any),
    ).toThrowError(`Type "${type}" is not a valid EIP-712 type.`)
  })

  test.each([
    'bytes0',
    'bytes33',
    'int0',
    'int7',
    'uint08',
    'uint7',
    'uint7[]',
    'uint264',
    'uint264[2]',
  ])('invalid type: %s', (type) => {
    expect(() =>
      validateTypedData({
        types: {
          Message: [{ name: 'amount', type }],
        },
        primaryType: 'Message',
        message: {
          amount: type.includes('[')
            ? [1n, 2n]
            : type.startsWith('bytes')
              ? '0x'
              : 1n,
        },
      } as any),
    ).toThrowError(`Type "${type}" is not a valid EIP-712 type.`)
  })

  test('invalid type: undefined struct', () => {
    expect(() =>
      validateTypedData({
        types: {
          Mail: [{ name: 'from', type: 'Person' }],
        },
        primaryType: 'Mail',
        message: { from: { name: 'Cow' } },
      } as any),
    ).toThrowErrorMatchingInlineSnapshot(`
      [InvalidTypedDataTypeError: Type "Person" is not a valid EIP-712 type.

      Version: viem@x.y.z]
    `)
  })

  test.each(['bytes0', 'Foo', 'uint', 'uint7', 'uint7[]'])(
    'invalid type in array element struct: %s',
    (type) => {
      for (const to of ['Person[]', 'Person[][]', 'Person[2]'])
        expect(() =>
          validateTypedData({
            types: {
              Mail: [{ name: 'to', type: to }],
              Person: [{ name: 'x', type }],
            },
            primaryType: 'Mail',
            message: { to: [] },
          } as any),
        ).toThrowError(`Type "${type}" is not a valid EIP-712 type.`)
    },
  )

  test.each(['__proto__', 'constructor', 'hasOwnProperty', 'toString'])(
    'invalid type: %s',
    (type) => {
      expect(() =>
        validateTypedData({
          types: {
            Message: [{ name: 'value', type }],
          },
          primaryType: 'Message',
          message: { value: {} },
        } as any),
      ).toThrowError(`Type "${type}" is not a valid EIP-712 type.`)
    },
  )

  test.each([
    '1Order',
    '_Order',
    'bytesInfo',
    'Foo$Bar',
    'intent',
    'interval',
    'uintPair',
  ])('struct type: %s', (type) => {
    validateTypedData({
      types: {
        Order: [{ name: 'inner', type }],
        [type]: [{ name: 'amount', type: 'uint256' }],
      },
      primaryType: 'Order',
      message: { inner: { amount: 1n } },
    } as any)
  })

  test.each([
    'address',
    'bool',
    'bytes',
    'bytes32',
    'bytes32[]',
    'bytes33',
    'Foo.Bar',
    'int',
    'int8',
    'int8[2]',
    'string',
    'uint',
    'uint256',
    'uint256 ',
    'uint256[]',
    'uint7',
  ])('invalid struct type: %s', (type) => {
    expect(() =>
      validateTypedData({
        types: {
          Order: [{ name: 'inner', type }],
          [type]: [{ name: 'amount', type: 'uint256' }],
        },
        primaryType: 'Order',
        message: { inner: { amount: 1n } },
      } as any),
    ).toThrowError(`Struct type "${type}" is invalid.`)
  })

  test('invalid struct type: array element', () => {
    expect(() =>
      validateTypedData({
        types: {
          Message: [{ name: 'contents', type: 'bytes32[]' }],
          bytes32: [],
        },
        primaryType: 'Message',
        message: { contents: [pad('0x11', { size: 32 })] },
      } as any),
    ).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStructTypeError: Struct type "bytes32" is invalid.

      Struct type must contain only letters, digits, "_", "$" and ":", and must not be a Solidity type.

      Version: viem@x.y.z]
    `)
  })

  test('negative uint', () => {
    expect(() =>
      validateTypedData({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'favoriteNumber', type: 'uint8' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            favoriteNumber: -1,
          },
          to: {
            name: 'Bob',
            favoriteNumber: -50,
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [IntegerOutOfRangeError: Number "-1" is not in safe 8-bit unsigned integer range (0 to 255)

      Version: viem@x.y.z]
    `)
  })

  test('uint overflow', () => {
    expect(() =>
      validateTypedData({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'favoriteNumber', type: 'uint8' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            favoriteNumber: 256,
          },
          to: {
            name: 'Bob',
            favoriteNumber: 0,
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [IntegerOutOfRangeError: Number "256" is not in safe 8-bit unsigned integer range (0 to 255)

      Version: viem@x.y.z]
    `)
  })

  test('int underflow', () => {
    expect(() =>
      validateTypedData({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'favoriteNumber', type: 'int8' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            favoriteNumber: -129,
          },
          to: {
            name: 'Bob',
            favoriteNumber: 0,
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [IntegerOutOfRangeError: Number "-129" is not in safe 8-bit signed integer range (-128 to 127)

      Version: viem@x.y.z]
    `)
  })

  test('invalid address', () => {
    expect(() =>
      validateTypedData({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            wallet: '0x0000000000000000000000000000000000000000',
          },
          to: {
            name: 'Bob',
            wallet: '0x000000000000000000000000000000000000z',
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [InvalidAddressError: Address "0x000000000000000000000000000000000000z" is invalid.

      - Address must be a hex value of 20 bytes (40 hex characters).
      - Address must match its checksum counterpart.

      Version: viem@x.y.z]
    `)
  })

  test('bytes size mismatch', () => {
    expect(() =>
      validateTypedData({
        types: {
          EIP712Domain: [],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'hash', type: 'bytes32' },
          ],
        },
        primaryType: 'Mail',
        message: {
          from: {
            name: 'Cow',
            hash: '0x0000000000000000000000000000000000000000',
          },
          to: {
            name: 'Bob',
            hash: '0x0000000000000000000000000000000000000000',
          },
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BytesSizeMismatchError: Expected bytes32, got bytes20.

      Version: viem@x.y.z]
    `)
  })

  test('bytes size: odd length', () => {
    const validate = (hash: `0x${string}`) =>
      validateTypedData({
        types: {
          EIP712Domain: [],
          Mail: [{ name: 'hash', type: 'bytes32' }],
        },
        primaryType: 'Mail',
        message: { hash },
      })

    expect(validate(`0x1${'f'.repeat(62)}`)).toBeUndefined()
    expect(() =>
      validate(`0x1${'f'.repeat(64)}`),
    ).toThrowErrorMatchingInlineSnapshot(`
      [BytesSizeMismatchError: Expected bytes32, got bytes33.

      Version: viem@x.y.z]
    `)
  })

  test('domain: invalid chainId', () => {
    expect(() =>
      validateTypedData({
        domain: {
          name: 'Ether!',
          version: '1',
          chainId: -1n,
          verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Mail',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
            { name: 'contents', type: 'string' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        message: {
          from: {
            name: 'Cow',
            wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
          },
          to: {
            name: 'Bob',
            wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
          },
          contents: 'Hello, Bob!',
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [IntegerOutOfRangeError: Number "-1n" is not in safe 256-bit unsigned integer range (0n to 115792089237316195423570985008687907853269984665640564039457584007913129639935n)

      Version: viem@x.y.z]
    `)
  })

  test('domain: invalid contract', () => {
    expect(() =>
      validateTypedData({
        domain: {
          name: 'Ether!',
          version: '1',
          chainId: 1n,
          verifyingContract: '0xCczCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
        },
        primaryType: 'Mail',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
            { name: 'contents', type: 'string' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        message: {
          from: {
            name: 'Cow',
            wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
          },
          to: {
            name: 'Bob',
            wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
          },
          contents: 'Hello, Bob!',
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [InvalidAddressError: Address "0xCczCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC" is invalid.

      - Address must be a hex value of 20 bytes (40 hex characters).
      - Address must match its checksum counterpart.

      Version: viem@x.y.z]
    `)
  })

  test('primaryType: invalid', () => {
    expect(() =>
      validateTypedData({
        // @ts-expect-error
        primaryType: 'Cheese',
        types: {
          EIP712Domain: [
            { name: 'name', type: 'string' },
            { name: 'version', type: 'string' },
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          Mail: [
            { name: 'from', type: 'Person' },
            { name: 'to', type: 'Person' },
            { name: 'contents', type: 'string' },
          ],
          Person: [
            { name: 'name', type: 'string' },
            { name: 'wallet', type: 'address' },
          ],
        },
        message: {
          from: {
            name: 'Cow',
            wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826',
          },
          to: {
            name: 'Bob',
            wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB',
          },
          contents: 'Hello, Bob!',
        },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [InvalidPrimaryTypeError: Invalid primary type \`Cheese\` must be one of \`["EIP712Domain","Mail","Person"]\`.

      Check that the primary type is a key in \`types\`.

      Docs: https://viem.sh/api/glossary/Errors#typeddatainvalidprimarytypeerror
      Version: viem@x.y.z]
    `)
  })

  test('fixed-length array in a struct array: wrong number of elements', () => {
    expect(() =>
      validateTypedData({
        primaryType: 'Mail',
        types: {
          Mail: [{ name: 'to', type: 'Person[]' }],
          Person: [{ name: 'ids', type: 'uint256[2]' }],
        },
        // @ts-expect-error
        message: { to: [{ ids: [1n, 2n] }, { ids: [1n, 2n, 3n] }] },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [AbiEncodingArrayLengthMismatchError: ABI encoding array length mismatch for type uint256[2].
      Expected length: 2
      Given length: 3

      Version: viem@x.y.z]
    `)
  })

  test('invalid array element', () => {
    expect(() =>
      validateTypedData({
        primaryType: 'Mail',
        types: { Mail: [{ name: 'amounts', type: 'uint8[]' }] },
        message: { amounts: [1, 256] },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [IntegerOutOfRangeError: Number "256" is not in safe 8-bit unsigned integer range (0 to 255)

      Version: viem@x.y.z]
    `)
  })

  test('long run of array suffixes', { timeout: 5_000 }, () => {
    expect(() =>
      validateTypedData({
        message: { a: 1 },
        primaryType: 'Foo',
        types: { Foo: [{ name: 'a', type: `${'[]'.repeat(50_000)}x` }] },
      } as any),
    ).toThrow('is not a valid EIP-712 type')
  })

  test('string: non-string value', () => {
    const validate = (contents: unknown) =>
      validateTypedData({
        primaryType: 'Mail',
        types: { Mail: [{ name: 'contents', type: 'string' }] },
        // @ts-expect-error
        message: { contents },
      })

    expect(validate('')).toBeUndefined()
    expect(validate('5')).toBeUndefined()
    expect(() => validate(5)).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStringValueError: Expected a string, got number \`5\`.

      Version: viem@x.y.z]
    `)
    expect(() => validate(5n)).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStringValueError: Expected a string, got bigint \`5n\`.

      Version: viem@x.y.z]
    `)
    expect(() => validate(true)).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStringValueError: Expected a string, got boolean \`true\`.

      Version: viem@x.y.z]
    `)
    expect(() => validate({})).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStringValueError: Expected a string, got object.

      Version: viem@x.y.z]
    `)
    expect(() => validate([1, 2])).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStringValueError: Expected a string, got array.

      Version: viem@x.y.z]
    `)
    expect(() =>
      validate(new Uint8Array([104, 105])),
    ).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStringValueError: Expected a string, got Uint8Array.

      Version: viem@x.y.z]
    `)
    expect(() => validate(() => 'a')).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStringValueError: Expected a string, got function.

      Version: viem@x.y.z]
    `)
    expect(() => validate(Symbol('a'))).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStringValueError: Expected a string, got symbol.

      Version: viem@x.y.z]
    `)

    const circular: Record<string, unknown> = {}
    circular.self = circular
    expect(() => validate(circular)).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStringValueError: Expected a string, got object.

      Version: viem@x.y.z]
    `)
  })

  test('string: non-string array element', () => {
    expect(() =>
      validateTypedData({
        primaryType: 'Mail',
        types: { Mail: [{ name: 'tags', type: 'string[]' }] },
        // @ts-expect-error
        message: { tags: ['a', 1] },
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [InvalidStringValueError: Expected a string, got number \`1\`.

      Version: viem@x.y.z]
    `)
  })

  test('string: missing or null value is left to the encoder', () => {
    expect(
      validateTypedData({
        primaryType: 'Mail',
        types: {
          Mail: [
            { name: 'a', type: 'string' },
            { name: 'b', type: 'string' },
          ],
        },
        // @ts-expect-error
        message: { b: null },
      }),
    ).toBeUndefined()
  })

  test('missing array and null struct array element: left to the encoder', () => {
    expect(
      validateTypedData({
        primaryType: 'Mail',
        types: {
          Mail: [
            { name: 'ids', type: 'uint256[2]' },
            { name: 'to', type: 'Person[]' },
          ],
          Person: [{ name: 'ids', type: 'uint256[2]' }],
        },
        // @ts-expect-error
        message: { to: [null] },
      }),
    ).toMatchInlineSnapshot('undefined')
  })

  test('EIP712Domain as primaryType', () => {
    validateTypedData({
      domain: {
        name: 'Ether!',
        version: '1',
        chainId: 1n,
        verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
      },
      primaryType: 'EIP712Domain',
      types: {
        EIP712Domain: [
          { name: 'name', type: 'string' },
          { name: 'version', type: 'string' },
          { name: 'chainId', type: 'uint256' },
          { name: 'verifyingContract', type: 'address' },
        ],
        Mail: [
          { name: 'from', type: 'Person' },
          { name: 'to', type: 'Person' },
          { name: 'contents', type: 'string' },
        ],
        Person: [
          { name: 'name', type: 'string' },
          { name: 'wallet', type: 'address' },
        ],
      },
    })
  })
})

describe('domainSeparator', () => {
  const FULL_DOMAIN = {
    name: 'example.metamask.io',
    version: '1',
    chainId: 1,
    verifyingContract: '0x0000000000000000000000000000000000000000',
    salt: pad(toHex(new Uint8Array([1, 2, 3])), { dir: 'right' }),
  } as const

  test('basic', () => {
    expect(domainSeparator({ domain: FULL_DOMAIN })).toMatchInlineSnapshot(
      '"0x62d1d3234124be639f11bfcb3c421b50cc645b88e2aca76f3a6ddf860a94e5b1"',
    )
  })

  test('partial', () => {
    expect(
      domainSeparator({
        domain: { ...FULL_DOMAIN, name: undefined, version: undefined },
      }),
    ).toMatchInlineSnapshot(
      '"0xce6c7b484f565618d511f23172572bdc509ec6d704587a8b328c7158903d4fa1"',
    )
  })

  test('empty', () => {
    expect(domainSeparator({ domain: {} })).toMatchInlineSnapshot(
      '"0x6192106f129ce05c9075d319c1fa6ea9b3ae37cbd0c1ef92e2be7137bb07baa1"',
    )
  })

  test('string chainId', () => {
    const domain = {
      name: 'Ether Mail',
      verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
    } as const
    expect(
      domainSeparator({ domain: { ...domain, chainId: 1 } }),
    ).toMatchInlineSnapshot(
      `"0xcbea6135f3930521627c49608c80b1e98ac5e9966ebf71d0d52f39fa5acc7a58"`,
    )
    expect(
      domainSeparator({ domain: { ...domain, chainId: '1' } as never }),
    ).toMatchInlineSnapshot(
      `"0xcbea6135f3930521627c49608c80b1e98ac5e9966ebf71d0d52f39fa5acc7a58"`,
    )
  })
})

describe('getTypesForEIP712Domain', () => {
  test('string chainId', () => {
    expect(
      getTypesForEIP712Domain({
        domain: { name: 'Ether Mail', chainId: '1' } as never,
      }),
    ).toMatchInlineSnapshot(`
      [
        {
          "name": "name",
          "type": "string",
        },
        {
          "name": "chainId",
          "type": "uint256",
        },
      ]
    `)
  })

  test('empty verifyingContract and salt', () => {
    expect(
      getTypesForEIP712Domain({
        domain: { salt: '', verifyingContract: '' } as never,
      }),
    ).toMatchInlineSnapshot(`
      [
        {
          "name": "verifyingContract",
          "type": "address",
        },
        {
          "name": "salt",
          "type": "bytes32",
        },
      ]
    `)
  })

  test('null and undefined fields are omitted', () => {
    expect(
      getTypesForEIP712Domain({
        domain: {
          chainId: undefined,
          name: null,
          salt: undefined,
          verifyingContract: null,
          version: undefined,
        } as never,
      }),
    ).toMatchInlineSnapshot(`[]`)
  })
})

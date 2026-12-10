import { expect, test } from 'vitest'

import { typedData } from '~test/constants.js'
import { pad } from '../data/pad.js'
import { hexToBytes } from '../encoding/toBytes.js'
import { toHex } from '../encoding/toHex.js'
import { hashStruct, hashTypedData } from './hashTypedData.js'

test('default', () => {
  expect(
    hashTypedData({
      ...typedData.basic,
      primaryType: 'Mail',
    }),
  ).toMatchInlineSnapshot(
    '"0x448f54762ef8ecccdc4d19bb7d467161383cd4b271617a8cee05c790eb745d74"',
  )
})

test('complex', () => {
  expect(
    hashTypedData({
      ...typedData.complex,
      primaryType: 'Mail',
    }),
  ).toMatchInlineSnapshot(
    '"0x9a74cb859ad30835ffb2da406423233c212cf6dd78e6c2c98b0c9289568954ae"',
  )
})

test('no domain', () => {
  expect(
    hashTypedData({
      ...typedData.complex,
      domain: undefined,
      primaryType: 'Mail',
    }),
  ).toMatchInlineSnapshot(
    '"0x14ed1dbbfecbe5de3919f7ea47daafdf3a29dfbb60dd88d85509f79773d503a5"',
  )
  expect(
    hashTypedData({
      ...typedData.complex,
      domain: {},
      primaryType: 'Mail',
    }),
  ).toMatchInlineSnapshot(
    '"0x14ed1dbbfecbe5de3919f7ea47daafdf3a29dfbb60dd88d85509f79773d503a5"',
  )
})

test('domain: empty name', () => {
  expect(
    hashTypedData({
      ...typedData.complex,
      domain: { name: '' },
      primaryType: 'Mail',
    }),
  ).toMatchInlineSnapshot(
    '"0xc3f4f9ebd774352940f60aebbc83fcee20d0b17eb42bd1b20c91a748001ecb53"',
  )
})

test('domain: empty version', () => {
  expect(
    hashTypedData({
      ...typedData.complex,
      domain: { name: 'Ether Mail', version: '' },
      primaryType: 'Mail',
    }),
  ).toMatchInlineSnapshot(
    '"0xa437e12ee2fd4391429d9714be617951b7e69fb61dc520ad6fb8230d03b7508c"',
  )
})

test('domain: bigint value for chainId', () => {
  expect(
    hashTypedData({
      ...typedData.complex,
      domain: {
        chainId:
          14018334920824264832118464179726739019961432051877733167310318607178n,
      },
      primaryType: 'Mail',
    }),
  ).toMatchInlineSnapshot(
    '"0xb7cb45cf19c056d355e5d807ba0eac8cd5b4a7193f7ed978f4f9339f76cdf4d9"',
  )
})

test('domain: string value for chainId', () => {
  const domain = {
    name: 'Ether Mail',
    verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC',
  } as const
  expect(
    hashTypedData({
      ...typedData.complex,
      domain: { ...domain, chainId: '1' } as never,
      primaryType: 'Mail',
    }),
  ).toBe(
    hashTypedData({
      ...typedData.complex,
      domain: { ...domain, chainId: 1 },
      primaryType: 'Mail',
    }),
  )
})

test('minimal valid typed message', () => {
  const hash = hashTypedData({
    types: {
      EIP712Domain: [],
    },
    primaryType: 'EIP712Domain',
    domain: {},
  })

  expect(hash).toMatchInlineSnapshot(
    '"0x8d4a3f4082945b7879e2b55f181c31a77c8c0a464b70669458abbaaf99de4c38"',
  )
})

test('typed message with a domain separator that uses all fields.', () => {
  const hash = hashTypedData({
    types: {
      EIP712Domain: [
        {
          name: 'name',
          type: 'string',
        },
        {
          name: 'version',
          type: 'string',
        },
        {
          name: 'chainId',
          type: 'uint256',
        },
        {
          name: 'verifyingContract',
          type: 'address',
        },
        {
          name: 'salt',
          type: 'bytes32',
        },
      ],
    },
    primaryType: 'EIP712Domain',
    domain: {
      name: 'example.metamask.io',
      version: '1',
      chainId: 1n,
      verifyingContract: '0x0000000000000000000000000000000000000000',
      salt: pad(toHex(new Uint8Array([1, 2, 3])), { dir: 'right' }),
    },
  })

  expect(hash).toMatchInlineSnapshot(
    '"0x54ffed5209a17ac210ef3823740b3852ee9cd518b84ee39f0a3fa7f2f9b4205b"',
  )
})

test('typed message with only custom domain separator fields', () => {
  const hash = hashTypedData({
    types: {
      EIP712Domain: [
        {
          name: 'customName',
          type: 'string',
        },
        {
          name: 'customVersion',
          type: 'string',
        },
        {
          name: 'customChainId',
          type: 'uint256',
        },
        {
          name: 'customVerifyingContract',
          type: 'address',
        },
        {
          name: 'customSalt',
          type: 'bytes32',
        },
        {
          name: 'extraField',
          type: 'string',
        },
      ],
    },
    primaryType: 'EIP712Domain',
    domain: {
      customName: 'example.metamask.io',
      customVersion: '1',
      customChainId: 1n,
      customVerifyingContract: '0x0000000000000000000000000000000000000000',
      customSalt: pad(toHex(new Uint8Array([1, 2, 3])), { dir: 'right' }),
      extraField: 'stuff',
    },
  })

  expect(hash).toMatchInlineSnapshot(
    '"0x3efa3ef0305f56ba5bba62000500e29fe82c5314bca2f958c64e31b2498560f8"',
  )
})

test('typed message with data', () => {
  const hash = hashTypedData({
    types: {
      EIP712Domain: [
        {
          name: 'name',
          type: 'string',
        },
        {
          name: 'version',
          type: 'string',
        },
        {
          name: 'chainId',
          type: 'uint256',
        },
        {
          name: 'verifyingContract',
          type: 'address',
        },
        {
          name: 'salt',
          type: 'bytes32',
        },
      ],
      Message: [{ name: 'data', type: 'string' }],
    },
    primaryType: 'Message',
    domain: {
      name: 'example.metamask.io',
      version: '1',
      chainId: 1n,
      verifyingContract: '0x0000000000000000000000000000000000000000',
      salt: pad(toHex(new Uint8Array([1, 2, 3])), { dir: 'right' }),
    },
    message: {
      data: 'Hello!',
    },
  })

  expect(hash).toMatchInlineSnapshot(
    '"0xd2669f23b7849020ad41bcbff5b51372793f91320e0f901641945568ed7322be"',
  )
})

test('wrong domain value', () => {
  expect(() =>
    hashTypedData({
      ...typedData.complex,
      domain: 'wrong' as unknown as Record<string, unknown>,
      primaryType: 'Mail',
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidDomainError: Invalid domain ""wrong"".

    Must be a valid EIP-712 domain.

    Version: viem@x.y.z]
  `)
})

test('invalid integer alias', () => {
  expect(() =>
    hashTypedData({
      types: {
        Message: [{ name: 'amount', type: 'uint' }],
      },
      primaryType: 'Message',
      message: { amount: 1n },
    } as any),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidTypedDataTypeError: Type "uint" is not a valid EIP-712 type.

    Use "uint256" instead.

    Version: viem@x.y.z]
  `)
})

test('invalid integer width', () => {
  expect(() =>
    hashTypedData({
      types: {
        Message: [{ name: 'amount', type: 'uint7' }],
      },
      primaryType: 'Message',
      message: { amount: 1000n },
    } as any),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidTypedDataTypeError: Type "uint7" is not a valid EIP-712 type.

    Version: viem@x.y.z]
  `)
})

test('invalid bytes width', () => {
  expect(() =>
    hashTypedData({
      types: {
        Message: [{ name: 'data', type: 'bytes0' }],
      },
      primaryType: 'Message',
      message: { data: '0x' },
    } as any),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidTypedDataTypeError: Type "bytes0" is not a valid EIP-712 type.

    Version: viem@x.y.z]
  `)
})

test('invalid type in array element struct', () => {
  expect(() =>
    hashTypedData({
      types: {
        Mail: [{ name: 'to', type: 'Person[]' }],
        Person: [{ name: 'x', type: 'uint7' }],
      },
      primaryType: 'Mail',
      message: { to: [{ x: 1n }] },
    } as any),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidTypedDataTypeError: Type "uint7" is not a valid EIP-712 type.

    Version: viem@x.y.z]
  `)
})

test('https://github.com/wevm/viem/issues/2888', () => {
  expect(() =>
    hashTypedData({
      domain: { name: 'Domain' },
      types: {
        Message: [{ name: 'contents', type: 'bytes32' }],
        bytes32: [],
        address: [],
      },
      primaryType: 'Message',
      message: {
        contents:
          '0x1111111111111111111111111111111111111111111111111111111111111111',
      },
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidStructTypeError: Struct type "bytes32" is invalid.

    Struct type must contain only letters, digits, "_", "$" and ":", and must not be a Solidity type.

    Version: viem@x.y.z]
  `)
})

test('struct type: prefixed by a Solidity type', () => {
  expect(
    hashTypedData({
      domain: { name: 'Domain' },
      types: {
        Message: [{ name: 'intent', type: 'intent' }],
        intent: [{ name: 'amount', type: 'uint256' }],
      },
      primaryType: 'Message',
      message: { intent: { amount: 1n } },
    }),
  ).toMatchInlineSnapshot(
    `"0xcbeb995e95e87817f47e51736d0e5825644055cbcad196c2b26449ad78fd87ee"`,
  )
})

test('struct type: with $', () => {
  expect(
    hashTypedData({
      domain: { name: 'Domain' },
      types: {
        Message: [{ name: 'order', type: 'Order$1' }],
        Order$1: [{ name: 'amount', type: 'uint256' }],
      },
      primaryType: 'Message',
      message: { order: { amount: 1n } },
    }),
  ).toMatchInlineSnapshot(
    `"0x97a137d1f96a18c6a214fd8e7b991ed7309ff25f223b68aa63a4670f9838a94a"`,
  )
})

test('struct type: with colon', () => {
  expect(
    hashTypedData({
      domain: { name: 'Domain' },
      types: {
        'Order:1': [{ name: 'amount', type: 'uint256' }],
      },
      primaryType: 'Order:1',
      message: { amount: 1n },
    }),
  ).toMatchInlineSnapshot(
    `"0x3465390e0ea754dae581e653862bc7f8b71258ad85150e27ad18d87dd63fe6ab"`,
  )
})

test('struct types repeated in arrays and recursively', () => {
  // Expected value from ox `TypedData.getSignPayload`.
  expect(
    hashTypedData({
      domain: { name: 'Grid', chainId: 1 },
      types: {
        Grid: [
          { name: 'rows', type: 'Row[]' },
          { name: 'owner', type: 'Person' },
          { name: 'cells', type: 'Cell[2][]' },
        ],
        Row: [
          { name: 'cells', type: 'Cell[]' },
          { name: 'author', type: 'Person' },
        ],
        Cell: [
          { name: 'x', type: 'int8' },
          { name: 'owner', type: 'Person' },
        ],
        Person: [
          { name: 'name', type: 'string' },
          { name: 'friends', type: 'Person[]' },
        ],
      },
      primaryType: 'Grid',
      message: {
        rows: [
          {
            cells: [
              { x: 1, owner: { name: 'a', friends: [] } },
              {
                x: -1,
                owner: { name: 'b', friends: [{ name: 'c', friends: [] }] },
              },
            ],
            author: { name: 'd', friends: [] },
          },
          {
            cells: [],
            author: {
              name: 'e',
              friends: [{ name: 'f', friends: [{ name: 'g', friends: [] }] }],
            },
          },
        ],
        owner: { name: 'h', friends: [] },
        cells: [
          [
            { x: 2, owner: { name: 'i', friends: [] } },
            { x: 3, owner: { name: 'j', friends: [] } },
          ],
        ],
      },
    } as any),
  ).toMatchInlineSnapshot(
    `"0x8619c904622aeacace1d4f09f05d86a23b9750cac4a00ea3ac808edb149cb789"`,
  )
})

test('struct type: array of a Solidity type', () => {
  expect(() =>
    hashTypedData({
      domain: { name: 'Domain' },
      types: {
        Message: [{ name: 'amounts', type: 'uint256[]' }],
        'uint256[]': [{ name: 'amount', type: 'uint256' }],
      },
      primaryType: 'Message',
      message: { amounts: { amount: 1n } },
    } as any),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidStructTypeError: Struct type "uint256[]" is invalid.

    Struct type must contain only letters, digits, "_", "$" and ":", and must not be a Solidity type.

    Version: viem@x.y.z]
  `)
})

test('https://github.com/wevm/viem/issues/4095', () => {
  const result = hashStruct({
    types: {
      Message: [{ name: 'contents', type: 'bytes' }],
    },
    primaryType: 'Message',
    data: {
      contents: '0xdeadbeeff',
    },
  })
  expect(result).toMatchInlineSnapshot(
    `"0x46dd2e1229a8617009031214110e540f749edbfd29f5435eee7df065b96b6d6f"`,
  )

  const result2 = hashStruct({
    types: {
      Message: [{ name: 'contents', type: 'bytes' }],
    },
    primaryType: 'Message',
    data: {
      contents: '0xdeadbeeff',
    },
  })
  expect(result2).toEqual(result)

  const result3 = hashStruct({
    types: {
      Message: [{ name: 'contents', type: 'bytes' }],
    },
    primaryType: 'Message',
    data: {
      // @ts-expect-error
      contents: hexToBytes('0xdeadbeeff'),
    },
  })
  expect(result3).toEqual(result)
})

test('fixed-length array: wrong number of elements', () => {
  const hash = (values: readonly bigint[]) =>
    hashTypedData({
      types: {
        Message: [{ name: 'values', type: 'uint256[2]' }],
      },
      primaryType: 'Message',
      message: { values } as never,
    })

  expect(hash([1n, 2n])).toMatchInlineSnapshot(
    `"0x042fde620bf72b76fa3d3f96f6c805a9306cd4c459af3c01ad1a0b08be628685"`,
  )
  expect(() => hash([1n, 2n, 3n])).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingArrayLengthMismatchError: ABI encoding array length mismatch for type uint256[2].
    Expected length: 2
    Given length: 3

    Version: viem@x.y.z]
  `)
  expect(() => hash([1n])).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingArrayLengthMismatchError: ABI encoding array length mismatch for type uint256[2].
    Expected length: 2
    Given length: 1

    Version: viem@x.y.z]
  `)
})

test('fixed-length array: wrong number of elements in an inner dimension', () => {
  expect(() =>
    hashTypedData({
      types: {
        Message: [{ name: 'values', type: 'uint256[2][]' }],
      },
      primaryType: 'Message',
      // @ts-expect-error
      message: { values: [[1n, 2n], [3n]] },
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingArrayLengthMismatchError: ABI encoding array length mismatch for type uint256[2].
    Expected length: 2
    Given length: 1

    Version: viem@x.y.z]
  `)
})

test('fixed-length array: wrong number of structs', () => {
  expect(() =>
    hashTypedData({
      types: {
        Mail: [{ name: 'to', type: 'Person[1]' }],
        Person: [{ name: 'name', type: 'string' }],
      },
      primaryType: 'Mail',
      // @ts-expect-error
      message: { to: [{ name: 'Bob' }, { name: 'Alice' }] },
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEncodingArrayLengthMismatchError: ABI encoding array length mismatch for type Person[1].
    Expected length: 1
    Given length: 2

    Version: viem@x.y.z]
  `)
})

test('behavior: long run of array suffixes', { timeout: 5_000 }, () => {
  expect(() =>
    hashStruct({
      // @ts-expect-error
      data: { a: 1 },
      primaryType: 'Foo',
      types: { Foo: [{ name: 'a', type: `${'[]'.repeat(50_000)}x` }] },
    }),
  ).toThrow('is not a valid encoding type')
})

test('string: non-string value', () => {
  expect(() =>
    hashTypedData({
      types: { Mail: [{ name: 'contents', type: 'string' }] },
      primaryType: 'Mail',
      // @ts-expect-error
      message: { contents: 5 },
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidStringValueError: Expected a string, got number \`5\`.

    Version: viem@x.y.z]
  `)
})

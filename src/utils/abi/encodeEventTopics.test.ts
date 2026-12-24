import { parseAbi } from 'viem'
import { expect, test } from 'vitest'

import { encodeEventTopics } from './encodeEventTopics.js'

test('Transfer()', () => {
  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: [],
          name: 'Transfer',
          type: 'event',
        },
      ],
      eventName: 'Transfer',
    }),
  ).toEqual([
    '0x406dade31f7ae4b5dbc276258c28dde5ae6d5c2773c5745802c493a2360e55e0',
  ])
  expect(
    encodeEventTopics({
      abi: [
        {
          name: 'Transfer',
          type: 'event',
        },
      ],
      eventName: 'Transfer',
    }),
  ).toEqual([
    '0x406dade31f7ae4b5dbc276258c28dde5ae6d5c2773c5745802c493a2360e55e0',
  ])
})

test('no args: Transfer(address,address,uint256)', () => {
  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              name: 'from',
              type: 'address',
            },
            {
              indexed: true,
              name: 'to',
              type: 'address',
            },
            {
              indexed: false,
              name: 'tokenId',
              type: 'uint256',
            },
          ],
          name: 'Transfer',
          type: 'event',
        },
      ],
      eventName: 'Transfer',
    }),
  ).toEqual([
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
  ])

  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              name: 'from',
              type: 'address',
            },
            {
              indexed: true,
              name: 'to',
              type: 'address',
            },
            {
              indexed: false,
              name: 'tokenId',
              type: 'uint256',
            },
          ],
          name: 'Transfer',
          type: 'event',
        },
      ],
      eventName: 'Transfer',
      args: {},
    }),
  ).toEqual([
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
  ])

  expect(
    encodeEventTopics({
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
      eventName: 'Transfer',
      args: [],
    }),
  ).toEqual([
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
  ])
})

test('named args: Transfer(address,address,uint256)', () => {
  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              name: 'from',
              type: 'address',
            },
            {
              indexed: true,
              name: 'to',
              type: 'address',
            },
            {
              indexed: false,
              name: 'tokenId',
              type: 'uint256',
            },
          ],
          name: 'Transfer',
          type: 'event',
        },
      ],
      eventName: 'Transfer',
      args: {
        from: null,
        to: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
      },
    }),
  ).toEqual([
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    null,
    '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
  ])
})

test('named args: Transfer(address,address,uint256)', () => {
  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              name: 'from',
              type: 'address',
            },
            {
              indexed: true,
              name: 'to',
              type: 'address',
            },
            {
              indexed: false,
              name: 'tokenId',
              type: 'uint256',
            },
          ],
          name: 'Transfer',
          type: 'event',
        },
      ],
      eventName: 'Transfer',
      args: {
        from: null,
        to: [
          '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
          '0xc961145a54C96E3aE9bAA048c4F4D6b04C13916b',
        ],
      },
    }),
  ).toEqual([
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    null,
    [
      '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      '0x000000000000000000000000c961145a54c96e3ae9baa048c4f4d6b04c13916b',
    ],
  ])
})

test('unnamed args: Transfer(address,address,uint256)', () => {
  expect(
    encodeEventTopics({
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
      eventName: 'Transfer',
      args: [null, '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC'],
    }),
  ).toEqual([
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    null,
    '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
  ])
})

test('unnamed args: Transfer(address,address,uint256)', () => {
  expect(
    encodeEventTopics({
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
      eventName: 'Transfer',
      args: [
        null,
        [
          '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
          '0xc961145a54C96E3aE9bAA048c4F4D6b04C13916b',
        ],
      ],
    }),
  ).toEqual([
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    null,
    [
      '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      '0x000000000000000000000000c961145a54c96e3ae9baa048c4f4d6b04c13916b',
    ],
  ])
})

test('Foo(string)', () => {
  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              name: 'message',
              type: 'string',
            },
          ],
          name: 'Foo',
          type: 'event',
        },
      ],
      eventName: 'Foo',
      args: {
        message: 'hello',
      },
    }),
  ).toEqual([
    '0x9f0b7f1630bdb7d474466e2dfef0fb9dff65f7a50eec83935b68f77d0808f08a',
    '0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8',
  ])
})

test('Foo(string): hex-like value', () => {
  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              name: 'message',
              type: 'string',
            },
          ],
          name: 'Foo',
          type: 'event',
        },
      ],
      eventName: 'Foo',
      args: {
        message: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
      },
    }),
  ).toEqual([
    '0x9f0b7f1630bdb7d474466e2dfef0fb9dff65f7a50eec83935b68f77d0808f08a',
    '0x1e1424ab9612aff0e8fd41ee0d78f525ad6963610bd017d18f96d2a37cdf402a',
  ])
})

test('Foo(bytes)', () => {
  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              name: 'data',
              type: 'bytes',
            },
          ],
          name: 'Foo',
          type: 'event',
        },
      ],
      eventName: 'Foo',
      args: {
        data: '0x1234',
      },
    }),
  ).toEqual([
    '0xefc9afd358f1472682cf8cc82e1d3ae36be2538ed858a4a604119399d6f22b48',
    '0x56570de287d73cd1cb6092bb8fdee6173974955fdef345ae579ee9f475ea7432',
  ])
})

test('Foo((uint,string))', () => {
  expect(() =>
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              components: [
                {
                  name: 'a',
                  type: 'uint256',
                },
                {
                  name: 'b',
                  type: 'string',
                },
              ],
              indexed: true,
              name: 'x',
              type: 'tuple',
            },
          ],
          name: 'Bar',
          type: 'event',
        },
      ],
      eventName: 'Bar',
      args: {
        x: {
          a: 1n,
          b: 'hello',
        },
      },
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [FilterTypeNotSupportedError: Filter type "tuple" is not supported.

    Version: viem@x.y.z]
  `)
})

test('leading non-indexed args: Bar(string,string)', () => {
  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: false,
              name: 'title',
              type: 'string',
            },
            {
              indexed: true,
              name: 'message',
              type: 'string',
            },
          ],
          name: 'Bar',
          type: 'event',
        },
      ],
      eventName: 'Bar',
      args: {
        message: 'hello',
      },
    }),
  ).toEqual([
    '0xc4a51b4017224dc1cc4aff8acc6d8da6475dfcb9743bb821dc45c91454526cbd',
    '0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8',
  ])
})

test('inferred eventName', () => {
  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              name: 'from',
              type: 'address',
            },
            {
              indexed: true,
              name: 'to',
              type: 'address',
            },
            {
              indexed: false,
              name: 'tokenId',
              type: 'uint256',
            },
          ],
          name: 'Transfer',
          type: 'event',
        },
      ],
      args: {
        from: null,
        to: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
      },
    }),
  ).toEqual([
    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    null,
    '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
  ])
})

test("errors: event doesn't exist", () => {
  expect(() =>
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              name: 'message',
              type: 'string',
            },
          ],
          name: 'Foo',
          type: 'event',
        },
      ],
      // @ts-expect-error
      eventName: 'Bar',
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEventNotFoundError: Event "Bar" not found on ABI.
    Make sure you are using the correct ABI and that the event exists on it.

    Docs: https://viem.sh/docs/contract/encodeEventTopics
    Version: viem@x.y.z]
  `)
})

test('errors: abi item not an event', () => {
  expect(() =>
    // @ts-expect-error
    encodeEventTopics({
      abi: [
        {
          inputs: [
            {
              indexed: true,
              name: 'message',
              type: 'string',
            },
          ],
          name: 'Foo',
          type: 'function',
          outputs: [],
          stateMutability: 'pure',
        },
      ],
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [AbiEventNotFoundError: Event not found on ABI.
    Make sure you are using the correct ABI and that the event exists on it.

    Docs: https://viem.sh/docs/contract/encodeEventTopics
    Version: viem@x.y.z]
  `)
})

test("errors: event doesn't exist", () => {
  expect(
    encodeEventTopics({
      abi: [
        {
          inputs: undefined,
          name: 'Foo',
          type: 'event',
        },
      ],
      eventName: 'Foo',
      args: [],
    }),
  ).toMatchInlineSnapshot(`
    [
      "0xbfb4ebcfff8f360b39de1de85df1edc256d63337b743120bf6e2e2144b973d38",
    ]
  `)
})

test('https://github.com/wevm/viem/issues/3278', () => {
  const bugAbi = [
    {
      type: 'event',
      name: 'test',
      inputs: [
        {
          name: 'val',
          type: 'uint32',
          indexed: true,
          internalType: 'uint32',
        },
      ],
      anonymous: false,
    },
  ] as const

  expect(
    encodeEventTopics({
      abi: bugAbi,
      eventName: 'test',
      args: {
        val: 0, // change this to 1 and it works
      },
    }),
  ).toMatchInlineSnapshot(`
    [
      "0xe3cff634ef3ac1857ee74821b8b4103c803384af6152771eef3a2a92bdda6db6",
      "0x0000000000000000000000000000000000000000000000000000000000000000",
    ]
  `)
})

test('https://github.com/wevm/viem/issues/4461', () => {
  const anonymousAbi = [
    {
      name: 'RawEvent',
      type: 'event',
      anonymous: true,
      inputs: [
        { name: 'topic0', type: 'bytes32', indexed: true },
        { name: 'topic1', type: 'bytes32', indexed: true },
        { name: 'topic2', type: 'bytes32', indexed: true },
        { name: 'topic3', type: 'bytes32', indexed: true },
      ],
    },
  ] as const

  // no args: signature topic must not be prepended
  expect(encodeEventTopics({ abi: anonymousAbi })).toEqual([])

  // leading indexed arg
  expect(
    encodeEventTopics({
      abi: anonymousAbi,
      args: {
        topic0:
          '0x000000000000000000000000000000000000000000000000000000000000abcd',
      },
    }),
  ).toEqual([
    '0x000000000000000000000000000000000000000000000000000000000000abcd',
    null,
    null,
    null,
  ])

  // all indexed args
  expect(
    encodeEventTopics({
      abi: anonymousAbi,
      args: {
        topic0:
          '0x0000000000000000000000000000000000000000000000000000000000000000',
        topic1:
          '0x0000000000000000000000000000000000000000000000000000000000000001',
        topic2:
          '0x0000000000000000000000000000000000000000000000000000000000000002',
        topic3:
          '0x0000000000000000000000000000000000000000000000000000000000000003',
      },
    }),
  ).toEqual([
    '0x0000000000000000000000000000000000000000000000000000000000000000',
    '0x0000000000000000000000000000000000000000000000000000000000000001',
    '0x0000000000000000000000000000000000000000000000000000000000000002',
    '0x0000000000000000000000000000000000000000000000000000000000000003',
  ])

  // unnamed args
  const anonymousAbiUnnamed = [
    {
      name: 'RawEvent',
      type: 'event',
      anonymous: true,
      inputs: [
        { type: 'bytes32', indexed: true },
        { type: 'bytes32', indexed: true },
        { type: 'bytes32', indexed: true },
        { type: 'bytes32', indexed: true },
      ],
    },
  ] as const

  expect(
    encodeEventTopics({
      abi: anonymousAbiUnnamed,
      args: [
        '0x000000000000000000000000000000000000000000000000000000000000abcd',
      ],
    }),
  ).toEqual([
    '0x000000000000000000000000000000000000000000000000000000000000abcd',
    null,
    null,
    null,
  ])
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
    encodeEventTopics({ abi, eventName: 'foo', args: { value: 42n } }),
  )

  expect(results).toMatchInlineSnapshot(`
    [
      [
        "0x2fbebd3821c4e005fbe0a9002cc1bd25dc266d788dba1dbcb39cc66a07e7b38b",
        "0x000000000000000000000000000000000000000000000000000000000000002a",
      ],
      [
        "0x2fbebd3821c4e005fbe0a9002cc1bd25dc266d788dba1dbcb39cc66a07e7b38b",
        "0x000000000000000000000000000000000000000000000000000000000000002a",
      ],
      [
        "0x2fbebd3821c4e005fbe0a9002cc1bd25dc266d788dba1dbcb39cc66a07e7b38b",
        "0x000000000000000000000000000000000000000000000000000000000000002a",
      ],
      [
        "0x2fbebd3821c4e005fbe0a9002cc1bd25dc266d788dba1dbcb39cc66a07e7b38b",
        "0x000000000000000000000000000000000000000000000000000000000000002a",
      ],
      [
        "0x2fbebd3821c4e005fbe0a9002cc1bd25dc266d788dba1dbcb39cc66a07e7b38b",
        "0x000000000000000000000000000000000000000000000000000000000000002a",
      ],
      [
        "0x2fbebd3821c4e005fbe0a9002cc1bd25dc266d788dba1dbcb39cc66a07e7b38b",
        "0x000000000000000000000000000000000000000000000000000000000000002a",
      ],
    ]
  `)
})

test('string validation: non-string indexed arguments', () => {
  const abi = parseAbi(['event Message(string indexed value)'])
  const values = [42, 42n, false, {}]

  const messages = values.map((value) => {
    try {
      return encodeEventTopics({
        abi,
        eventName: 'Message',
        args: { value: value as never },
      })[1]
    } catch (error) {
      return (error as Error).message.split('\n')[0]
    }
  })

  expect(messages).toMatchInlineSnapshot(`
    [
      "Invalid string value (type: number). Expected: \`string\`.",
      "Invalid string value (type: bigint). Expected: \`string\`.",
      "Invalid string value (type: boolean). Expected: \`string\`.",
      "Invalid string value (type: object). Expected: \`string\`.",
    ]
  `)
})

test('string validation: non-string alternative', () => {
  const abi = parseAbi(['event Message(string indexed value)'])

  expect(() =>
    encodeEventTopics({
      abi,
      eventName: 'Message',
      args: { value: ['hello', false] as never },
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Invalid string value (type: boolean). Expected: \`string\`.

    Version: viem@x.y.z]
  `)
})

test('string validation: valid alternatives and wildcards', () => {
  const abi = parseAbi(['event Message(string indexed value)'])

  expect(
    encodeEventTopics({
      abi,
      eventName: 'Message',
      args: { value: ['', 'hello', '0x1234'] },
    }).slice(1),
  ).toEqual([
    [
      '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470',
      '0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8',
      '0x1ac7d1b81b7ba1025b36ccb86723da6ee5a87259f1c2fd5abe69d3200b512ec8',
    ],
  ])

  for (const value of [null, undefined]) {
    expect(
      encodeEventTopics({
        abi,
        eventName: 'Message',
        args: { value },
      }).slice(1),
    ).toEqual([null])
  }
})

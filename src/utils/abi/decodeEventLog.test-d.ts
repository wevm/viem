import type { Abi, Address } from 'abitype'
import { expectTypeOf, test } from 'vitest'
import type { NormalizeType } from '~test/typeUtils.js'

import type { Hex } from '../../types/misc.js'
import { decodeEventLog } from './decodeEventLog.js'

test('named', async () => {
  const event = decodeEventLog({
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
            name: 'value',
            type: 'uint256',
          },
        ],
        name: 'Foo',
        type: 'event',
      },
    ],
    data: '0x0000000000000000000000000000000000000000000000000000000000000001',
    eventName: 'Transfer',
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    ],
  })

  expectTypeOf(event).toEqualTypeOf<{
    args: {
      from: Address
      to: Address
      tokenId: bigint
    }
    eventName: 'Transfer'
  }>()
})

test('named (strict = false)', async () => {
  const event = decodeEventLog({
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
            name: 'value',
            type: 'uint256',
          },
        ],
        name: 'Foo',
        type: 'event',
      },
    ],
    data: '0x0000000000000000000000000000000000000000000000000000000000000001',
    eventName: 'Transfer',
    strict: false,
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    ],
  })

  expectTypeOf<NormalizeType<typeof event>>().toEqualTypeOf<{
    args: {
      from?: Address
      to?: Address
      tokenId?: bigint
    }
    eventName: 'Transfer'
  }>()
})

test('unnamed', async () => {
  const event = decodeEventLog({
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
    data: '0x0000000000000000000000000000000000000000000000000000000000000001',
    eventName: 'Transfer',
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    ],
  })

  expectTypeOf(event).toEqualTypeOf<{
    args: readonly [`0x${string}`, `0x${string}`, bigint]
    eventName: 'Transfer'
  }>()
})

test('unnamed (strict = false)', async () => {
  const event = decodeEventLog({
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
    data: '0x0000000000000000000000000000000000000000000000000000000000000001',
    eventName: 'Transfer',
    strict: false,
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    ],
  })

  expectTypeOf(event).toEqualTypeOf<{
    args:
      | readonly []
      | readonly [`0x${string}`, `0x${string}`, bigint]
      | readonly [`0x${string}`, `0x${string}`]
      | readonly [`0x${string}`]
    eventName: 'Transfer'
  }>()
})

test('unknown eventName', async () => {
  const event = decodeEventLog({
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
            name: 'value',
            type: 'uint8',
          },
        ],
        name: 'Foo',
        type: 'event',
      },
    ],
    data: '0x0000000000000000000000000000000000000000000000000000000000000001',
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    ],
  })

  expectTypeOf(event).toEqualTypeOf<
    | {
        eventName: 'Transfer'
        args: {
          from: Address
          to: Address
          tokenId: bigint
        }
      }
    | {
        eventName: 'Foo'
        args: {
          from: Address
          to: Address
          value: number
        }
      }
  >()
})

test('unknown eventName (strict = false)', async () => {
  const event = decodeEventLog({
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
            name: 'value',
            type: 'uint256',
          },
        ],
        name: 'Foo',
        type: 'event',
      },
    ],
    data: '0x0000000000000000000000000000000000000000000000000000000000000001',
    strict: false,
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    ],
  })

  expectTypeOf<NormalizeType<typeof event>>().toEqualTypeOf<
    | {
        args: {
          from?: Address
          to?: Address
          tokenId?: bigint
        }
        eventName: 'Transfer'
      }
    | {
        args: {
          from?: Address
          to?: Address
          value?: bigint
        }
        eventName: 'Foo'
      }
  >()
})

test('no abi', async () => {
  const event = decodeEventLog({
    abi: [],
    data: '0x0000000000000000000000000000000000000000000000000000000000000001',
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    ],
  })

  expectTypeOf(event).toEqualTypeOf<{
    eventName: string
    args: readonly unknown[] | Record<string, unknown>
  }>()
})

test('defined inline', () => {
  const res = decodeEventLog({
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
    topics: [],
  })
  expectTypeOf(res).toEqualTypeOf<{
    eventName: 'Transfer'
    args: {
      from: `0x${string}`
      to: `0x${string}`
      tokenId: bigint
    }
  }>()
})

test('declared as Abi', () => {
  const res = decodeEventLog({
    abi: [] as Abi,
    eventName: 'Transfer',
    topics: [],
  })
  expectTypeOf(res).toEqualTypeOf<{
    args: readonly unknown[] | undefined
    eventName: 'Transfer'
  }>()
})

test('no const assertion', () => {
  const abi = [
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
  ]
  const res = decodeEventLog({
    abi,
    eventName: 'Transfer',
    topics: [],
  })
  expectTypeOf(res).toEqualTypeOf<{
    args: readonly unknown[] | undefined
    eventName: 'Transfer'
  }>()
})

test('anonymous event with one indexed argument', () => {
  const abi = [
    {
      anonymous: true,
      inputs: [{ indexed: true, name: 'id', type: 'uint256' }],
      name: 'Ping',
      type: 'event',
    },
  ] as const
  const topic =
    '0x000000000000000000000000000000000000000000000000000000000000002a'

  const event = decodeEventLog({ abi, topics: [topic] })
  const withData = decodeEventLog({ abi, data: '0x', topics: [topic] })
  const loose = decodeEventLog({ abi, strict: false, topics: [topic] })

  expectTypeOf(event.args).toEqualTypeOf<{ id: bigint }>()
  expectTypeOf(withData.args).toEqualTypeOf<{ id: bigint }>()
  expectTypeOf(loose.args).toEqualTypeOf<{ id?: bigint | undefined }>()
})

test('non-anonymous event with only a signature topic', () => {
  const event = decodeEventLog({
    abi: [{ inputs: [], name: 'Transfer', type: 'event' }],
    topics: [
      '0x406dade31f7ae4b5dbc276258c28dde5ae6d5c2773c5745802c493a2360e55e0',
    ],
  })
  expectTypeOf(event.args).toEqualTypeOf<undefined>()
})

test('anonymous event without arguments', () => {
  const abi = [
    { anonymous: true, inputs: [], name: 'Ping', type: 'event' },
  ] as const

  const event = decodeEventLog({ abi, topics: [] })
  const withData = decodeEventLog({ abi, data: '0x', topics: [] })
  const loose = decodeEventLog({ abi, strict: false, topics: [] })

  expectTypeOf(event.args).toEqualTypeOf<undefined>()
  expectTypeOf(withData.args).toEqualTypeOf<undefined>()
  expectTypeOf(loose.args).toEqualTypeOf<undefined>()
})

test('non-anonymous event without arguments with data', () => {
  const abi = [{ inputs: [], name: 'Transfer', type: 'event' }] as const
  const topics: [Hex, ...Hex[]] = [
    '0x406dade31f7ae4b5dbc276258c28dde5ae6d5c2773c5745802c493a2360e55e0',
  ]

  const event = decodeEventLog({ abi, data: '0x', topics })
  const loose = decodeEventLog({ abi, strict: false, topics })

  expectTypeOf(event.args).toEqualTypeOf<undefined>()
  expectTypeOf(loose.args).toEqualTypeOf<undefined>()
})

test('events with and without arguments', () => {
  const abi = [
    { anonymous: true, inputs: [], name: 'Ping', type: 'event' },
    {
      anonymous: true,
      inputs: [{ indexed: true, name: 'id', type: 'uint256' }],
      name: 'Pong',
      type: 'event',
    },
  ] as const

  const event = decodeEventLog({ abi, eventName: 'Ping', topics: [] })
  expectTypeOf(event.args).toEqualTypeOf<undefined>()

  const result = decodeEventLog({
    abi,
    topics: [],
  })
  if (result.eventName === 'Ping')
    expectTypeOf(result.args).toEqualTypeOf<undefined>()
  else expectTypeOf(result.args).toEqualTypeOf<{ id: bigint }>()
})

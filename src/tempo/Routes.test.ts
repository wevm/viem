import { describe, expect, test } from 'vitest'
import { encodeFunctionData } from '../utils/abi/encodeFunctionData.js'
import { hashTypedData } from '../utils/signature/hashTypedData.js'
import * as Abis from './Abis.js'
import * as Addresses from './Addresses.js'
import { Routes as TempoRoutes } from './index.js'
import * as Routes from './Routes.js'
import * as Scopes from './Scopes.js'

const escrow = '0x1234567890123456789012345678901234567890'
const other = '0x0000000000000000000000000000000000000002'

const order = {
  amountIn: 100_000_000n,
  amountOut: 99_500_000n,
  dstChainId: 4217,
  fillDeadline: 1767225600,
  filler: '0xF111111111111111111111111111111111111111',
  outToken: Addresses.ousd,
  payer: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
  recipient: '0xcafebabecafebabecafebabecafebabecafebabe',
  salt: '0x00000000000000000000000000000000000000000000000000000000000000aa',
  scheme: 'permit2',
  token: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
} as const satisfies Routes.Order

const options = {
  amount: order.amountIn,
  chainId: 8453,
  destinationChainId: order.dstChainId,
  destinationToken: order.outToken,
  escrow,
  filler: order.filler,
  minimumReceived: 99_000_000n,
  recipient: order.recipient,
  sender: order.payer,
  sourceToken: order.token,
} as const satisfies Routes.verify.Options

const tokenDomain = { name: 'USD Coin', version: '2' }

/** An order that fills ten minutes from now. */
function live(order_: Partial<Routes.Order> = {}): Routes.Order {
  const fillDeadline = Math.floor(Date.now() / 1000) + 600
  return { ...order, fillDeadline, ...order_ }
}

/** The typed data of an order, as a Routes action carries it. */
function action(
  order: Routes.Order,
  options: Partial<Routes.getTypedData.Options> = {},
): Routes.TypedDataAction {
  const typedData = Routes.getTypedData(order, {
    chainId: 8453,
    deadline: order.fillDeadline + 1800,
    escrow,
    ...(order.scheme === 'eip3009' ? { tokenDomain } : {}),
    ...options,
  })
  const json = JSON.parse(
    JSON.stringify(typedData, (_, value) =>
      typeof value === 'bigint' ? value.toString() : value,
    ),
  )
  return typedDataAction(
    {
      ...json,
      types: {
        ...json.types,
        EIP712Domain: [
          { name: 'name', type: 'string' },
          { name: 'chainId', type: 'uint256' },
          { name: 'verifyingContract', type: 'address' },
        ],
      },
    },
    order,
  )
}

/** An action as a Routes response carries it, with amounts as decimal strings. */
function typedDataAction(
  typedData: Routes.TypedData,
  order?: Routes.Order,
): Routes.TypedDataAction {
  return {
    ...(order
      ? {
          order: {
            ...order,
            amountIn: order.amountIn.toString(),
            amountOut: order.amountOut.toString(),
            dstChainId: order.dstChainId.toString(),
          },
        }
      : {}),
    type: 'evm:typedData',
    typedData,
  }
}

test('exports through tempo entrypoint', () => {
  expect(TempoRoutes.getOrderId(order)).toEqual(Routes.getOrderId(order))
})

describe('getOrderId', () => {
  test('permit2', () => {
    expect(Routes.getOrderId(order)).toMatchInlineSnapshot(
      `"0x413e1292a191303f7943de4102bbbd359e9ce578039dfdc98c00b3f69f953b33"`,
    )
  })

  test('eip3009', () => {
    expect(
      Routes.getOrderId({ ...order, scheme: 'eip3009' }),
    ).toMatchInlineSnapshot(
      `"0xb5f992b85f2c6bc40523a83918fdef9d7b024de7cd59e6ce2fbcd0225a089a7f"`,
    )
  })
})

describe('getTypedData', () => {
  test('permit2', () => {
    const typedData = Routes.getTypedData(order, {
      chainId: 8453,
      deadline: 1767227400,
      escrow,
    })

    expect(typedData).toMatchInlineSnapshot(`
      {
        "domain": {
          "chainId": 8453,
          "name": "Permit2",
          "verifyingContract": "0x000000000022D473030F116dDEE9F6B43aC78BA3",
        },
        "message": {
          "deadline": 1767227400n,
          "nonce": 29510007860530036737139365089952983627569752702328464545166901235255281531699n,
          "permitted": {
            "amount": 100000000n,
            "token": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
          },
          "spender": "0x1234567890123456789012345678901234567890",
          "witness": {
            "amountIn": 100000000n,
            "amountOut": 99500000n,
            "dstChainId": 4217n,
            "fillDeadline": 1767225600n,
            "filler": "0xf111111111111111111111111111111111111111",
            "outToken": "0x20c0000000000000000000006a37da5c996874be",
            "payer": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
            "recipient": "0xcafebabecafebabecafebabecafebabecafebabe",
            "salt": "0x00000000000000000000000000000000000000000000000000000000000000aa",
            "scheme": 0,
            "token": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
          },
        },
        "primaryType": "PermitWitnessTransferFrom",
        "types": {
          "PermitWitnessTransferFrom": [
            {
              "name": "permitted",
              "type": "TokenPermissions",
            },
            {
              "name": "spender",
              "type": "address",
            },
            {
              "name": "nonce",
              "type": "uint256",
            },
            {
              "name": "deadline",
              "type": "uint256",
            },
            {
              "name": "witness",
              "type": "RoutesOrder",
            },
          ],
          "RoutesOrder": [
            {
              "name": "payer",
              "type": "address",
            },
            {
              "name": "token",
              "type": "address",
            },
            {
              "name": "amountIn",
              "type": "uint256",
            },
            {
              "name": "dstChainId",
              "type": "uint256",
            },
            {
              "name": "recipient",
              "type": "address",
            },
            {
              "name": "outToken",
              "type": "address",
            },
            {
              "name": "amountOut",
              "type": "uint256",
            },
            {
              "name": "filler",
              "type": "address",
            },
            {
              "name": "fillDeadline",
              "type": "uint64",
            },
            {
              "name": "scheme",
              "type": "uint8",
            },
            {
              "name": "salt",
              "type": "bytes32",
            },
          ],
          "TokenPermissions": [
            {
              "name": "token",
              "type": "address",
            },
            {
              "name": "amount",
              "type": "uint256",
            },
          ],
        },
      }
    `)
    expect(hashTypedData(typedData as never)).toMatchInlineSnapshot(
      `"0xb130f48cafd27bd0eaf479c22b68c255820d38c8294b5254cb77160f2fde44b7"`,
    )
  })

  test('eip3009', () => {
    const typedData = Routes.getTypedData(
      { ...order, scheme: 'eip3009' },
      { chainId: 8453, deadline: 1767227400, escrow, tokenDomain },
    )

    expect(typedData).toMatchInlineSnapshot(`
      {
        "domain": {
          "chainId": 8453,
          "name": "USD Coin",
          "verifyingContract": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
          "version": "2",
        },
        "message": {
          "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonce": "0xb5f992b85f2c6bc40523a83918fdef9d7b024de7cd59e6ce2fbcd0225a089a7f",
          "to": "0x1234567890123456789012345678901234567890",
          "validAfter": 0n,
          "validBefore": 1767227400n,
          "value": 100000000n,
        },
        "primaryType": "ReceiveWithAuthorization",
        "types": {
          "ReceiveWithAuthorization": [
            {
              "name": "from",
              "type": "address",
            },
            {
              "name": "to",
              "type": "address",
            },
            {
              "name": "value",
              "type": "uint256",
            },
            {
              "name": "validAfter",
              "type": "uint256",
            },
            {
              "name": "validBefore",
              "type": "uint256",
            },
            {
              "name": "nonce",
              "type": "bytes32",
            },
          ],
        },
      }
    `)
    expect(hashTypedData(typedData as never)).toMatchInlineSnapshot(
      `"0x37bb9d23249aea517f496914ab61f889e10a227a97ea3976082ed504c6a9ece9"`,
    )
  })
})

describe('verify', () => {
  test('permit2', () => {
    const order = live()

    const verified = Routes.verify(action(order), options)

    expect(Routes.getOrderId(verified)).toEqual(Routes.getOrderId(order))
    expect(verified.amountOut).toEqual(order.amountOut)
  })

  test('eip3009', () => {
    const order = live({ scheme: 'eip3009' })

    expect(Routes.verify(action(order), options)).toEqual(order)
  })

  test('rejects an order of other terms', () => {
    const now = Math.floor(Date.now() / 1000)
    const cases = {
      amount: action(live({ amountIn: 100_000_001n })),
      deadlineFar: action(live({ fillDeadline: now + 3 * 60 * 60 })),
      deadlinePast: action(live({ fillDeadline: now - 1 })),
      deadlinePull: action(live(), { deadline: now + 600 + 8 * 24 * 60 * 60 }),
      destinationChainId: action(live({ dstChainId: 42431 })),
      destinationToken: action(live({ outToken: other })),
      filler: action(live({ filler: other })),
      minimumReceived: action(live({ amountOut: 98_999_999n })),
      recipient: action(live({ recipient: other })),
      sender: action(live({ payer: other })),
      sourceToken: action(live({ token: other })),
    }

    const reasons = Object.fromEntries(
      Object.entries(cases).map(([name, action]) => {
        try {
          Routes.verify(action, options)
          return [name, undefined]
        } catch (error) {
          return [name, (error as Routes.VerifyError).reason]
        }
      }),
    )

    expect(reasons).toMatchInlineSnapshot(`
      {
        "amount": "amount",
        "deadlineFar": "deadline",
        "deadlinePast": "deadline",
        "deadlinePull": "deadline",
        "destinationChainId": "destinationChainId",
        "destinationToken": "destinationToken",
        "filler": "filler",
        "minimumReceived": "minimumReceived",
        "recipient": "recipient",
        "sender": "sender",
        "sourceToken": "sourceToken",
      }
    `)
  })

  test('rejects typed data that is not the authorization of the order', () => {
    const order = live()
    const { typedData } = action(order)
    const eip3009 = live({ scheme: 'eip3009' })
    const { witness: _, ...message } = typedData.message
    const cases = {
      chainId: [action(order, { chainId: 1 }), {}],
      domain: [
        typedDataAction({
          ...typedData,
          domain: { ...typedData.domain, name: 'Permit3' },
        }),
        {},
      ],
      eip3009Recipient: [
        { ...action(eip3009), order: { ...eip3009, recipient: other } },
        {},
      ],
      eip3009WithoutOrder: [typedDataAction(action(eip3009).typedData), {}],
      escrow: [action(order, { escrow: other }), {}],
      extraField: [
        typedDataAction({
          ...typedData,
          message: { ...typedData.message, extra: '1' },
        }),
        {},
      ],
      nonce: [
        typedDataAction({
          ...typedData,
          message: { ...typedData.message, nonce: '1' },
        }),
        {},
      ],
      primaryType: [
        typedDataAction({ ...typedData, primaryType: 'Permit' }),
        {},
      ],
      types: [
        typedDataAction({
          ...typedData,
          types: {
            ...typedData.types,
            TokenPermissions: [{ name: 'token', type: 'address' }],
          },
        }),
        {},
      ],
      witness: [typedDataAction({ ...typedData, message }), {}],
    } as const

    const reasons = Object.fromEntries(
      Object.entries(cases).map(([name, [action, extra]]) => {
        try {
          Routes.verify(action, { ...options, ...extra })
          return [name, undefined]
        } catch (error) {
          return [name, (error as Routes.VerifyError).reason]
        }
      }),
    )

    expect(reasons).toMatchInlineSnapshot(`
      {
        "chainId": "typedData",
        "domain": "typedData",
        "eip3009Recipient": "typedData",
        "eip3009WithoutOrder": "order",
        "escrow": "typedData",
        "extraField": "typedData",
        "nonce": "typedData",
        "primaryType": "typedData",
        "types": "typedData",
        "witness": "order",
      }
    `)
  })

  test('proofBudget', () => {
    const order = live()

    Routes.verify(action(order), { ...options, proofBudget: 1800 })
    expect(() =>
      Routes.verify(action(order), { ...options, proofBudget: 1801 }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Routes.VerifyError: Routes action was rejected.

      The order or its authorization lapses out of bounds.

      Version: viem@x.y.z]
    `)
  })

  test('rejects another action', () => {
    expect(() =>
      Routes.verify({ calls: [], type: 'evm:calls' } as never, options),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Routes.VerifyError: Routes action was rejected.

      The action is malformed or of another type.

      Version: viem@x.y.z]
    `)
  })

  test('error', () => {
    expect(() =>
      Routes.verify(action(live({ recipient: other })), options),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Routes.VerifyError: Routes action was rejected.

      The order pays another recipient.

      Version: viem@x.y.z]
    `)
  })
})

describe('assertCalls', () => {
  const bridge = '0x0000000000000000000000000000000000000b1d'
  const approve = encodeFunctionData({
    abi: Abis.tip20,
    args: [bridge, order.amountIn],
    functionName: 'approve',
  })
  const deposit = '0xe3dec8fb'
  const options = {
    scopes: [
      Scopes.tip20(order.token).approve({ recipients: [bridge] }),
      Scopes.target(bridge).selector(deposit),
    ],
    sender: order.payer,
  } as const satisfies Routes.assertCalls.Options
  const calls = [
    { data: approve, to: order.token, value: '0x0' },
    { data: deposit, to: bridge, value: '0x0' },
  ]

  test('default', () => {
    Routes.assertCalls({ calls, type: 'evm:calls' }, options)
  })

  test('maxValue', () => {
    Routes.assertCalls(
      {
        calls: [calls[0]!, { ...calls[1]!, value: '0x64' }],
        type: 'evm:calls',
      },
      { ...options, maxValue: 100n },
    )
  })

  test('rejects', () => {
    const scopes = [
      ...options.scopes,
      Scopes.target(order.payer).any(),
      Scopes.target(Addresses.accountKeychain).any(),
      Scopes.target(Addresses.configurableAccount).any(),
    ]
    const cases = {
      account: [{ data: '0x', to: order.payer, value: '0x0' }],
      accountKeychain: [
        { data: '0x', to: Addresses.accountKeychain, value: '0x0' },
      ],
      configurableAccount: [
        { data: '0x', to: Addresses.configurableAccount, value: '0x0' },
      ],
      malformedData: [{ data: '0x0', to: bridge, value: '0x0' }],
      malformedTo: [{ data: deposit, to: 'bridge', value: '0x0' }],
      malformedValue: [{ data: deposit, to: bridge, value: '1' }],
      recipient: [
        {
          data: encodeFunctionData({
            abi: Abis.tip20,
            args: [other, order.amountIn],
            functionName: 'approve',
          }),
          to: order.token,
          value: '0x0',
        },
      ],
      selector: [{ data: '0xdeadbeef', to: bridge, value: '0x0' }],
      target: [{ data: deposit, to: other, value: '0x0' }],
      value: [calls[0]!, { ...calls[1]!, value: '0x1' }],
    }

    const reasons = Object.fromEntries(
      Object.entries(cases).map(([name, calls]) => {
        try {
          Routes.assertCalls(
            { calls, type: 'evm:calls' },
            { ...options, scopes },
          )
          return [name, undefined]
        } catch (error) {
          const { name: error_, reason } = error as
            | Routes.VerifyError
            | Scopes.CallNotAllowedError
          return [name, `${error_}: ${reason}`]
        }
      }),
    )

    expect(reasons).toMatchInlineSnapshot(`
      {
        "account": "Routes.VerifyError: account",
        "accountKeychain": "Routes.VerifyError: account",
        "configurableAccount": "Routes.VerifyError: account",
        "malformedData": "Routes.VerifyError: action",
        "malformedTo": "Routes.VerifyError: action",
        "malformedValue": "Routes.VerifyError: action",
        "recipient": "Scopes.CallNotAllowedError: recipient",
        "selector": "Scopes.CallNotAllowedError: selector",
        "target": "Scopes.CallNotAllowedError: target",
        "value": "Routes.VerifyError: value",
      }
    `)
  })

  test('rejects another action', () => {
    expect(() =>
      Routes.assertCalls(action(live()) as never, options),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Routes.VerifyError: Routes action was rejected.

      The action is malformed or of another type.

      Version: viem@x.y.z]
    `)
  })
})

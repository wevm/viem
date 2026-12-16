import type { KeyAuthorization } from 'ox/tempo'
import { describe, expect, expectTypeOf, test } from 'vitest'
import type { Hex } from '../types/misc.js'
import { encodeFunctionData } from '../utils/abi/encodeFunctionData.js'
import * as Abis from './Abis.js'
import * as Addresses from './Addresses.js'
import { Scopes as TempoScopes } from './index.js'
import * as Scopes from './Scopes.js'
import * as Selectors from './Selectors.js'
import type * as Transaction from './Transaction.js'

const pathUsd = '0x20c0000000000000000000000000000000000001'
const recipient = '0x0000000000000000000000000000000000000001'
const account = '0xcafebabecafebabecafebabecafebabecafebabe'
const other = '0x0000000000000000000000000000000000000002'

const transfer = (to: `0x${string}`) =>
  encodeFunctionData({
    abi: Abis.tip20,
    args: [to, 1n],
    functionName: 'transfer',
  })

describe('Scopes', () => {
  test('exports through tempo entrypoint', () => {
    expect(TempoScopes.tip20(pathUsd).transfer()).toEqual(
      Scopes.tip20(pathUsd).transfer(),
    )
  })

  test('target.any', () => {
    const scope = Scopes.target(pathUsd).any()
    expect(scope).toEqual({ address: pathUsd })
    expect(scope).toEqual({ address: pathUsd } satisfies KeyAuthorization.Scope)
  })

  test('target.selector', () => {
    const scope = Scopes.target(pathUsd).selector(Selectors.tip20.transfer)
    expect(scope).toEqual({
      address: pathUsd,
      selector: Selectors.tip20.transfer,
    })
  })

  test('target.selector with recipients', () => {
    const scope = Scopes.target(pathUsd).selector(Selectors.tip20.transfer, {
      recipients: [recipient],
    })
    expect(scope).toEqual({
      address: pathUsd,
      recipients: [recipient],
      selector: Selectors.tip20.transfer,
    })
  })

  test('tip20.transfer', () => {
    expect(Scopes.tip20(pathUsd).transfer()).toEqual({
      address: pathUsd,
      selector: Selectors.tip20.transfer,
    })
  })

  test('tip20.transfer with recipients', () => {
    expect(Scopes.tip20(pathUsd).transfer({ recipients: [recipient] })).toEqual(
      {
        address: pathUsd,
        recipients: [recipient],
        selector: Selectors.tip20.transfer,
      },
    )
  })

  test('tip20.approve', () => {
    expect(Scopes.tip20(pathUsd).approve()).toEqual({
      address: pathUsd,
      selector: Selectors.tip20.approve,
    })
  })

  test('tip20.transferWithMemo', () => {
    expect(Scopes.tip20(pathUsd).transferWithMemo()).toEqual({
      address: pathUsd,
      selector: Selectors.tip20.transferWithMemo,
    })
  })

  test('contract', () => {
    const scope = Scopes.contract(
      pathUsd,
      Selectors.stablecoinDex,
    ).swapExactAmountIn()
    expect(scope).toEqual({
      address: pathUsd,
      selector: Selectors.stablecoinDex.swapExactAmountIn,
    })
    expectTypeOf(scope.selector).toEqualTypeOf<
      typeof Selectors.stablecoinDex.swapExactAmountIn | undefined
    >()
  })

  test('contract with overloaded selectors', () => {
    const scope = Scopes.contract(
      pathUsd,
      Selectors.tip20Factory,
    ).createToken.selector(
      'createToken(string,string,string,address,address,bytes32,string)',
    )
    expect(scope).toEqual({
      address: pathUsd,
      selector:
        Selectors.tip20Factory.createToken[
          'createToken(string,string,string,address,address,bytes32,string)'
        ],
    })

    const bracketScope = Scopes.contract(
      pathUsd,
      Selectors.tip20Factory,
    ).createToken['createToken(string,string,string,address,address,bytes32)']()
    expect(bracketScope).toEqual({
      address: pathUsd,
      selector:
        Selectors.tip20Factory.createToken[
          'createToken(string,string,string,address,address,bytes32)'
        ],
    })
  })

  test('type: scope compatibility', () => {
    const transfer = Scopes.tip20(pathUsd).transfer()
    expectTypeOf(transfer).toMatchTypeOf<KeyAuthorization.Scope>()
    expectTypeOf(transfer.selector).toEqualTypeOf<
      typeof Selectors.tip20.transfer | undefined
    >()
    expectTypeOf(transfer.selector).toMatchTypeOf<Hex | undefined>()

    const raw = [
      { address: pathUsd, selector: Selectors.tip20.transfer },
      Scopes.tip20(pathUsd).transfer(),
      Scopes.target(pathUsd).selector(Selectors.tip20.approve),
      Scopes.contract(pathUsd, Selectors.stablecoinDex).swapExactAmountOut(),
      Scopes.target(pathUsd).any(),
    ] satisfies KeyAuthorization.Scope[]
    expect(raw).toHaveLength(5)
  })
})

describe('assertCalls', () => {
  test('target scope allows any selector', () => {
    Scopes.assertCalls(
      [{ to: pathUsd }, { data: transfer(recipient), to: pathUsd, value: 0n }],
      { scopes: [Scopes.target(pathUsd).any()] },
    )
  })

  test('selector scope', () => {
    Scopes.assertCalls(
      [
        {
          data: transfer(recipient),
          to: `0x${pathUsd.slice(2).toUpperCase()}`,
        },
      ],
      { scopes: [Scopes.tip20(pathUsd).transfer()] },
    )
  })

  test('selector scope with signature', () => {
    Scopes.assertCalls([{ data: transfer(recipient), to: pathUsd }], {
      scopes: [{ address: pathUsd, selector: 'transfer(address,uint256)' }],
    })
  })

  test('recipient scope', () => {
    Scopes.assertCalls(
      [
        { data: transfer(recipient), to: pathUsd },
        { data: transfer(other), to: pathUsd },
      ],
      {
        scopes: [
          Scopes.tip20(pathUsd).transfer({ recipients: [other, recipient] }),
        ],
      },
    )
  })

  test('multiple selector scopes on one target', () => {
    Scopes.assertCalls(
      [
        { data: transfer(other), to: pathUsd },
        {
          data: encodeFunctionData({
            abi: Abis.tip20,
            args: [recipient, 1n],
            functionName: 'approve',
          }),
          to: pathUsd,
        },
      ],
      {
        scopes: [
          Scopes.tip20(pathUsd).transfer(),
          Scopes.tip20(pathUsd).approve({ recipients: [recipient] }),
        ],
      },
    )
  })

  test('scoped account and precompile targets', () => {
    Scopes.assertCalls(
      [
        { to: account },
        { to: Addresses.accountKeychain },
        { to: Addresses.configurableAccount },
      ],
      {
        scopes: [
          Scopes.target(account).any(),
          Scopes.target(Addresses.accountKeychain).any(),
          Scopes.target(Addresses.configurableAccount).any(),
        ],
      },
    )
  })

  test('rejects', () => {
    const scopes = [
      Scopes.target(other).any(),
      Scopes.target(pathUsd).any(),
      Scopes.tip20(pathUsd).transfer({ recipients: [recipient] }),
    ]
    const cases = {
      create: { data: '0x6000' },
      value: { to: other, value: 1n },
      target: { to: recipient },
      selector: { data: '0x095ea7b3', to: pathUsd },
      selectorEmpty: { to: pathUsd },
      selectorShort: { data: '0xa9059c', to: pathUsd },
      recipient: { data: transfer(other), to: pathUsd },
      recipientDirty: {
        data: `0xa9059cbb01${recipient.slice(4).padStart(62, '0')}`,
        to: pathUsd,
      },
      recipientShort: { data: '0xa9059cbb', to: pathUsd },
    } as const satisfies Record<string, Scopes.Call>

    const reasons = Object.fromEntries(
      Object.entries(cases).map(([name, call]) => {
        try {
          Scopes.assertCalls([call], { scopes })
          return [name, undefined]
        } catch (error) {
          return [name, (error as Scopes.CallNotAllowedError).reason]
        }
      }),
    )

    expect(reasons).toMatchInlineSnapshot(`
      {
        "create": "create",
        "recipient": "recipient",
        "recipientDirty": "recipient",
        "recipientShort": "recipient",
        "selector": "selector",
        "selectorEmpty": "selector",
        "selectorShort": "selector",
        "target": "target",
        "value": "value",
      }
    `)
  })

  test('error', () => {
    expect(() =>
      Scopes.assertCalls(
        [
          { data: transfer(recipient), to: pathUsd },
          { data: transfer(other), to: pathUsd, value: 1n },
        ],
        { scopes: [Scopes.tip20(pathUsd).transfer()] },
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Scopes.CallNotAllowedError: Call 1 is not allowed.

      The call sends native value.
      To: 0x20c0000000000000000000000000000000000001
      Data: 0xa9059cbb00000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000001
      Value: 1

      Version: viem@x.y.z]
    `)
  })

  test('empty scopes reject every call', () => {
    expect(() =>
      Scopes.assertCalls([{ to: pathUsd }], { scopes: [] }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Scopes.CallNotAllowedError: Call 0 is not allowed.

      The target is not allowed by the call scopes.
      To: 0x20c0000000000000000000000000000000000001

      Version: viem@x.y.z]
    `)
  })
})

describe('assertTransaction', () => {
  const options: Scopes.assertTransaction.Options = {
    scopes: [Scopes.tip20(pathUsd).transfer()],
  }

  test('calls', () => {
    Scopes.assertTransaction(
      {
        authorizationList: [],
        calls: [{ data: transfer(recipient), to: pathUsd }],
        keyAuthorization: null,
      },
      options,
    )
  })

  test('single call', () => {
    Scopes.assertTransaction(
      { data: transfer(recipient), to: `tempox${pathUsd}` },
      options,
    )
  })

  test('type: transaction compatibility', () => {
    const check = (
      request: Transaction.TransactionRequestTempo,
      serializable: Transaction.TransactionSerializableTempo,
    ) => {
      Scopes.assertTransaction(request, options)
      Scopes.assertTransaction(serializable, options)
    }
    expectTypeOf(check).toBeFunction()
  })

  test('rejects', () => {
    const cases = {
      authorizationList: {
        authorizationList: [{}],
        calls: [{ data: transfer(recipient), to: pathUsd }],
      },
      keyAuthorization: {
        calls: [{ data: transfer(recipient), to: pathUsd }],
        keyAuthorization: {},
      },
      calls: { calls: [{ data: transfer(recipient), to: other }] },
      empty: {},
      singleCall: { data: transfer(recipient), to: other },
    } as const satisfies Record<string, Scopes.Transaction>

    const reasons = Object.fromEntries(
      Object.entries(cases).map(([name, transaction]) => {
        try {
          Scopes.assertTransaction(transaction, options)
          return [name, undefined]
        } catch (error) {
          const { name: error_, reason } = error as
            | Scopes.CallNotAllowedError
            | Scopes.TransactionNotAllowedError
          return [name, `${error_}: ${reason}`]
        }
      }),
    )

    expect(reasons).toMatchInlineSnapshot(`
      {
        "authorizationList": "Scopes.TransactionNotAllowedError: authorizationList",
        "calls": "Scopes.CallNotAllowedError: target",
        "empty": "Scopes.CallNotAllowedError: create",
        "keyAuthorization": "Scopes.TransactionNotAllowedError: keyAuthorization",
        "singleCall": "Scopes.CallNotAllowedError: target",
      }
    `)
  })

  test('error', () => {
    expect(() =>
      Scopes.assertTransaction({ authorizationList: [{}] }, options),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Scopes.TransactionNotAllowedError: Transaction is not allowed.

      The transaction carries an authorization list.

      Version: viem@x.y.z]
    `)
  })
})

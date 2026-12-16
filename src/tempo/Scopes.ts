import type { Address } from 'abitype'
import * as AbiItem from 'ox/AbiItem'
import * as OxAddress from 'ox/Address'
import * as Hex from 'ox/Hex'
import type { KeyAuthorization } from 'ox/tempo'
import { BaseError } from '../errors/base.js'
import * as Addresses from './Addresses.js'
import * as Selectors from './Selectors.js'

export type Call = {
  /** Calldata of the call. */
  data?: Hex.Hex | undefined
  /** Target of the call. Omitted for contract creation. */
  to?: Address | undefined
  /** Native value sent with the call. */
  value?: bigint | undefined
}

export type Selector = NonNullable<KeyAuthorization.Scope['selector']>

export type Options = {
  /** Recipient allowlist for selectors that support recipient restrictions. */
  recipients?: readonly Address[] | undefined
}

export type Scope<
  address extends Address = Address,
  selector extends Selector | undefined = Selector | undefined,
> = Omit<KeyAuthorization.Scope, 'address' | 'recipients' | 'selector'> & {
  address: address
  recipients?: readonly Address[] | undefined
  selector?: selector | undefined
}

export type Target<address extends Address = Address> = {
  /** Allows any selector on the target. */
  any: () => Scope<address, undefined>
  /** Allows calls matching the selector on the target. */
  selector: <selector extends Selector>(
    selector: selector,
    options?: Options | undefined,
  ) => Scope<address, selector>
}

export type SelectorMap = Record<string, Selector | Record<string, Selector>>

export type Contract<
  address extends Address = Address,
  selectors extends SelectorMap = SelectorMap,
> = Target<address> & {
  readonly [name in keyof selectors]: selectors[name] extends Selector
    ? (options?: Options | undefined) => Scope<address, selectors[name]>
    : selectors[name] extends Record<string, Selector>
      ? OverloadedSelector<address, selectors[name]>
      : never
}

export type OverloadedSelector<
  address extends Address = Address,
  selectors extends Record<string, Selector> = Record<string, Selector>,
> = {
  readonly [signature in keyof selectors]: (
    options?: Options | undefined,
  ) => Scope<address, selectors[signature]>
} & {
  selector: <signature extends keyof selectors>(
    signature: signature,
    options?: Options | undefined,
  ) => Scope<address, selectors[signature]>
}

export type Tip20<address extends Address = Address> = Contract<
  address,
  typeof Selectors.tip20
>

/**
 * Asserts that every call is allowed by the given call scopes.
 *
 * Calls are matched the same way the AccountKeychain matches them: by target,
 * then selector, then recipient (the first ABI `address` argument). Calls to
 * the account itself, to the AccountKeychain or ConfigurableAccount
 * precompiles, contract creations, and calls that send native value are
 * always rejected.
 *
 * @example
 * ```ts
 * import { Scopes } from 'viem/tempo'
 *
 * Scopes.assertCalls(calls, {
 *   account: '0xcafebabecafebabecafebabecafebabecafebabe',
 *   scopes: [Scopes.tip20('0x20c0000000000000000000000000000000000000').transfer()],
 * })
 * ```
 *
 * @param calls - Calls to check.
 * @param options - Options.
 *
 * @experimental
 */
export function assertCalls(
  calls: readonly Call[],
  options: assertCalls.Options,
): void {
  const { account, scopes } = options

  for (const [index, call] of calls.entries()) {
    const { data = '0x', to, value = 0n } = call
    const reject = (reason: CallNotAllowedError.Reason) =>
      new CallNotAllowedError({ call, index, reason })

    if (!to) throw reject('create')
    if (value > 0n) throw reject('value')
    if (OxAddress.isEqual(to, account)) throw reject('account')
    if (
      OxAddress.isEqual(to, Addresses.accountKeychain) ||
      OxAddress.isEqual(to, Addresses.configurableAccount)
    )
      throw reject('precompile')

    const targets = scopes.filter((scope) =>
      OxAddress.isEqual(scope.address, to),
    )
    if (targets.length === 0) throw reject('target')

    // A target with no selector rules allows any selector.
    const rules = targets.filter((scope) => scope.selector)
    if (rules.length === 0) continue

    const selector =
      Hex.size(data) >= 4 ? Hex.slice(data, 0, 4).toLowerCase() : undefined
    const selectors = rules.filter(
      (scope) => resolveSelector(scope.selector!) === selector,
    )
    if (selectors.length === 0) throw reject('selector')

    // A selector rule with no recipients allows any recipient.
    if (selectors.some((scope) => !scope.recipients?.length)) continue

    const recipient =
      Hex.size(data) >= 36 && BigInt(Hex.slice(data, 4, 16)) === 0n
        ? Hex.slice(data, 16, 36)
        : undefined
    if (
      !recipient ||
      !selectors.some((scope) =>
        scope.recipients?.some((address) =>
          OxAddress.isEqual(address, recipient),
        ),
      )
    )
      throw reject('recipient')
  }
}

export declare namespace assertCalls {
  type Options = {
    /** Account the calls are sent from. */
    account: Address
    /** Call scopes the calls must match. */
    scopes: readonly KeyAuthorization.Scope[]
  }

  type ErrorType = CallNotAllowedError
}

/**
 * Creates a call scope builder for an arbitrary target.
 *
 * @experimental
 */
export function target<address extends Address>(
  address: address,
): Target<address> {
  return {
    any: () => ({ address }),
    selector: (selector, options) => ({
      address,
      ...(options && 'recipients' in options
        ? { recipients: options.recipients }
        : {}),
      selector,
    }),
  }
}

/**
 * Creates a typed call scope builder from a selector map.
 *
 * @experimental
 */
export function contract<
  address extends Address,
  selectors extends SelectorMap,
>(address: address, selectors: selectors): Contract<address, selectors> {
  const target_ = target(address)
  const result: Record<string, unknown> = { ...target_ }

  for (const [name, selector] of Object.entries(selectors)) {
    if (typeof selector === 'string') {
      result[name] = (options?: Options | undefined) =>
        target_.selector(selector, options)
      continue
    }

    const overloads: Record<string, unknown> = {}
    for (const [signature, overloadSelector] of Object.entries(selector)) {
      overloads[signature] = (options?: Options | undefined) =>
        target_.selector(overloadSelector, options)
    }
    overloads.selector = (signature: string, options?: Options | undefined) =>
      target_.selector(selector[signature]!, options)
    result[name] = overloads
  }

  return result as Contract<address, selectors>
}

/**
 * Creates a call scope builder for a TIP-20 token.
 *
 * @experimental
 */
export function tip20<address extends Address>(
  address: address,
): Tip20<address> {
  return contract(address, Selectors.tip20)
}

function resolveSelector(selector: string) {
  if (selector.startsWith('0x')) return selector.toLowerCase()
  return AbiItem.getSelector(selector)
}

const reasons = {
  account: 'The call targets the account itself.',
  create: 'The call creates a contract.',
  precompile:
    'The call targets the AccountKeychain or ConfigurableAccount precompile.',
  recipient: 'The recipient is not allowed by the call scopes.',
  selector: 'The selector is not allowed by the call scopes.',
  target: 'The target is not allowed by the call scopes.',
  value: 'The call sends native value.',
} as const

/**
 * Thrown when a call is not allowed by the call scopes.
 *
 * @experimental
 */
export class CallNotAllowedError extends BaseError {
  /** Call that was rejected. */
  call: Call
  /** Index of the call. */
  index: number
  /** Why the call was rejected. */
  reason: CallNotAllowedError.Reason

  constructor(parameters: CallNotAllowedError.Parameters) {
    const { call, index, reason } = parameters
    super(`Call ${index} is not allowed.`, {
      metaMessages: [
        reasons[reason],
        ...(call.to ? [`To: ${call.to}`] : []),
        ...(call.data ? [`Data: ${call.data}`] : []),
        ...(call.value ? [`Value: ${call.value}`] : []),
      ],
      name: 'Scopes.CallNotAllowedError',
    })
    this.call = call
    this.index = index
    this.reason = reason
  }
}

export declare namespace CallNotAllowedError {
  type Parameters = {
    call: Call
    index: number
    reason: Reason
  }

  type Reason = keyof typeof reasons
}

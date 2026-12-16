import type { Address } from 'abitype'
import * as AbiItem from 'ox/AbiItem'
import * as Hex from 'ox/Hex'
import { type KeyAuthorization, TempoAddress } from 'ox/tempo'
import { BaseError } from '../errors/base.js'
import * as Selectors from './Selectors.js'

/** Call checked by {@link assertCalls}. */
export type Call = {
  /** Calldata of the call. */
  data?: Hex.Hex | undefined
  /** Target of the call. Omitted for contract creation. */
  to?: TempoAddress.Address | null | undefined
  /** Native value sent with the call. */
  value?: bigint | undefined
}

/** Transaction checked by {@link assertTransaction}. */
export type Transaction = Call & {
  /** Authorizations carried by the transaction. */
  authorizationList?: readonly unknown[] | undefined
  /** Calls of the transaction. */
  calls?: readonly Call[] | undefined
  /** Key authorization carried by the transaction. */
  keyAuthorization?: unknown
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
 * then selector, then recipient (the first argument). A target without
 * selector scopes allows any selector, and a selector without recipients
 * allows any recipient. Contract creations and calls that send native value
 * are always rejected, as the chain rejects them for scoped access keys.
 *
 * @example
 * ```ts
 * import { Scopes } from 'viem/tempo'
 *
 * Scopes.assertCalls(calls, {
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
  // Group the scopes as the AccountKeychain stores them: by target, then by
  // selector. A target without selectors allows any selector.
  const targets = new Map<
    string,
    Map<string, (readonly Address[] | undefined)[]>
  >()
  for (const { address, recipients, selector } of options.scopes) {
    const target = address.toLowerCase()
    const selectors = targets.get(target) ?? new Map()
    targets.set(target, selectors)
    if (!selector) continue
    const key = selector.startsWith('0x')
      ? selector.toLowerCase()
      : AbiItem.getSelector(selector)
    const rules = selectors.get(key) ?? []
    rules.push(recipients)
    selectors.set(key, rules)
  }

  for (const [index, call] of calls.entries()) {
    const { data = '0x', to, value = 0n } = call
    const reject = (reason: CallNotAllowedError.Reason) =>
      new CallNotAllowedError({ call, index, reason })

    if (!to) throw reject('create')
    if (value > 0n) throw reject('value')

    const selectors = targets.get(TempoAddress.resolve(to).toLowerCase())
    if (!selectors) throw reject('target')
    if (selectors.size === 0) continue

    const selector =
      Hex.size(data) >= 4 ? Hex.slice(data, 0, 4).toLowerCase() : undefined
    const rules = selector ? selectors.get(selector) : undefined
    if (!rules) throw reject('selector')

    // A selector without recipients allows any recipient.
    if (rules.some((recipients) => !recipients?.length)) continue

    // The recipient is the first 32-byte argument, which must be a
    // zero-padded address.
    const recipient =
      Hex.size(data) >= 36 && BigInt(Hex.slice(data, 4, 16)) === 0n
        ? Hex.slice(data, 16, 36).toLowerCase()
        : undefined
    if (
      !recipient ||
      !rules.some((recipients) =>
        recipients?.some((address) => address.toLowerCase() === recipient),
      )
    )
      throw reject('recipient')
  }
}

export declare namespace assertCalls {
  type Options = {
    /** Call scopes the calls must match. */
    scopes: readonly KeyAuthorization.Scope[]
  }

  type ErrorType = CallNotAllowedError
}

/**
 * Asserts that a transaction is allowed by the given call scopes.
 *
 * Checks the calls of the transaction with {@link assertCalls}, and rejects
 * a transaction that carries an authorization list or a key authorization.
 *
 * @example
 * ```ts
 * import { Scopes } from 'viem/tempo'
 *
 * Scopes.assertTransaction(request, {
 *   scopes: [Scopes.tip20('0x20c0000000000000000000000000000000000000').transfer()],
 * })
 * ```
 *
 * @param transaction - Transaction to check.
 * @param options - Options.
 *
 * @experimental
 */
export function assertTransaction(
  transaction: Transaction,
  options: assertTransaction.Options,
): void {
  const { authorizationList, calls, data, keyAuthorization, to, value } =
    transaction

  if (authorizationList?.length)
    throw new TransactionNotAllowedError({ reason: 'authorizationList' })
  if (keyAuthorization !== undefined && keyAuthorization !== null)
    throw new TransactionNotAllowedError({ reason: 'keyAuthorization' })

  assertCalls(calls?.length ? calls : [{ data, to, value }], options)
}

export declare namespace assertTransaction {
  type Options = assertCalls.Options

  type ErrorType = assertCalls.ErrorType | TransactionNotAllowedError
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

const reasons = {
  create: 'The call creates a contract.',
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

const transactionReasons = {
  authorizationList: 'The transaction carries an authorization list.',
  keyAuthorization: 'The transaction carries a key authorization.',
} as const

/**
 * Thrown when a transaction is not allowed.
 *
 * @experimental
 */
export class TransactionNotAllowedError extends BaseError {
  /** Why the transaction was rejected. */
  reason: TransactionNotAllowedError.Reason

  constructor(parameters: TransactionNotAllowedError.Parameters) {
    const { reason } = parameters
    super('Transaction is not allowed.', {
      metaMessages: [transactionReasons[reason]],
      name: 'Scopes.TransactionNotAllowedError',
    })
    this.reason = reason
  }
}

export declare namespace TransactionNotAllowedError {
  type Parameters = {
    reason: Reason
  }

  type Reason = keyof typeof transactionReasons
}

import type { Address } from 'abitype'
import { BaseError } from '../errors/base.js'
import type { Hex } from '../types/misc.js'
import { hashStruct } from '../utils/signature/hashTypedData.js'
import * as Addresses from './Addresses.js'
import * as Scopes from './Scopes.js'

/** Permit2, at the same address on every chain. */
export const permit2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3'

const routesOrder = [
  { name: 'payer', type: 'address' },
  { name: 'token', type: 'address' },
  { name: 'amountIn', type: 'uint256' },
  { name: 'dstChainId', type: 'uint256' },
  { name: 'recipient', type: 'address' },
  { name: 'outToken', type: 'address' },
  { name: 'amountOut', type: 'uint256' },
  { name: 'filler', type: 'address' },
  { name: 'fillDeadline', type: 'uint64' },
  { name: 'scheme', type: 'uint8' },
  { name: 'salt', type: 'bytes32' },
] as const

const types = {
  eip3009: {
    ReceiveWithAuthorization: [
      { name: 'from', type: 'address' },
      { name: 'to', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'validAfter', type: 'uint256' },
      { name: 'validBefore', type: 'uint256' },
      { name: 'nonce', type: 'bytes32' },
    ],
  },
  permit2: {
    PermitWitnessTransferFrom: [
      { name: 'permitted', type: 'TokenPermissions' },
      { name: 'spender', type: 'address' },
      { name: 'nonce', type: 'uint256' },
      { name: 'deadline', type: 'uint256' },
      { name: 'witness', type: 'RoutesOrder' },
    ],
    RoutesOrder: routesOrder,
    TokenPermissions: [
      { name: 'token', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
  },
} as const

const schemes = ['permit2', 'eip3009'] as const

/** Longest a fill deadline may be from now, in seconds. */
const maxFillWithin = 2 * 60 * 60

/** Longest an authorization may outlive its fill deadline, in seconds. */
const maxPullWindow = 7 * 24 * 60 * 60

/** What the payer signs to authorize an order. */
export type Scheme = (typeof schemes)[number]

/** Order a payer authorizes a Routes escrow to pull for. */
export type Order = {
  /** Amount pulled from the payer, in source token base units. */
  amountIn: bigint
  /** Amount the recipient is paid, in destination token base units. */
  amountOut: bigint
  /** Chain ID of the Tempo chain the recipient is paid on. */
  dstChainId: number
  /** Unix timestamp the fill must happen by. */
  fillDeadline: number
  /** Account that pays the recipient. */
  filler: Address
  /** Token the recipient is paid. */
  outToken: Address
  /** Account that signs, and that `amountIn` is pulled from. */
  payer: Address
  /** Account that is paid on Tempo. */
  recipient: Address
  /** Distinguishes otherwise equal orders. */
  salt: Hex
  /** What the payer signs. */
  scheme: Scheme
  /** Source token. */
  token: Address
}

/** Routes `evm:calls` action: calls the sender submits. */
export type CallsAction = {
  /** Calls in submission order. */
  calls: readonly {
    /** Calldata of the call. */
    data: string
    /** Target of the call. */
    to: string
    /** Native value sent with the call, as hex. */
    value: string
  }[]
  type: 'evm:calls'
}

/** Routes `evm:typedData` action: an order the sender authorizes. */
export type TypedDataAction = {
  /** Order the typed data authorizes. The typed data of an `eip3009` action names only its ID. */
  order?: Record<string, unknown> | undefined
  type: 'evm:typedData'
  /** Typed data the sender signs. */
  typedData: TypedData
}

/** EIP-712 typed data of a Routes `evm:typedData` action. */
export type TypedData = {
  /** EIP-712 domain. */
  domain: Record<string, unknown>
  /** Struct to sign. */
  message: Record<string, unknown>
  /** Type of `message`. */
  primaryType: string
  /** Struct types by name. */
  types: Record<string, readonly { name: string; type: string }[]>
}

/**
 * Computes the ID of an order: its EIP-712 struct hash, which is the nonce
 * of the authorization the payer signs.
 *
 * @example
 * ```ts
 * import { Routes } from 'viem/tempo'
 *
 * const orderId = Routes.getOrderId(order)
 * ```
 *
 * @param order - Order.
 * @returns The order ID.
 *
 * @experimental
 */
export function getOrderId(order: Order): Hex {
  return hashStruct({
    data: witness(order),
    primaryType: 'RoutesOrder',
    types: { RoutesOrder: routesOrder },
  })
}

/**
 * Builds the typed data the payer of an order signs: Permit2's
 * `PermitWitnessTransferFrom` with the order as witness, or the source
 * token's `ReceiveWithAuthorization`, each paying the escrow with the order
 * ID as nonce.
 *
 * @example
 * ```ts
 * import { Routes } from 'viem/tempo'
 *
 * const typedData = Routes.getTypedData(order, {
 *   chainId: 8453,
 *   deadline: 1767225600,
 *   escrow: '0x1234567890123456789012345678901234567890',
 * })
 * ```
 *
 * @param order - Order.
 * @param options - Options.
 * @returns The typed data.
 *
 * @experimental
 */
export function getTypedData(
  order: Order,
  options: getTypedData.Options,
): TypedData {
  const { chainId, deadline, escrow, tokenDomain } = options
  const orderId = getOrderId(order)

  if (order.scheme === 'eip3009')
    return {
      domain: {
        ...tokenDomain,
        chainId,
        verifyingContract: order.token,
      },
      message: {
        from: order.payer,
        to: escrow,
        value: order.amountIn,
        validAfter: 0n,
        validBefore: BigInt(deadline),
        nonce: orderId,
      },
      primaryType: 'ReceiveWithAuthorization',
      types: types.eip3009,
    }
  return {
    domain: { name: 'Permit2', chainId, verifyingContract: permit2 },
    message: {
      permitted: { token: order.token, amount: order.amountIn },
      spender: escrow,
      nonce: BigInt(orderId),
      deadline: BigInt(deadline),
      witness: witness(order),
    },
    primaryType: 'PermitWitnessTransferFrom',
    types: types.permit2,
  }
}

export declare namespace getTypedData {
  type Options = {
    /** Chain ID of the source chain. */
    chainId: number
    /** Unix timestamp the authorization lapses at. */
    deadline: number
    /** Escrow the payer authorizes. */
    escrow: Address
    /** EIP-712 domain of the source token. Required for `eip3009` orders. */
    tokenDomain?: { name: string; version: string } | undefined
  }
}

/**
 * Asserts that the calls of a Routes `evm:calls` action are allowed, before
 * the sender signs them.
 *
 * This is a call allowlist, not a verification of the transfer: every call
 * must match the given call scopes (target, selector, and the recipient of
 * a TIP-20 call), the calls must send no more native value than `maxValue`,
 * and no call may target the sender itself. Amounts and the other arguments
 * of a call, such as the destination recipient of a bridge deposit, are not
 * checked.
 *
 * Calls to the AccountKeychain and ConfigurableAccount precompiles are
 * rejected too. They exist on Tempo only, so this does nothing on another
 * source chain.
 *
 * @example
 * ```ts
 * import { Routes, Scopes } from 'viem/tempo'
 *
 * Routes.assertCalls(transfer.action, {
 *   scopes: [
 *     Scopes.tip20(token).approve({ recipients: [bridge] }),
 *     Scopes.target(bridge).selector('depositWithId(address,uint256,uint256)'),
 *   ],
 *   sender: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
 * })
 * ```
 *
 * @param action - Action of the transfer.
 * @param options - Options.
 *
 * @experimental
 */
export function assertCalls(
  action: CallsAction,
  options: assertCalls.Options,
): void {
  const { maxValue = 0n, scopes, sender } = options
  if (action.type !== 'evm:calls') throw new VerifyError({ reason: 'action' })

  let value = 0n
  for (const call of action.calls) {
    if (
      !/^0x[0-9a-fA-F]{40}$/.test(call.to) ||
      !/^0x([0-9a-fA-F]{2})*$/.test(call.data) ||
      !/^0x[0-9a-fA-F]+$/.test(call.value)
    )
      throw new VerifyError({ reason: 'action' })
    value += BigInt(call.value)
    if (
      [sender, Addresses.accountKeychain, Addresses.configurableAccount].some(
        (address) => isEqual(address, call.to),
      )
    )
      throw new VerifyError({ reason: 'account' })
  }
  if (value > maxValue) throw new VerifyError({ reason: 'value' })

  // Native value is bounded above, so the calls are matched without it.
  Scopes.assertCalls(
    action.calls.map(({ data, to }) => ({
      data: data as Hex,
      to: to as Address,
    })),
    { scopes },
  )
}

export declare namespace assertCalls {
  type Options = {
    /** Most native value the calls may send in total. Defaults to `0n`. */
    maxValue?: bigint | undefined
    /** Call scopes every call must match. */
    scopes: Scopes.assertCalls.Options['scopes']
    /** Account that signs the action. */
    sender: Address
  }

  type ErrorType = Scopes.assertCalls.ErrorType | VerifyError
}

/**
 * Verifies that a Routes `evm:typedData` action authorizes the transfer the
 * caller asked for, before the sender signs it. Throws unless it does.
 *
 * The typed data is rebuilt from the order and the given escrow, and must
 * match exactly. The order must name the caller's sender, tokens, amount,
 * destination chain, recipient and filler, pay at least `minimumReceived`,
 * and lapse within bounded times. An `eip3009` action must carry its order
 * as `order`, as its typed data names only the order ID.
 *
 * Pass the escrow and filler from your own configuration, not from the
 * response that carries the action.
 *
 * @example
 * ```ts
 * import { Routes } from 'viem/tempo'
 *
 * const order = Routes.verify(transfer.action, {
 *   amount: 100_000_000n,
 *   chainId: 8453,
 *   destinationChainId: 4217,
 *   destinationToken: '0x20c0000000000000000000006a37DA5C996874BE',
 *   escrow: '0x1234567890123456789012345678901234567890',
 *   filler: '0xF111111111111111111111111111111111111111',
 *   minimumReceived: 99_500_000n,
 *   recipient: '0xcafebabecafebabecafebabecafebabecafebabe',
 *   sender: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
 *   sourceToken: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
 * })
 * ```
 *
 * @param action - Action of the transfer.
 * @param options - The transfer the caller asked for.
 * @returns The verified order.
 *
 * @experimental
 */
export function verify(
  action: TypedDataAction,
  options: verify.Options,
): Order {
  if (action.type !== 'evm:typedData')
    throw new VerifyError({ reason: 'action' })
  const { typedData } = action
  const { chainId, escrow, proofBudget = 0 } = options
  const { domain, message, primaryType } = typedData

  const order = (() => {
    if (primaryType === 'PermitWitnessTransferFrom')
      return parse(message.witness, 'permit2')
    if (primaryType === 'ReceiveWithAuthorization')
      return parse(action.order, 'eip3009')
    throw new VerifyError({ reason: 'typedData' })
  })()
  if (!order) throw new VerifyError({ reason: 'order' })

  const deadline = Number(
    order.scheme === 'permit2' ? message.deadline : message.validBefore,
  )
  if (!Number.isSafeInteger(deadline))
    throw new VerifyError({ reason: 'typedData' })

  // An EIP-3009 authorization is signed in the token's own domain, whose
  // name and version only the chain knows. One signed under another name
  // or version is not valid for the token.
  const { name, version } = domain
  const expected = getTypedData(order, {
    chainId,
    deadline,
    escrow,
    ...(typeof name === 'string' && typeof version === 'string'
      ? { tokenDomain: { name, version } }
      : {}),
  })
  const { EIP712Domain: _, ...types_ } = typedData.types
  if (
    primaryType !== expected.primaryType ||
    normalize(types_) !== normalize(expected.types) ||
    normalize(domain) !== normalize(expected.domain) ||
    normalize(message) !== normalize(expected.message)
  )
    throw new VerifyError({ reason: 'typedData' })

  if (!isEqual(order.payer, options.sender))
    throw new VerifyError({ reason: 'sender' })
  if (!isEqual(order.token, options.sourceToken))
    throw new VerifyError({ reason: 'sourceToken' })
  if (order.amountIn !== options.amount)
    throw new VerifyError({ reason: 'amount' })
  if (order.dstChainId !== options.destinationChainId)
    throw new VerifyError({ reason: 'destinationChainId' })
  if (!isEqual(order.recipient, options.recipient))
    throw new VerifyError({ reason: 'recipient' })
  if (!isEqual(order.outToken, options.destinationToken))
    throw new VerifyError({ reason: 'destinationToken' })
  if (!isEqual(order.filler, options.filler))
    throw new VerifyError({ reason: 'filler' })
  if (order.amountOut === 0n || order.amountOut < options.minimumReceived)
    throw new VerifyError({ reason: 'minimumReceived' })

  const now = Math.floor(Date.now() / 1000)
  if (
    order.fillDeadline <= now ||
    order.fillDeadline > now + maxFillWithin ||
    deadline < order.fillDeadline + proofBudget ||
    deadline > order.fillDeadline + maxPullWindow
  )
    throw new VerifyError({ reason: 'deadline' })

  return order
}

export declare namespace verify {
  type Options = {
    /** Amount the sender pays, in source token base units. */
    amount: bigint
    /** Chain ID of the source chain. */
    chainId: number
    /** Chain ID of the Tempo chain the recipient is paid on. */
    destinationChainId: number
    /** Token the recipient is paid. */
    destinationToken: Address
    /** Escrow the sender authorizes on the source chain. */
    escrow: Address
    /** Account that pays the recipient. */
    filler: Address
    /** Lowest amount the recipient may be paid, in destination token base units. */
    minimumReceived: bigint
    /**
     * Seconds the authorization must outlive the fill deadline by: the proof
     * budget of the escrow, without which the order cannot settle. Defaults
     * to `0`.
     */
    proofBudget?: number | undefined
    /** Account that is paid on Tempo. */
    recipient: Address
    /** Account that signs the action. */
    sender: Address
    /** Source token. */
    sourceToken: Address
  }

  type ErrorType = VerifyError
}

function witness(order: Order) {
  const { amountIn, amountOut, dstChainId, fillDeadline, salt, scheme } = order
  // Lowercase, as an order from a response may carry addresses in any case.
  const address = (address: Address) => address.toLowerCase() as Address
  return {
    payer: address(order.payer),
    token: address(order.token),
    amountIn,
    dstChainId: BigInt(dstChainId),
    recipient: address(order.recipient),
    outToken: address(order.outToken),
    amountOut,
    filler: address(order.filler),
    fillDeadline: BigInt(fillDeadline),
    scheme: schemes.indexOf(scheme),
    salt,
  }
}

/** Reads an order as a Routes response carries it, with the scheme by number or name. */
function parse(value: unknown, scheme: Scheme): Order | undefined {
  try {
    const order = value as Record<string, string | number>
    const dstChainId = Number(order.dstChainId)
    const fillDeadline = Number(order.fillDeadline)
    if (
      (order.scheme !== scheme && order.scheme !== schemes.indexOf(scheme)) ||
      !Number.isSafeInteger(dstChainId) ||
      !Number.isSafeInteger(fillDeadline)
    )
      return undefined
    return {
      amountIn: BigInt(order.amountIn!),
      amountOut: BigInt(order.amountOut!),
      dstChainId,
      fillDeadline,
      filler: order.filler as Address,
      outToken: order.outToken as Address,
      payer: order.payer as Address,
      recipient: order.recipient as Address,
      salt: order.salt as Hex,
      scheme,
      token: order.token as Address,
    }
  } catch {
    return undefined
  }
}

function isEqual(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase()
}

/** Serializes a value with sorted keys, decimal numbers, and lowercase hex. */
function normalize(value: unknown): string {
  if (typeof value === 'bigint' || typeof value === 'number')
    return value.toString()
  if (typeof value === 'string') {
    if (/^0x[0-9a-fA-F]*$/.test(value)) return value.toLowerCase()
    if (/^\d+$/.test(value)) return value
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) return `[${value.map(normalize).join(',')}]`
  if (value && typeof value === 'object')
    return `{${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, value]) => `${key}:${normalize(value)}`)
      .join(',')}}`
  return String(value)
}

const reasons = {
  account:
    'A call targets the sender or a precompile that controls the account.',
  action: 'The action is malformed or of another type.',
  amount: 'The order pulls another amount.',
  deadline: 'The order or its authorization lapses out of bounds.',
  destinationChainId: 'The order pays on another chain.',
  destinationToken: 'The order pays another token.',
  filler: 'The order names another filler.',
  minimumReceived: 'The order pays less than the minimum.',
  order: 'The order of the action is missing.',
  recipient: 'The order pays another recipient.',
  sender: 'The order pulls from another account.',
  sourceToken: 'The order pulls another token.',
  typedData: 'The typed data is not the authorization of the order.',
  value: 'The calls send more native value than allowed.',
} as const

/**
 * Thrown when a Routes action is rejected.
 *
 * @experimental
 */
export class VerifyError extends BaseError {
  /** Why the action was rejected. */
  reason: VerifyError.Reason

  constructor(parameters: VerifyError.Parameters) {
    const { reason } = parameters
    super('Routes action was rejected.', {
      metaMessages: [reasons[reason]],
      name: 'Routes.VerifyError',
    })
    this.reason = reason
  }
}

export declare namespace VerifyError {
  type Parameters = {
    reason: Reason
  }

  type Reason = keyof typeof reasons
}

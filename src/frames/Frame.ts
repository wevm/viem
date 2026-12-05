import type { Address } from 'abitype'
import * as Frame_ox from 'ox/Frame'
import * as Hex_ox from 'ox/Hex'
import type * as TxEnvelopeEip8141 from 'ox/TxEnvelopeEip8141'
import type { Account } from '../accounts/types.js'
import type { Client } from '../clients/createClient.js'
import { BaseError, type BaseErrorType } from '../errors/base.js'
import type { ErrorType as ErrorType_ } from '../errors/utils.js'
import type { Frame as Frame_ } from '../types/frame.js'
import type { Hex } from '../types/misc.js'
import type { TransactionSerializableEIP8141 } from '../types/transaction.js'
import * as internal from './internal/transaction.js'

// biome-ignore lint/performance/noBarrelFile: public frame namespace
export { calls } from './calls.js'
export { expiry } from './expiry.js'
export { leanSphincs } from './leanSphincs.js'
export { verify } from './verify.js'

/** A protocol frame, preparation callback, or completed signed frame. */
export type Input<quantity = bigint> =
  | Frame_<quantity>
  | (quantity extends bigint ? Frame | Signed : never)

type Transaction = internal.Transaction

/**
 * A claim proved by a leading proof frame, with the callback that produces its proof.
 *
 * Verification code checks the claim `(verifier, key, message)` with `HASCLAIM`.
 */
export type Proof = {
  /** Commits the signing hash to the proof's digest. Requires `message`. */
  commit?: boolean | undefined
  /** Execution gas for the proof frame. Defaults to the cost of a protocol verifier. */
  executionGas?: bigint | undefined
  /** The key that authorizes the message: a 32-byte public key, or an address. */
  key: Hex
  /** The 32-byte message. Omit to claim the transaction's signature hash. */
  message?: Hex | undefined
  /**
   * Proof bytes carried before signing, which fix the proof's length. Defaults to zero bytes of a protocol verifier's proof length.
   * Simulation sends protocol-verifier claims without their placeholder; a contract verifier must accept its placeholder.
   */
  placeholder?: Hex | undefined
  /** A protocol verifier name, or a contract verifier address. */
  verifier: Frame_ox.Verifier | Address
  /** Returns the proof after transaction preparation is complete. */
  sign: (parameters: {
    /** The claimed message: `message`, or the transaction's signature hash. */
    hash: Hex
    transaction: Transaction
  }) => Promise<Hex>
}

/** Prepares a frame after its peers have declared their names and proofs. */
export type Frame = (parameters: {
  account?: Account | Address | null | undefined
  entries: readonly Entry[]
}) => {
  name?: string | undefined
  afterFill?: AfterFill | undefined
  /** Returns the suffix to append before gas filling; undefined leaves calldata unchanged. */
  dataSuffix?: DataSuffix | undefined
  /** Claims to prove in leading proof frames. */
  proofs?: readonly Proof[] | undefined
} & (
  | {
      frame: Frame_
      frames?: never
    }
  | {
      frames: readonly Frame_[]
      frame?: never
    }
)

/** Returns a suffix to append to each frame before gas filling; undefined skips appending. */
export type DataSuffix = (context: {
  frame: Frame_
  /** Index within this helper's returned frames. */
  index: number
  suffix: Hex
}) => Hex | undefined

/** Hook that updates frame calldata after gas and fees have been filled. */
export type AfterFill = (context: {
  client: Client
  transaction: Transaction
  entries: readonly Entry[]
  frameIndex: number
}) => Promise<
  | {
      frames: readonly ({ index: number } & Partial<Frame_>)[]
      /** Validate filled budgets before accepting these updates. */
      validate?: ((transaction: Transaction) => boolean) | undefined
    }
  | undefined
>

/** A named frame and its request-scoped preparation state. */
export type Entry = {
  name?: string | undefined
  frame: Frame_
  frameIndex: number
  /** Number of protocol frames produced by this definition. */
  frameCount?: number | undefined
  /** Index of the proof frame of this definition's first proof. */
  proofIndex: number
  proofs: readonly Proof[]
  /** The declared proof a generated proof frame carries. */
  proof?: Proof | undefined
  prepare?: Frame | undefined
  afterFill?: AfterFill | undefined
  hash?: Hex | undefined
  dataSuffix?: DataSuffix | undefined
  dataSuffixIndex?: number | undefined
}

/** A frame with its completed proofs, in declaration order. */
export type Signed = {
  frame: Frame_
  proofs: readonly Hex[]
  hash?: Hex | undefined
}

/** Local preparation and signing state, excluded from transaction serialization. */
export type Context = {
  entries: readonly Entry[]
  suffixes?: readonly number[] | undefined
  afterFillHash?: Hex | undefined
}

/**
 * Defines a frame, or expands into multiple frames, with the claims its verification checks.
 * Preparation may invoke this callback more than once; keep it free of side effects.
 * - Docs: https://viem.sh/docs/frames/from
 * @example
 * ```ts
 * import { Frame } from 'viem/frames'
 *
 * const frame = Frame.from(() => ({
 *   frame: { flags: 'approveExecutionAndPayment', mode: 'verify', to: account.address },
 *   proofs: [{
 *     key: account.publicKey,
 *     verifier: 'leanSphincs',
 *     sign: (parameters) => account.sign({ hash: parameters.hash }),
 *   }],
 * }))
 * ```
 * @param definition - Returns `frame` or `frames` to expand, and the `proofs` they need.
 * @returns A callback that transaction actions prepare before signing.
 */
export function from(definition: Frame) {
  return definition
}

/**
 * Signs a frame's proofs against its prepared transaction without mutating either.
 * - Docs: https://viem.sh/docs/frames/sign
 * @param frame - The resolved frame object from the prepared transaction.
 * @param options - The complete transaction containing the frame.
 * @returns A signed frame to replace the original at the same position.
 */
export async function sign(
  frame: Frame_ | Signed,
  options: sign.Options,
): Promise<Signed> {
  const { transaction, payloadsOnly = false } = options

  const frameIndex = transaction.frames.indexOf(frame)
  const resolved = internal.resolve(transaction)
  const entries = resolved.frameContext?.entries ?? []
  const entry = entries.find((entry) => entry.frameIndex === frameIndex)
  if (frameIndex === -1 || !entry?.prepare)
    throw new BaseError(
      'Frame.sign: `frame` must reference a prepared transaction frame with allocated signing callbacks.',
    )
  internal.getHash(resolved)

  const frames = [...resolved.frames]
  const slots = entry.proofs.map((_, offset) => entry.proofIndex + offset)
  const proofs = () =>
    slots.map((slot) => Frame_ox.toProof(frames[slot]!).proof)
  const unsigned = (slot: number) =>
    internal.isUnsigned({ ...entries[slot]!, frame: frames[slot]! })
  if (entry.hash && !slots.some(unsigned)) {
    if ('frame' in frame) return frame as Signed
    return { frame: entry.frame, proofs: proofs(), hash: entry.hash }
  }

  const request = { ...resolved, frames }
  const apply = async (hash: Hex, offset: number) => {
    const declaration = entry.proofs[offset]!
    const slot = slots[offset]!
    const proof = await declaration.sign({ hash, transaction: request })
    if (typeof proof !== 'string')
      throw new BaseError('Frame.sign: a proof callback returned no proof.')
    // The placeholder fixes each proof's length, which the signing hash and `maxFee` already account for.
    if (
      Hex_ox.size(proof) !== Hex_ox.size(Frame_ox.toProof(frames[slot]!).proof)
    )
      throw new BaseError(
        'Frame.sign: a proof must have the byte length of its placeholder, which the signing hash and maxFee account for.',
      )
    frames[slot] = {
      ...frames[slot]!,
      ...internal.toProofFrame(declaration, proof),
      executionGas: frames[slot]!.executionGas,
    }
  }

  for (const [offset, declaration] of entry.proofs.entries())
    if (declaration.message && unsigned(slots[offset]!))
      await apply(declaration.message, offset)
  if (payloadsOnly) return { frame: entry.frame, proofs: proofs() }

  const canonical = entry.proofs.some((declaration) => !declaration.message)
  if (
    canonical &&
    entries.some(
      (candidate, slot) =>
        candidate.proof?.commit &&
        slots.includes(slot) === false &&
        unsigned(slot),
    )
  )
    throw new BaseError(
      'Frame.sign: committed proofs must be populated before signature-hash proofs.',
    )

  const hash = internal.getHash(request)
  for (const [offset, declaration] of entry.proofs.entries())
    if (!declaration.message && unsigned(slots[offset]!))
      await apply(hash, offset)

  return {
    frame: entry.frame,
    proofs: proofs(),
    ...(canonical ? { hash } : {}),
  }
}

export declare namespace sign {
  type Options = {
    /** The complete prepared transaction containing the selected frame. */
    transaction: TransactionSerializableEIP8141
    /** @internal Finalizes explicit-message proofs before signature-hash proofs. */
    payloadsOnly?: boolean | undefined
  }

  /** Errors from preparation validation, proof conversion, or the signing callback. */
  type ErrorType =
    | BaseErrorType
    | Frame_ox.fromProof.ErrorType
    | TxEnvelopeEip8141.getSignPayload.ErrorType
    | ErrorType_
}

import type { Address } from 'abitype'
import * as FrameProof_ox from 'ox/FrameProof'
import * as Hex_ox from 'ox/Hex'
import * as Rlp_ox from 'ox/Rlp'
import * as TxEnvelopeEip8141 from 'ox/TxEnvelopeEip8141'
import type { Account } from '../../accounts/types.js'
import { BaseError } from '../../errors/base.js'
import type { Frame, FrameProof } from '../../types/frame.js'
import type { Hex } from '../../types/misc.js'
import type { TransactionSerializableEIP8141 } from '../../types/transaction.js'
import { concat } from '../../utils/data/concat.js'
import type * as Frames from '../Frame.js'

export const expiryVerifier = '0x81413f0cf12e9b6a49b1d0439e081c577d57ffff'

export type Prepared<transaction> = transaction & {
  frameContext?: Frames.Context | undefined
}

export type Transaction = Prepared<
  TransactionSerializableEIP8141<bigint, number, Frame>
>

export function hasSigningFrames(transaction: {
  frames?: readonly Frames.Input[] | undefined
  frameContext?: Frames.Context | undefined
}): boolean {
  return !!(
    transaction.frames?.some(
      (frame) => typeof frame === 'function' || 'frame' in frame,
    ) ||
    transaction.frameContext?.entries.some(
      (entry) => entry.proofs.length || entry.afterFill,
    )
  )
}

/** Builds the transaction proof of a declared proof, carrying `proof` or its unsigned placeholder. */
export function toProof(
  declaration: Frames.Proof,
  proof: Hex | undefined = declaration.placeholder,
): FrameProof {
  const { executionGas, key, message, verifier } = declaration
  return FrameProof_ox.from({
    executionGas,
    key: key.toLowerCase() as Hex,
    message,
    proof,
    verifier,
  })
}

export function applyDataSuffix<
  transaction extends {
    frames?: readonly Frames.Input[] | undefined
    frameContext?: Frames.Context | undefined
  },
>(transaction: transaction, suffix: Hex | undefined): transaction {
  if (!suffix || !transaction.frames) return transaction
  if (transaction.frameContext?.entries.some((entry) => entry.hash))
    return transaction

  const context = transaction.frameContext ?? { entries: [] }
  const suffixes = new Set(context.suffixes)
  const frames = transaction.frames.map((frame, index) => {
    if (typeof frame === 'function' || 'frame' in frame || suffixes.has(index))
      return frame

    const entry = context.entries.find((entry) => entry.frameIndex === index)
    if (!entry?.dataSuffix && frame.mode !== 'sender' && frame.mode !== 2)
      return frame

    const value = entry?.dataSuffix
      ? entry.dataSuffix({ frame, index: entry.dataSuffixIndex ?? 0, suffix })
      : suffix

    suffixes.add(index)
    if (value === undefined || value === '0x') return frame
    return { ...frame, data: concat([frame.data ?? '0x', value]) }
  })
  return {
    ...transaction,
    frames,
    frameContext: { ...context, suffixes: [...suffixes] },
  }
}

type Request = {
  nonceKeys?: readonly (bigint | 'random')[] | undefined
  frames?: readonly Frames.Input[] | undefined
  frameContext?: Frames.Context | undefined
  proofs?: readonly FrameProof[] | undefined
  account?: Account | Address | null | undefined
}

export type Resolved<transaction> = (transaction extends unknown
  ? 'frames' extends keyof transaction
    ? [Exclude<transaction['frames'], undefined>] extends [never]
      ? transaction
      : Omit<transaction, 'frames'> &
          (transaction extends { frames: readonly Frames.Input[] }
            ? { frames: readonly Frame[] }
            : { frames?: readonly Frame[] | undefined }) & {
            frameContext?: Frames.Context | undefined
            proofs?: readonly FrameProof[] | undefined
          }
    : transaction
  : never) & {
  frames?: readonly Frame[] | undefined
  frameContext?: Frames.Context | undefined
  proofs?: readonly FrameProof[] | undefined
}

/**
 * Prepares frame callbacks into protocol frames. Every declared proof joins
 * `proofs`, after any proofs the request supplies itself. Resolving a prepared
 * transaction again keeps its allocation and applies signed frames.
 */
export function resolve<transaction extends Request>(
  transaction: transaction,
  options?: { account?: Account | Address | null | undefined },
): Resolved<transaction>
export function resolve(
  transaction: Request,
  options: { account?: Account | Address | null | undefined } = {},
): unknown {
  const { account = transaction.account } = options

  if (
    transaction.frames &&
    (transaction.nonceKeys === undefined ||
      transaction.nonceKeys.includes('random'))
  )
    transaction = {
      ...transaction,
      nonceKeys: resolveNonceKeys(transaction.nonceKeys),
    }

  if (!transaction.frames) return transaction
  const inputs = transaction.frames
  const dynamic = inputs.some(
    (frame) => typeof frame === 'function' || 'frame' in frame,
  )
  const previous = transaction.frameContext?.entries ?? []
  if (!dynamic && !previous.length) return transaction

  const { entries, proofs, declarations } = previous.length
    ? reallocate(inputs, previous, transaction)
    : allocate(inputs, transaction.proofs ?? [], account)

  const frames = entries.map((entry) => entry.frame)
  if (
    frames.some(
      (frame, index) =>
        index !== 0 &&
        (frame.mode === 'verify' || frame.mode === 1) &&
        frame.to?.toLowerCase() === expiryVerifier,
    )
  )
    throw new BaseError(
      'Frame.expiry: the expiry verifier must be the first frame and occur exactly once.',
    )

  const result = {
    ...transaction,
    frames,
    proofs,
    frameContext: {
      ...transaction.frameContext,
      entries,
      proofs: declarations,
    },
  }
  if (entries.some((entry) => entry.hash)) {
    const hash = getHash(result as unknown as Transaction)
    if (entries.some((entry) => entry.hash && entry.hash !== hash))
      throw new BaseError(
        'Frame.sign: transaction hash differs from the signed frame hash. Prepare and sign the modified transaction again.',
      )
  }
  return result
}

type Allocation = {
  entries: Frames.Entry[]
  proofs: FrameProof[]
  /** The declared proof each transaction proof carries; supplied proofs have none. */
  declarations: (Frames.Proof | undefined)[]
}

/** Allocates fresh frame callbacks, appending each declared proof after the supplied proofs. */
function allocate(
  inputs: readonly Frames.Input[],
  supplied: readonly FrameProof[],
  account: Account | Address | null | undefined,
): Allocation {
  if (inputs.some((frame) => typeof frame !== 'function' && 'frame' in frame))
    throw new BaseError(
      'Frame.sign: signed frames require the prepared transaction they were signed against.',
    )

  type Declaration = {
    prepare?: Frames.Frame | undefined
    result: Omit<ReturnType<Frames.Frame>, 'frame' | 'frames'> & {
      frames: readonly Frame[]
    }
  }
  const run = (
    prepare: Frames.Frame,
    peers: readonly Frames.Entry[],
  ): Declaration['result'] => {
    const result = prepare({ account, entries: peers })
    const frames = result.frames ?? (result.frame ? [result.frame] : [])
    if (result.frames && result.frame)
      throw new BaseError('Frame.from: return either `frame` or `frames`.')
    if (!frames.length)
      throw new BaseError(
        'Frame.from: a frame definition must return at least one protocol frame.',
      )
    if (frames.some((frame) => typeof frame === 'function' || 'frame' in frame))
      throw new BaseError(
        'Frame.from: `frames` must contain protocol frame objects, without callbacks or signed frame envelopes.',
      )
    const proofs = result.proofs ?? []
    if (proofs.some((proof) => typeof proof.sign !== 'function'))
      throw new BaseError(
        'Frame.from: each `proofs` entry must define a `sign` function.',
      )
    return { ...result, frames, proofs }
  }

  const peers = (declarations: readonly Declaration[]) => {
    const entries: Frames.Entry[] = []
    const owners: Frames.Entry[] = []
    let proofIndex = supplied.length
    for (const { prepare, result } of declarations) {
      const proofs = result.proofs ?? []
      owners.push({
        name: result.name,
        frame: result.frames[0]!,
        frameIndex: 0,
        proofIndex,
        proofs,
        prepare,
        afterFill: result.afterFill,
        dataSuffix: result.dataSuffix,
        dataSuffixIndex: 0,
        ...(prepare ? { frameCount: result.frames.length } : {}),
      })
      proofIndex += proofs.length
    }
    for (const [index, { result }] of declarations.entries()) {
      const owner = owners[index]!
      for (const [offset, frame] of result.frames.entries())
        entries.push(
          offset === 0
            ? { ...owner, frameIndex: entries.length }
            : {
                frame,
                frameIndex: entries.length,
                proofIndex: owner.proofIndex,
                proofs: [],
                dataSuffix: result.dataSuffix,
                dataSuffixIndex: offset,
              },
        )
    }
    return entries
  }

  // First pass: each helper sees its peers' frames before names and proofs settle.
  const draft = peers(
    inputs.map((input) =>
      typeof input === 'function'
        ? { prepare: input, result: { frames: [{}] } }
        : { result: { frames: [input as Frame] } },
    ),
  )
  const first = inputs.map((input) =>
    typeof input === 'function'
      ? { prepare: input, result: run(input, draft) }
      : { result: { frames: [input as Frame] } },
  )
  // Second pass: every helper can inspect peer names and proof allocations.
  const entries = peers(first)
  const second = first.map((declaration) => {
    if (!declaration.prepare) return declaration
    const result = run(declaration.prepare, entries)
    const claims = (proofs: readonly Frames.Proof[] = []) =>
      JSON.stringify(proofs.map((proof) => FrameProof_ox.toRpc(toProof(proof))))
    if (
      result.frames.length !== declaration.result.frames.length ||
      claims(result.proofs) !== claims(declaration.result.proofs)
    )
      throw new BaseError(
        'Frame.from: preparation passes must preserve the expanded frame count and each proof claim and placeholder.',
      )
    return { ...declaration, result }
  })
  const declared = second.flatMap(({ result }) =>
    'proofs' in result ? (result.proofs ?? []) : [],
  )
  return {
    entries: peers(second),
    proofs: [...supplied, ...declared.map((proof) => toProof(proof))],
    declarations: [...supplied.map(() => undefined), ...declared],
  }
}

/** Keeps a prepared allocation, accepting updated frames and signed frames. */
function reallocate(
  inputs: readonly Frames.Input[],
  previous: readonly Frames.Entry[],
  transaction: Request,
): Allocation {
  const declarations = [...(transaction.frameContext?.proofs ?? [])]
  if (
    inputs.length !== previous.length ||
    inputs.some((frame) => typeof frame === 'function') ||
    (transaction.proofs?.length ?? 0) !== declarations.length
  )
    throw new BaseError(
      'Frame.from: a prepared transaction cannot add, remove, or redefine frames or proofs. Prepare the modified transaction again.',
    )

  const proofs = [...(transaction.proofs ?? [])]
  const entries = previous.map((entry, index) => {
    const input = inputs[index]!
    if (!('frame' in input)) return { ...entry, frame: input as Frame }
    const signed = input as Frames.Signed
    if (!entry.prepare || entry.proofs.length !== signed.proofs.length)
      throw new BaseError(
        'Frame.sign: signed frame index or proof count differs from its prepared allocation.',
      )
    for (const [offset, proof] of signed.proofs.entries()) {
      const slot = entry.proofIndex + offset
      proofs[slot] = { ...proofs[slot]!, proof }
    }
    return { ...entry, frame: signed.frame, hash: signed.hash ?? entry.hash }
  })

  for (const [index, declaration] of declarations.entries()) {
    if (!declaration) continue
    const expected = toProof(declaration)
    const actual = proofs[index]!
    if (
      actual.verifier.toLowerCase() !== expected.verifier.toLowerCase() ||
      actual.key.toLowerCase() !== expected.key.toLowerCase() ||
      actual.message?.toLowerCase() !== expected.message?.toLowerCase() ||
      Hex_ox.size(actual.proof) !== Hex_ox.size(expected.proof)
    )
      throw new BaseError(
        'Frame.from: proofs conflict with their declared claims. Supply proofs through frame signing callbacks.',
      )
  }
  return { entries, proofs, declarations }
}

/** Whether a declared proof still carries its unsigned placeholder. */
export function isUnsigned(declaration: Frames.Proof, proof: FrameProof) {
  return proof.proof.toLowerCase() === toProof(declaration).proof.toLowerCase()
}

/**
 * Proofs to simulate or fill: an unsigned protocol-verifier proof carries only
 * its claim, which nodes accept without verifying a proof.
 */
export function getSimulationProofs(
  proofs: readonly FrameProof[],
): readonly FrameProof[] {
  let result: FrameProof[] | undefined
  for (const [index, proof] of proofs.entries()) {
    if (
      !Object.values(FrameProof_ox.verifiers).includes(
        proof.verifier.toLowerCase() as never,
      ) ||
      Hex_ox.size(proof.proof) === 0 ||
      !/^0x0*$/.test(proof.proof)
    )
      continue
    result ??= [...proofs]
    result[index] = { ...proof, proof: '0x' }
  }
  return result ?? proofs
}

export function getHash(transaction: Transaction) {
  if (
    transaction.chainId === undefined ||
    transaction.nonce === undefined ||
    transaction.maxFee === undefined ||
    transaction.maxPriorityFeePerGas === undefined ||
    transaction.frames.some(
      (frame) =>
        frame.executionGas === undefined || frame.stateGas === undefined,
    ) ||
    transaction.proofs?.some((proof) => proof.executionGas === undefined)
  )
    throw new BaseError(
      'Frame.sign: transaction hashing requires `chainId`, `nonce`, fee parameters, and gas budgets for every frame and proof. Call `prepareTransactionRequest` first.',
    )

  return TxEnvelopeEip8141.getSignPayload({
    ...transaction,
    nonceKeys: transaction.nonceKeys ?? [],
    nonce: BigInt(transaction.nonce),
  })
}

/** Computes the EIP-8141 `max_gas` of a transaction whose frames and proofs all have gas budgets. */
export function getMaxGas(transaction: Transaction): bigint {
  const { frames, nonceKeys = [], proofs = [], sender } = transaction
  const nonce = BigInt(transaction.nonce ?? 0)

  let shared = 12_000n + BigInt(frames.length + proofs.length) * 475n
  let tokens = 0n
  let size = 0n
  let gas = 0n
  const count = (data: Hex) => {
    for (const byte of Hex_ox.toBytes(data)) tokens += byte === 0 ? 1n : 4n
    size += BigInt(Hex_ox.size(data))
  }

  // An empty `nonce_keys` is unpriced. Numeric nonces cannot reach the
  // unpriced single-use sequence (2^64 - 1).
  if (nonceKeys.length) {
    count(Rlp_ox.fromHex(nonceKeys.map(toRlpInteger)))
    count(Rlp_ox.fromHex(toRlpInteger(nonce)))
    shared += BigInt(nonceKeys.length) * 12_100n
  }

  for (const proof of proofs) {
    gas += proof.executionGas!
    // A proof is elided from the signing hash, so it is priced by its length.
    count(proof.key)
    count(proof.message ?? Hex_ox.padLeft('0x', 32))
    const length = BigInt(Hex_ox.size(proof.proof))
    tokens += length * 4n
    size += length
  }
  for (const frame of frames) {
    gas += frame.executionGas! + frame.stateGas!
    if (
      (frame.value ?? 0n) > 0n &&
      frame.to !== undefined &&
      frame.to.toLowerCase() !== sender?.toLowerCase()
    )
      shared += 6_000n
    count(frame.data ?? '0x')
  }

  const stateGas = frames.reduce((sum, frame) => sum + frame.stateGas!, 0n)
  const standard = shared + tokens * 4n + gas
  const floor = shared + size * 64n + stateGas
  return standard > floor ? standard : floor
}

function toRlpInteger(value: bigint): Hex {
  return value === 0n ? '0x' : Hex_ox.fromNumber(value)
}

export function resolveNonceKeys(
  keys: readonly (bigint | 'random')[] = [],
): readonly bigint[] {
  if (keys.every((key) => typeof key === 'bigint')) return keys

  const used = new Set(
    keys.filter((key): key is bigint => typeof key === 'bigint'),
  )
  const resolved = keys.map((key) => {
    if (key !== 'random') return key

    let value: bigint
    do value = Hex_ox.toBigInt(Hex_ox.random(32))
    while (value === 0n || used.has(value))
    used.add(value)
    return value
  })
  return resolved.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

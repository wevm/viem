import type { Address } from 'abitype'
import * as Frame_ox from 'ox/Frame'
import * as Hex_ox from 'ox/Hex'
import * as Rlp_ox from 'ox/Rlp'
import * as TxEnvelopeEip8141 from 'ox/TxEnvelopeEip8141'
import type { Account } from '../../accounts/types.js'
import { BaseError } from '../../errors/base.js'
import type { Frame } from '../../types/frame.js'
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

export function isProof(frame: Frame) {
  return frame.mode === 'proof' || frame.mode === Frame_ox.modes.proof
}

/** Builds the proof frame of a declared proof, carrying `proof` or its unsigned placeholder. */
export function toProofFrame(
  declaration: Frames.Proof,
  proof: Hex | undefined = declaration.placeholder,
): Frame {
  const { commit, executionGas, key, message, verifier } = declaration
  return {
    ...Frame_ox.fromProof({
      commit,
      executionGas,
      key: key.toLowerCase() as Hex,
      message,
      proof,
      verifier,
    }),
    stateGas: 0n,
  }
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
          }
    : transaction
  : never) & {
  frames?: readonly Frame[] | undefined
  frameContext?: Frames.Context | undefined
}

/**
 * Prepares frame callbacks into protocol frames. Every declared proof becomes a
 * leading proof frame, after any proof frames the request supplies itself.
 * Resolving a prepared transaction again keeps its allocation and applies
 * signed frames.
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

  const entries = previous.length
    ? reallocate(inputs, previous)
    : allocate(inputs, account)

  const frames = entries.map((entry) => entry.frame)
  const proofCount = frames.findIndex((frame) => !isProof(frame))
  if (
    frames.some(
      (frame, index) =>
        index !== proofCount &&
        (frame.mode === 'verify' || frame.mode === 1) &&
        frame.to?.toLowerCase() === expiryVerifier,
    )
  )
    throw new BaseError(
      'Frame.expiry: the expiry verifier must be the first frame after the proof frames and occur exactly once.',
    )

  const result = {
    ...transaction,
    frames,
    frameContext: { ...transaction.frameContext, entries },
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

/** Allocates fresh frame callbacks: proof frames first, then every declared frame. */
function allocate(
  inputs: readonly Frames.Input[],
  account: Account | Address | null | undefined,
): Frames.Entry[] {
  if (inputs.some((frame) => 'frame' in frame))
    throw new BaseError(
      'Frame.sign: signed frames require the prepared transaction they were signed against.',
    )
  const leading = inputs.findIndex(
    (frame) => typeof frame === 'function' || !isProof(frame as Frame),
  )
  const supplied = (
    leading === -1 ? inputs : inputs.slice(0, leading)
  ) as Frame[]
  const rest = leading === -1 ? [] : inputs.slice(leading)
  if (
    rest.some((frame) => typeof frame !== 'function' && isProof(frame as Frame))
  )
    throw new BaseError(
      'Frame.from: proof frames must lead the frame list. Declare proofs through frame `proofs` instead.',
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
    if (
      frames.some(
        (frame) =>
          typeof frame === 'function' || 'frame' in frame || isProof(frame),
      )
    )
      throw new BaseError(
        'Frame.from: `frames` must contain non-proof protocol frame objects, without callbacks or signed frame envelopes. Declare proofs through `proofs`.',
      )
    const proofs = result.proofs ?? []
    if (proofs.some((proof) => typeof proof.sign !== 'function'))
      throw new BaseError(
        'Frame.from: each `proofs` entry must define a `sign` function.',
      )
    return { ...result, frames, proofs }
  }

  const peers = (declarations: readonly Declaration[]) => {
    const entries: Frames.Entry[] = supplied.map((frame, frameIndex) => ({
      frame,
      frameIndex,
      proofIndex: frameIndex,
      proofs: [],
    }))
    const owners: Frames.Entry[] = []
    let proofIndex = supplied.length
    for (const { prepare, result } of declarations) {
      const proofs = result.proofs ?? []
      for (const proof of proofs)
        entries.push({
          frame: toProofFrame(proof),
          frameIndex: entries.length,
          proof,
          proofIndex: entries.length,
          proofs: [],
        })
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
    rest.map((input) =>
      typeof input === 'function'
        ? { prepare: input, result: { frames: [{}] } }
        : { result: { frames: [input as Frame] } },
    ),
  )
  const first = rest.map((input) =>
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
      JSON.stringify(proofs.map((proof) => Frame_ox.toRpc(toProofFrame(proof))))
    if (
      result.frames.length !== declaration.result.frames.length ||
      claims(result.proofs) !== claims(declaration.result.proofs)
    )
      throw new BaseError(
        'Frame.from: preparation passes must preserve the expanded frame count and each proof claim and placeholder.',
      )
    return { ...declaration, result }
  })
  return peers(second)
}

/** Keeps a prepared allocation, accepting updated frames and signed frames. */
function reallocate(
  inputs: readonly Frames.Input[],
  previous: readonly Frames.Entry[],
): Frames.Entry[] {
  if (
    inputs.length !== previous.length ||
    inputs.some((frame) => typeof frame === 'function')
  )
    throw new BaseError(
      'Frame.from: a prepared transaction cannot add, remove, or redefine frames. Prepare the modified transaction again.',
    )

  const entries = previous.map((entry, index) => {
    const input = inputs[index]!
    if (!('frame' in input)) return { ...entry, frame: input as Frame }
    const signed = input as Frames.Signed
    if (!entry.prepare || entry.proofs.length !== signed.proofs.length)
      throw new BaseError(
        'Frame.sign: signed frame index or proof count differs from its prepared allocation.',
      )
    return { ...entry, frame: signed.frame, hash: signed.hash ?? entry.hash }
  })

  for (const [index, input] of inputs.entries()) {
    if (!('frame' in input)) continue
    const owner = entries[index]!
    for (const [offset, proof] of (input as Frames.Signed).proofs.entries()) {
      const slot = owner.proofIndex + offset
      const current = entries[slot]!
      entries[slot] = {
        ...current,
        frame: {
          ...current.frame,
          ...toProofFrame(owner.proofs[offset]!, proof),
          executionGas: current.frame.executionGas,
        },
      }
    }
  }

  for (const entry of entries) {
    if (!entry.proof) continue
    const expected = Frame_ox.toProof(toProofFrame(entry.proof))
    const actual = isProof(entry.frame)
      ? Frame_ox.toProof(entry.frame)
      : undefined
    if (
      !actual ||
      actual.verifier.toLowerCase() !== expected.verifier.toLowerCase() ||
      actual.key.toLowerCase() !== expected.key.toLowerCase() ||
      actual.message?.toLowerCase() !== expected.message?.toLowerCase() ||
      actual.commit !== expected.commit ||
      Hex_ox.size(actual.proof) !== Hex_ox.size(expected.proof)
    )
      throw new BaseError(
        'Frame.from: proof frames conflict with their declared claims. Supply proofs through frame signing callbacks.',
      )
  }
  return entries
}

/** Whether a declared proof frame still carries its unsigned placeholder. */
export function isUnsigned(entry: Frames.Entry) {
  return (
    !!entry.proof &&
    entry.frame.data?.toLowerCase() ===
      toProofFrame(entry.proof).data?.toLowerCase()
  )
}

/**
 * Frames to simulate or fill: an unsigned protocol-verifier proof carries only
 * its claim, which nodes accept without verifying a proof.
 */
export function getSimulationFrames<frame>(
  frames: readonly frame[],
): readonly frame[] {
  let result: frame[] | undefined
  for (const [index, frame] of frames.entries()) {
    if (
      typeof frame !== 'object' ||
      frame === null ||
      'frame' in frame ||
      !isProof(frame as Frame)
    )
      continue
    const { data = '0x', to } = frame as Frame
    if (
      !to ||
      !Object.values(Frame_ox.verifiers).includes(to.toLowerCase() as never) ||
      Hex_ox.size(data) <= 64 ||
      !/^0*$/.test(data.slice(130))
    )
      continue
    result ??= [...frames]
    result[index] = { ...frame, data: Hex_ox.slice(data, 0, 64) }
  }
  return result ?? frames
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
    )
  )
    throw new BaseError(
      'Frame.sign: transaction hashing requires `chainId`, `nonce`, fee parameters, and execution/state gas budgets for every frame. Call `prepareTransactionRequest` first.',
    )

  return TxEnvelopeEip8141.getSignPayload({
    ...transaction,
    nonceKeys: transaction.nonceKeys ?? [],
    nonce: BigInt(transaction.nonce),
  })
}

/** Computes the EIP-8141 `max_gas` of a transaction whose frames all have gas budgets. */
export function getMaxGas(transaction: Transaction): bigint {
  const { frames, nonceKeys = [], sender } = transaction
  const nonce = BigInt(transaction.nonce ?? 0)

  let shared = 12_000n + BigInt(frames.length) * 475n
  let tokens = 0n
  let size = 0n
  let gas = 0n
  const count = (data: Hex) => {
    for (const byte of Hex_ox.toBytes(data)) tokens += byte === 0 ? 1n : 4n
    size += BigInt(Hex_ox.size(data))
  }

  // Numeric nonces cannot reach the unpriced single-use sequence (2^64 - 1).
  count(Rlp_ox.fromHex(nonceKeys.map(toRlpInteger)))
  count(Rlp_ox.fromHex(toRlpInteger(nonce)))
  shared += BigInt(nonceKeys.length) * 12_100n

  for (const frame of frames) {
    gas += frame.executionGas! + frame.stateGas!
    const data = frame.data ?? '0x'
    if (
      (frame.value ?? 0n) > 0n &&
      frame.to !== undefined &&
      frame.to.toLowerCase() !== sender?.toLowerCase()
    )
      shared += 6_000n
    if (!isProof(frame)) {
      count(data)
      continue
    }
    // A proof is elided from the signing hash, so it is priced by its length.
    count(Hex_ox.slice(data, 0, 64))
    const length = BigInt(Hex_ox.size(data) - 64)
    tokens += length * 4n
    size += length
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

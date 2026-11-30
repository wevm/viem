import { Hex } from 'ox'
import type { Errors as OxErrors } from 'ox'

import * as Errors from '../core/Errors.js'

/**
 * OP Stack post-exec transaction envelope (type `0x7d`), introduced by OP Stack
 * Upgrade 22 (Lagoon). The sequencer appends at most one to a block, as its
 * last transaction, to carry gas refunds.
 */
export type TxEnvelopePostExec = {
  /** Post-exec payload. */
  data: Hex.Hex
  /** Transaction type. */
  type: Type
}

/** Serialized OP Stack post-exec transaction. */
export type Serialized = `${SerializedType}${string}`

/** Serialized OP Stack post-exec transaction type. */
export const serializedType = '0x7d' as const

/** Serialized OP Stack post-exec transaction type. */
export type SerializedType = typeof serializedType

/** OP Stack post-exec transaction type. */
export const type = 'postExec' as const

/** OP Stack post-exec transaction type. */
export type Type = typeof type

/**
 * Asserts that an OP Stack post-exec transaction envelope is valid.
 *
 * @param envelope - Post-exec transaction envelope.
 */
export function assert(
  envelope: TxEnvelopePostExec,
): asserts envelope is TxEnvelopePostExec {
  const { data } = envelope
  Hex.assert(data, { strict: true })
  if (Hex.size(data) === 0) throw new EmptyDataError()
}

export declare namespace assert {
  /** Errors thrown by {@link assert}. */
  type ErrorType =
    | Hex.assert.ErrorType
    | EmptyDataError
    | OxErrors.GlobalErrorType
}

/**
 * Deserializes an OP Stack post-exec transaction envelope.
 *
 * @param serialized - Serialized post-exec transaction.
 * @returns Post-exec transaction envelope.
 */
export function deserialize(serialized: Serialized): TxEnvelopePostExec {
  if (
    Hex.size(serialized) < 2 ||
    Hex.slice(serialized, 0, 1) !== serializedType
  )
    throw new InvalidSerializedError({ serialized })

  // The payload follows the type byte as is, with no outer RLP list.
  const envelope: TxEnvelopePostExec = {
    data: Hex.slice(serialized, 1),
    type,
  }
  assert(envelope)
  return envelope
}

export declare namespace deserialize {
  /** Errors thrown by {@link deserialize}. */
  type ErrorType =
    | assert.ErrorType
    | Hex.slice.ErrorType
    | InvalidSerializedError
    | OxErrors.GlobalErrorType
}

/**
 * Returns whether a value is an OP Stack post-exec transaction envelope.
 *
 * @param value - Value to inspect.
 */
export function is(value: unknown): value is TxEnvelopePostExec {
  if (!value || typeof value !== 'object') return false
  return (value as { type?: unknown }).type === type
}

/**
 * Serializes an OP Stack post-exec transaction envelope.
 *
 * @param envelope - Post-exec transaction envelope.
 * @returns Serialized post-exec transaction.
 */
export function serialize(envelope: TxEnvelopePostExec): Serialized {
  assert(envelope)
  // The payload follows the type byte as is, with no outer RLP list.
  return Hex.concat(serializedType, envelope.data) as Serialized
}

export declare namespace serialize {
  /** Errors thrown by {@link serialize}. */
  type ErrorType =
    | assert.ErrorType
    | Hex.concat.ErrorType
    | OxErrors.GlobalErrorType
}

/** Thrown when a post-exec payload is empty. */
export class EmptyDataError extends Errors.BaseError {
  override readonly name = 'TxEnvelopePostExec.EmptyDataError'

  constructor() {
    super('Post-exec transaction payload must not be empty.')
  }
}

/** Thrown when a serialized post-exec transaction is invalid. */
export class InvalidSerializedError extends Errors.BaseError {
  override readonly name = 'TxEnvelopePostExec.InvalidSerializedError'

  constructor({ serialized }: { serialized: Hex.Hex }) {
    super('Invalid serialized OP Stack post-exec transaction.', {
      metaMessages: [`Serialized Transaction: "${serialized}"`],
    })
  }
}

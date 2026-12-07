import type { Address } from 'abitype'
import type * as Hex from 'ox/Hex'
import * as Json from 'ox/Json'
import {
  AccountOperation,
  KeyAuthorization,
  SignatureEnvelope,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { BaseError } from '../../errors/base.js'
import type { MaybePromise } from '../../types/utils.js'
import type * as Store from '../Store.js'

/** Bounds parsing and serialization work if a store returns unexpectedly large data. */
const maxStoredValueLength = 1_048_576

/** Prevents sustained compare-and-set contention from retrying indefinitely. */
const maxUpdateAttempts = 32

/** Bounds abandoned operation state while allowing long-lived approval ceremonies. */
const pendingOperationTtl = 30 * 24 * 60 * 60 * 1_000

/** Bounds the pending operations indexed for one account on one chain. */
const maxPendingOperations = 32

/** Reads a persisted account operation. */
export async function read(
  store: Store.Store,
  hash: Hex.Hex,
): Promise<AccountOperation.Operation | null> {
  const value = await store.getItem(operationKey(hash))
  if (value === null || value === undefined) return null
  const operation = deserialize(value)
  if (operation.hash.toLowerCase() !== hash.toLowerCase())
    throw new InvalidStoreValueError()
  return operation
}

/** Atomically updates an account operation. */
export async function update(
  store: Store.Atomic,
  hash: Hex.Hex,
  update: (
    operation: AccountOperation.Operation | null,
  ) => AccountOperation.Operation | Promise<AccountOperation.Operation>,
): Promise<AccountOperation.Operation> {
  const key = operationKey(hash)
  for (let attempt = 0; attempt < maxUpdateAttempts; attempt++) {
    const value = (await store.getItem(key)) ?? null
    const current = value === null ? null : deserialize(value)
    if (current && current.hash.toLowerCase() !== hash.toLowerCase())
      throw new InvalidStoreValueError()
    const value_ = await update(current)
    let next: AccountOperation.Operation
    try {
      next = AccountOperation.from(value_)
    } catch (cause) {
      throw new InvalidStoreValueError({ cause })
    }
    if (next.hash.toLowerCase() !== hash.toLowerCase())
      throw new InvalidStoreValueError()
    const serialized = serialize(next)
    const options =
      next.status === 'success'
        ? undefined
        : { expiresAt: Date.now() + pendingOperationTtl }
    if (await store.compareAndSet(key, value, serialized, options)) return next
  }
  throw new StoreConflictError()
}

/**
 * Indexes a pending operation under its account by creation time. A recreated
 * operation replaces its earlier entry. Past the bound, the owner who proposed
 * the most indexed operations loses their oldest, so one owner cannot push
 * out the proposals of others.
 */
export async function addPending(
  store: Store.Atomic,
  options: pendingKey.Options & {
    createdAt: number
    hash: Hex.Hex
    proposer: Address
    /** Config version the operation was validated under. */
    version: bigint
  },
): Promise<void> {
  const { createdAt, version } = options
  const hash = options.hash.toLowerCase() as Hex.Hex
  const proposer = options.proposer.toLowerCase() as Address
  // Each compare-and-set attempt re-reads liveness, so a retry never acts on
  // a stale observation.
  const isLive = (hash: Hex.Hex) =>
    read(store, hash).then(
      (operation) =>
        operation?.status === 'pending' &&
        operation.weight < operation.threshold &&
        operation.config.version >= version &&
        !isExpired(operation),
      // An entry whose operation cannot be read keeps its slot.
      () => true,
    )
  await updatePending(store, options, async (current) => {
    // A writer holding an older generation of the operation leaves it as is.
    const existing = current.find((entry) => entry[0] === hash)
    if (existing && existing[1] >= createdAt) return current
    const entries = current.filter((entry) => entry[0] !== hash)
    // At the bound, the incoming operation must still be waiting on approvals
    // too, because a concurrent approval may have settled it since.
    if (entries.length >= maxPendingOperations && !(await isLive(hash)))
      return undefined
    // Only operations still waiting on approvals may claim a slot at the bound.
    const live =
      entries.length < maxPendingOperations
        ? entries
        : (
            await Promise.all(
              entries.map(async (entry) =>
                (await isLive(entry[0])) ? entry : undefined,
              ),
            )
          ).filter((entry) => entry !== undefined)
    const next = [...live, [hash, createdAt, proposer] as const].sort(
      (a, b) => a[1] - b[1],
    )
    while (next.length > maxPendingOperations) {
      const counts = new Map<string, number>()
      for (const [, , owner] of next)
        counts.set(owner, (counts.get(owner) ?? 0) + 1)
      const most = Math.max(...counts.values())
      // A tie resolves against the proposer, who cannot gain by proposing.
      const victim =
        counts.get(proposer) === most
          ? proposer
          : next.find(([, , owner]) => counts.get(owner) === most)![2]
      next.splice(
        next.findIndex(([, , owner]) => owner === victim),
        1,
      )
    }
    return next
  })
}

/** Returns whether an operation is past its signed deadline, so it can never take effect. */
export function isExpired(operation: AccountOperation.Operation): boolean {
  const deadline =
    operation.type === 'keyAuthorization'
      ? KeyAuthorization.deserialize(operation.keyAuthorization).expiry
      : TxEnvelopeTempo.deserialize(
          operation.transaction as TxEnvelopeTempo.Serialized,
        ).validBefore
  return (
    typeof deadline === 'number' &&
    deadline > 0 &&
    deadline <= Math.floor(Date.now() / 1_000)
  )
}

/** Reads the entries indexed as pending for an account, oldest first. */
export async function readPending(
  store: Store.Store,
  options: pendingKey.Options,
): Promise<readonly PendingEntry[]> {
  return deserializePending((await store.getItem(pendingKey(options))) ?? null)
}

/**
 * Removes settled entries from an account's pending index. An entry is removed
 * only when its creation time matches, so a recreated operation stays indexed.
 */
export async function removePending(
  store: Store.Atomic,
  options: pendingKey.Options & {
    entries: readonly { createdAt: number; hash: Hex.Hex }[]
  },
): Promise<void> {
  const keys = new Set(
    options.entries.map(
      ({ createdAt, hash }) => `${hash.toLowerCase()}:${createdAt}`,
    ),
  )
  await updatePending(store, options, (current) => {
    const next = current.filter(
      ([hash, createdAt]) => !keys.has(`${hash}:${createdAt}`),
    )
    // Skips the write when nothing is indexed, such as for a first approval at quorum.
    return next.length === current.length ? undefined : next
  })
}

/** Reads a submission hash without rebuilding its envelope from mutable configurations. */
export async function readSubmission(
  store: Store.Store,
  operation: AccountOperation.TransactionOperation,
  submissionId: Hex.Hex,
): Promise<Hex.Hex | null> {
  const value = await store.getItem(submissionKey(operation.hash, submissionId))
  if (value === null || value === undefined) return null
  try {
    if (value.length > maxStoredValueLength) throw new InvalidStoreValueError()
    const transaction = TxEnvelopeTempo.deserialize(
      value as TxEnvelopeTempo.Serialized,
    )
    const signature =
      transaction.signature?.type === 'keychain'
        ? transaction.signature.inner
        : transaction.signature
    if (signature?.type !== 'configurable') throw new InvalidStoreValueError()
    const serialized = AccountOperation.serializeTransaction(operation, {
      approvals: signature.signatures.map((signature) =>
        SignatureEnvelope.serialize(signature),
      ),
    })
    if (serialized.toLowerCase() !== value.toLowerCase())
      throw new InvalidStoreValueError()
    return TxEnvelopeTempo.hash(transaction as TxEnvelopeTempo.Signed)
  } catch (cause) {
    if (cause instanceof InvalidStoreValueError) throw cause
    throw new InvalidStoreValueError({ cause })
  }
}

/** Removes a persisted final envelope after its submission is settled. */
export async function removeSubmission(
  store: Store.Store,
  hash: Hex.Hex,
  submissionId: Hex.Hex,
): Promise<void> {
  await store.removeItem(submissionKey(hash, submissionId))
}

/** Persists the final envelope before broadcast so recovery uses the exact transaction. */
export async function writeSubmission(
  store: Store.Atomic,
  hash: Hex.Hex,
  submissionId: Hex.Hex,
  transaction: TxEnvelopeTempo.Serialized,
): Promise<void> {
  try {
    if (transaction.length > maxStoredValueLength)
      throw new InvalidStoreValueError()
    const envelope = TxEnvelopeTempo.deserialize(transaction)
    if (!envelope.signature) throw new InvalidStoreValueError()
    TxEnvelopeTempo.hash(envelope as TxEnvelopeTempo.Signed)
    const written = await store.compareAndSet(
      submissionKey(hash, submissionId),
      null,
      transaction,
      { expiresAt: Date.now() + pendingOperationTtl },
    )
    if (!written) throw new InvalidStoreValueError()
  } catch (cause) {
    if (cause instanceof InvalidStoreValueError) throw cause
    throw new InvalidStoreValueError({ cause })
  }
}

/** Deserializes an account operation from storage. */
function deserialize(value: string): AccountOperation.Operation {
  try {
    if (value.length > maxStoredValueLength) throw new InvalidStoreValueError()
    const operation = AccountOperation.from(Json.parse(value) as never)
    assertHash(operation)
    return operation
  } catch (cause) {
    if (cause instanceof InvalidStoreValueError) throw cause
    throw new InvalidStoreValueError({ cause })
  }
}

/** Serializes an account operation for storage. */
function serialize(operation: AccountOperation.Operation): string {
  try {
    const operation_ = AccountOperation.from(operation)
    assertHash(operation_)
    const value = Json.stringify(operation_)
    if (value.length > maxStoredValueLength) throw new InvalidStoreValueError()
    return value
  } catch (cause) {
    if (cause instanceof InvalidStoreValueError) throw cause
    throw new InvalidStoreValueError({ cause })
  }
}

/** Verifies that the operation hash commits to its stored payload. */
function assertHash(operation: AccountOperation.Operation) {
  const hash = AccountOperation.getHash(
    operation.type === 'transaction'
      ? {
          account: operation.account,
          config: operation.config,
          transaction: operation.transaction,
          type: operation.type,
          userAddress: operation.userAddress,
        }
      : {
          account: operation.account,
          config: operation.config,
          keyAuthorization: operation.keyAuthorization,
          type: operation.type,
        },
  )
  if (hash.toLowerCase() !== operation.hash.toLowerCase())
    throw new InvalidStoreValueError()
}

/** Returns the store key for an operation hash. */
function operationKey(hash: Hex.Hex) {
  return `configurableAccount:operation:${hash.toLowerCase()}`
}

/** Atomically rewrites an account's pending index. */
async function updatePending(
  store: Store.Atomic,
  options: pendingKey.Options,
  update: (
    entries: readonly PendingEntry[],
  ) => MaybePromise<readonly PendingEntry[] | undefined>,
) {
  const key = pendingKey(options)
  for (let attempt = 0; attempt < maxUpdateAttempts; attempt++) {
    const value = (await store.getItem(key)) ?? null
    const entries = await update(deserializePending(value))
    if (!entries) return
    const next = Json.stringify(entries)
    if (
      await store.compareAndSet(key, value, next, {
        expiresAt: Date.now() + pendingOperationTtl,
      })
    )
      return
  }
  throw new StoreConflictError()
}

/** Deserializes a pending index from storage. */
function deserializePending(value: string | null): readonly PendingEntry[] {
  if (value === null) return []
  try {
    if (value.length > maxStoredValueLength) throw new InvalidStoreValueError()
    const entries = Json.parse(value)
    if (
      !Array.isArray(entries) ||
      entries.length > maxPendingOperations ||
      !entries.every(
        (entry) =>
          Array.isArray(entry) &&
          entry.length === 3 &&
          typeof entry[0] === 'string' &&
          /^0x[0-9a-f]{64}$/.test(entry[0]) &&
          Number.isSafeInteger(entry[1]) &&
          typeof entry[2] === 'string' &&
          /^0x[0-9a-f]{40}$/.test(entry[2]),
      )
    )
      throw new InvalidStoreValueError()
    return entries
  } catch (cause) {
    if (cause instanceof InvalidStoreValueError) throw cause
    throw new InvalidStoreValueError({ cause })
  }
}

/** Pending index entry: an operation hash, its creation time, and its proposing owner. */
export type PendingEntry = readonly [
  hash: Hex.Hex,
  createdAt: number,
  proposer: Address,
]

/** Returns the store key for an account's pending operation index. */
// biome-ignore lint/correctness/noUnusedVariables: declaration merge
function pendingKey(options: pendingKey.Options) {
  return `configurableAccount:pending:${options.chainId}:${options.account.toLowerCase()}`
}

declare namespace pendingKey {
  /** Account whose pending operations are indexed. */
  type Options = {
    /** Configurable account whose owners approve the operations. */
    account: Address
    /** Chain the operations execute on. */
    chainId: number
  }
}

/** Returns the store key for a submission attempt. */
function submissionKey(hash: Hex.Hex, submissionId: Hex.Hex) {
  return `configurableAccount:submission:${hash.toLowerCase()}:${submissionId.toLowerCase()}`
}

/** Thrown when a stored account operation is malformed or unsupported. */
export class InvalidStoreValueError extends BaseError {
  /** Creates an invalid store value error. */
  constructor(options: InvalidStoreValueError.Options = {}) {
    super('Stored account operation is malformed or unsupported.', {
      cause: options.cause as Error | undefined,
      name: 'Accounts.Operation.InvalidStoreValueError',
    })
  }
}

export declare namespace InvalidStoreValueError {
  /** Error construction options. */
  export type Options = {
    /** Underlying error. */
    cause?: unknown | undefined
  }
}

/** Thrown when an account operation cannot be updated due to contention. */
class StoreConflictError extends BaseError {
  /** Creates a store conflict error. */
  constructor() {
    super('Account operation could not be updated after repeated conflicts.', {
      name: 'Accounts.Operation.StoreConflictError',
    })
  }
}

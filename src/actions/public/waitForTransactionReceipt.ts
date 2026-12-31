import type { Address } from 'abitype'

import type { Client } from '../../clients/createClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import { BlockNotFoundError } from '../../errors/block.js'
import {
  MethodNotFoundRpcError,
  MethodNotSupportedRpcError,
} from '../../errors/rpc.js'
import {
  TransactionNotFoundError,
  TransactionReceiptNotFoundError,
  WaitForTransactionReceiptTimeoutError,
  type WaitForTransactionReceiptTimeoutErrorType,
} from '../../errors/transaction.js'
import {
  type AbortErrorType,
  type ErrorType,
  getAbortError,
} from '../../errors/utils.js'
import type { Chain } from '../../types/chain.js'
import type { Hash, Hex } from '../../types/misc.js'
import type { Transaction } from '../../types/transaction.js'
import { isAddressEqual } from '../../utils/address/isAddressEqual.js'
import { getAction } from '../../utils/getAction.js'
import {
  listenersCache,
  type ObserveErrorType,
  observe,
} from '../../utils/observe.js'
import { withResolvers } from '../../utils/promise/withResolvers.js'
import {
  type WithRetryParameters,
  withRetry,
} from '../../utils/promise/withRetry.js'
import { stringify } from '../../utils/stringify.js'
import { uid } from '../../utils/uid.js'

import { type GetBlockErrorType, getBlock } from './getBlock.js'
import {
  type GetTransactionErrorType,
  type GetTransactionReturnType,
  getTransaction,
} from './getTransaction.js'
import {
  type GetTransactionReceiptErrorType,
  type GetTransactionReceiptReturnType,
  getTransactionReceipt,
} from './getTransactionReceipt.js'
import {
  type WatchBlockNumberErrorType,
  watchBlockNumber,
} from './watchBlockNumber.js'

/**
 * Stops the block polling of each shared observer. Only the caller that
 * started the polling holds its `unwatch`, so the last caller to leave reads
 * it from here.
 */
const unwatchers = /*#__PURE__*/ new Map<string, () => void>()

export type ReplacementReason = 'cancelled' | 'replaced' | 'repriced'
export type ReplacementReturnType<
  chain extends Chain | undefined = Chain | undefined,
> = {
  reason: ReplacementReason
  replacedTransaction: Transaction
  transaction: Transaction
  transactionReceipt: GetTransactionReceiptReturnType<chain>
}

export type WaitForTransactionReceiptReturnType<
  chain extends Chain | undefined = Chain | undefined,
> = GetTransactionReceiptReturnType<chain>

export type WaitForTransactionReceiptParameters<
  chain extends Chain | undefined = Chain | undefined,
> = {
  /**
   * Whether to check for transaction replacements.
   * @default `client.chain?.supportsTransactionReplacementDetection ?? true`
   */
  checkReplacement?: boolean | undefined
  /**
   * The number of confirmations (blocks that have passed) to wait before resolving.
   * @default 1
   */
  confirmations?: number | undefined
  /** The hash of the transaction. */
  hash: Hash
  /** Optional callback to emit if the transaction has been replaced. */
  onReplaced?: ((response: ReplacementReturnType<chain>) => void) | undefined
  /**
   * Polling frequency (in ms). Defaults to the client's pollingInterval config,
   * or to `chain.blockTime` when blocks are faster than the client's default
   * 500 ms interval.
   * @default client.pollingInterval
   */
  pollingInterval?: number | undefined
  /**
   * The sender and nonce of the transaction, and optionally the fields it was
   * sent with.
   *
   * A node can drop a replaced transaction before the wait first reads it, and
   * `hash` alone does not identify its sender and nonce. With them, the wait
   * looks up the transaction in its nonce slot (`eth_getTransactionBySenderAndNonce`).
   * Without that method, it scans each block from the one it starts on, which
   * misses a replacement mined earlier.
   *
   * `onReplaced` receives these fields, with `hash`, as `replacedTransaction`.
   * Ignored on chains with their own replacement keys (e.g. Tempo nonce lanes),
   * where a sender and nonce do not identify a nonce slot.
   */
  replacement?:
    | {
        /** The sender of the transaction. */
        from: Address
        /** The calldata of the transaction. Identifies a repriced replacement. */
        input?: Hex | undefined
        /** The nonce of the transaction. */
        nonce: number
        /** The recipient of the transaction. Identifies a repriced replacement. */
        to?: Address | null | undefined
        /** The value of the transaction (in wei). Identifies a repriced replacement. */
        value?: bigint | undefined
      }
    | undefined
  /**
   * Number of times to retry if the transaction or block is not found.
   * @default 6 (exponential backoff)
   */
  retryCount?: WithRetryParameters['retryCount'] | undefined
  /**
   * Time to wait (in ms) between retries.
   * @default `({ count }) => ~~(1 << count) * 200` (exponential backoff)
   */
  retryDelay?: WithRetryParameters['delay'] | undefined
  /**
   * Signal that stops the wait. Aborting rejects with the signal's reason and
   * stops polling and retries. It does not cancel the transaction.
   */
  signal?: AbortSignal | undefined
  /**
   * Optional timeout (in milliseconds) to wait before stopping polling.
   * @default 180_000
   */
  timeout?: number | undefined
}

export type WaitForTransactionReceiptErrorType =
  | AbortErrorType
  | ObserveErrorType
  | GetBlockErrorType
  | GetTransactionErrorType
  | GetTransactionReceiptErrorType
  | WatchBlockNumberErrorType
  | WaitForTransactionReceiptTimeoutErrorType
  | ErrorType

/**
 * Waits for the [Transaction](https://viem.sh/docs/glossary/terms#transaction) to be included on a [Block](https://viem.sh/docs/glossary/terms#block) (one confirmation), and then returns the [Transaction Receipt](https://viem.sh/docs/glossary/terms#transaction-receipt).
 *
 * - Docs: https://viem.sh/docs/actions/public/waitForTransactionReceipt
 * - Example: https://stackblitz.com/github/wevm/viem/tree/main/examples/transactions_sending-transactions
 * - JSON-RPC Methods:
 *   - Polls [`eth_getTransactionReceipt`](https://ethereum.org/en/developers/docs/apis/json-rpc/#eth_getTransactionReceipt) on each block until it has been processed.
 *   - If a Transaction has been replaced:
 *     - Calls [`eth_getBlockByNumber`](https://ethereum.org/en/developers/docs/apis/json-rpc/#eth_getblockbynumber) and extracts the transactions
 *     - Checks if one of the Transactions is a replacement
 *     - If so, calls [`eth_getTransactionReceipt`](https://ethereum.org/en/developers/docs/apis/json-rpc/#eth_getTransactionReceipt).
 *   - If the Transaction is not found and `replacement` is provided:
 *     - Calls `eth_getTransactionBySenderAndNonce` to find the Transaction in its nonce slot
 *     - If it is a replacement, calls [`eth_getTransactionReceipt`](https://ethereum.org/en/developers/docs/apis/json-rpc/#eth_getTransactionReceipt).
 *
 * The `waitForTransactionReceipt` action additionally supports Replacement detection (e.g. sped up Transactions).
 *
 * Transactions can be replaced when a user modifies their transaction in their wallet (to speed up or cancel). Transactions are replaced when they are sent from the same nonce.
 *
 * There are 3 types of Transaction Replacement reasons:
 *
 * - `repriced`: The gas price has been modified (e.g. different `maxFeePerGas`)
 * - `cancelled`: The Transaction has been cancelled (e.g. `value === 0n`)
 * - `replaced`: The Transaction has been replaced (e.g. different `value` or `data`)
 *
 * @param client - Client to use
 * @param parameters - {@link WaitForTransactionReceiptParameters}
 * @returns The transaction receipt. {@link WaitForTransactionReceiptReturnType}
 *
 * @example
 * import { createPublicClient, waitForTransactionReceipt, http } from 'viem'
 * import { mainnet } from 'viem/chains'
 *
 * const client = createPublicClient({
 *   chain: mainnet,
 *   transport: http(),
 * })
 * const transactionReceipt = await waitForTransactionReceipt(client, {
 *   hash: '0x4ca7ee652d57678f26e887c149ab0735f41de37bcad58c9f6d3ed5824f15b74d',
 * })
 */
export async function waitForTransactionReceipt<
  chain extends Chain | undefined,
>(
  client: Client<Transport, chain>,
  parameters: WaitForTransactionReceiptParameters<chain>,
): Promise<WaitForTransactionReceiptReturnType<chain>> {
  const {
    checkReplacement = client.chain?.supportsTransactionReplacementDetection ??
      true,
    confirmations = 1,
    hash,
    onReplaced,
    retryCount = 6,
    retryDelay = ({ count }) => ~~(1 << count) * 200, // exponential backoff
    signal,
    timeout = 180_000,
  } = parameters

  if (signal?.aborted) throw getAbortError(signal)

  // On chains with their own replacement keys, a sender and nonce do not
  // identify a nonce slot.
  const replacement = client.chain?.transactionReplacement?.getKey
    ? undefined
    : parameters.replacement

  const getReplacementKey = (transaction: Transaction) =>
    client.chain?.transactionReplacement?.getKey?.(transaction) ??
    String(transaction.nonce)

  const pollingInterval = (() => {
    if (parameters.pollingInterval) return parameters.pollingInterval
    if (client.chain?.experimental_preconfirmationTime)
      return client.chain.experimental_preconfirmationTime
    // The client's default interval is at least 500 ms, so poll once per
    // block on chains with faster blocks. A client interval set to exactly
    // 500 ms looks the same as the default and also follows the block time.
    const blockTime = client.chain?.blockTime
    if (client.pollingInterval === 500 && blockTime && blockTime < 500)
      return blockTime
    return client.pollingInterval
  })()

  const observerId = stringify([
    'waitForTransactionReceipt',
    client.uid,
    hash,
    // Concurrent calls with different behavior-defining options must not
    // share an observer: the first call's polling closure decides timeout,
    // confirmations, polling interval and replacement checks for everyone.
    {
      checkReplacement,
      confirmations,
      pollingInterval,
      replacement,
      retryCount,
      // A cancellable wait polls on its own, so aborting it cannot stop
      // polling for another caller.
      signal: signal ? uid() : undefined,
      timeout,
    },
  ])

  let transaction: GetTransactionReturnType<chain> | undefined
  let receipt: GetTransactionReceiptReturnType<chain> | undefined
  // A found replacement, kept while `receipt` waits for confirmations.
  let replacementResponse: ReplacementReturnType<chain> | undefined
  let retrying = false
  // The latest block number, kept while a lookup runs, since the next block
  // may never come.
  let latest: bigint | undefined

  let _unobserve: () => void
  let _unwatch: () => void
  // Set when this caller's timeout fires.
  let timedOut = false

  const { promise, resolve, reject } =
    withResolvers<WaitForTransactionReceiptReturnType<chain>>()

  const timer = timeout
    ? setTimeout(() => {
        timedOut = true
        _unobserve?.()
        // Keep polling for later callers that share this observer.
        if (!listenersCache.get(observerId)?.current.length) {
          _unwatch?.()
          latest = undefined
        }
        reject(new WaitForTransactionReceiptTimeoutError({ hash }))
      }, timeout)
    : undefined

  const onAbort = () => {
    clearTimeout(timer)
    _unwatch?.()
    _unobserve?.()
    reject(getAbortError(signal))
  }
  signal?.addEventListener('abort', onAbort, { once: true })

  _unobserve = observe(
    observerId,
    { onReplaced, resolve, reject },
    async (emit) => {
      receipt = await getAction(
        client,
        getTransactionReceipt,
        'getTransactionReceipt',
      )({ hash }).catch(() => undefined)

      if (signal?.aborted) return

      if (receipt && confirmations <= 1) {
        clearTimeout(timer)
        emit.resolve(receipt)
        _unobserve?.()
        return
      }

      // The timeout fired during the lookup, before polling could be stopped.
      // Keep going for later callers that share this observer.
      if (timedOut && !listenersCache.get(observerId)?.current.length) return

      // Each receipt lookup in a block check passes `dedupe: false` and sends
      // its own request. Otherwise a lookup could return the response to an
      // identical request sent before the block arrived, and that response can
      // be out of date: for example, no receipt for a transaction in the block.
      const handleBlock = async (blockNumber_: bigint) => {
        const done = (fn: () => void) => {
          latest = undefined
          clearTimeout(timer)
          _unwatch?.()
          fn()
          _unobserve?.()
        }

        let blockNumber = blockNumber_

        try {
          if (receipt) {
            if (
              confirmations > 1 &&
              (!receipt.blockNumber ||
                blockNumber - receipt.blockNumber + 1n < confirmations)
            )
              return

            // A reorg can remove a receipt or change its execution outcome,
            // so it is refreshed once it has enough confirmations. Other
            // errors keep the cached receipt for the next block.
            const receipt_ = await getAction(
              client,
              getTransactionReceipt,
              'getTransactionReceipt',
            )({ dedupe: false, hash: receipt.transactionHash }).catch(
              (error) =>
                error instanceof TransactionReceiptNotFoundError
                  ? null
                  : undefined,
            )
            if (receipt_ === undefined) return
            if (!receipt_) {
              receipt = undefined
              // The replaced transaction stays known, so the block scan can
              // find its replacement again.
              if (!replacementResponse) transaction = undefined
              replacementResponse = undefined
              return
            }
            receipt = receipt_
            if (
              confirmations > 1 &&
              (!receipt_.blockNumber ||
                blockNumber - receipt_.blockNumber + 1n < confirmations)
            )
              return

            const replacement = replacementResponse
            if (replacement) {
              if (replacement.transaction.blockHash !== receipt_.blockHash)
                replacement.transaction = (await getAction(
                  client,
                  getTransaction,
                  'getTransaction',
                )({ hash: receipt_.transactionHash })) as Transaction
              replacement.transactionReceipt = receipt_
            }
            done(() => {
              if (replacement) emit.onReplaced?.(replacement)
              emit.resolve(receipt_)
            })
            return
          }

          // Get the transaction to check if it's been replaced.
          // We need to retry as some RPC Providers may be slow to sync
          // up mined transactions.
          if (checkReplacement && !transaction) {
            retrying = true
            await withRetry(
              async () => {
                transaction = (await getAction(
                  client,
                  getTransaction,
                  'getTransaction',
                )({ hash })) as GetTransactionReturnType<chain>
                if (transaction.blockNumber)
                  blockNumber = transaction.blockNumber
              },
              {
                delay: retryDelay,
                retryCount,
                signal,
                // A dropped transaction does not reappear, so a known
                // sender and nonce are looked up without the retries.
                shouldRetry: ({ error }) =>
                  !(replacement && error instanceof TransactionNotFoundError),
              },
            )
            retrying = false
          }

          // Get the receipt to check if it's been processed.
          receipt = await getAction(
            client,
            getTransactionReceipt,
            'getTransactionReceipt',
          )({ dedupe: false, hash })

          // Check if we have enough confirmations. If not, continue polling.
          if (
            confirmations > 1 &&
            (!receipt.blockNumber ||
              blockNumber - receipt.blockNumber + 1n < confirmations)
          )
            return

          done(() => emit.resolve(receipt!))
        } catch (err) {
          // If the receipt is not found, the transaction will be pending.
          // We need to check if it has potentially been replaced.
          if (
            err instanceof TransactionNotFoundError ||
            err instanceof TransactionReceiptNotFoundError
          ) {
            retrying = false

            // A node that dropped the transaction no longer returns it, so
            // the known fields of it stand in. RPC hashes are lowercase.
            const replaced =
              transaction ??
              (checkReplacement && replacement
                ? ({
                    ...replacement,
                    hash: hash.toLowerCase(),
                  } as GetTransactionReturnType<chain>)
                : undefined)
            if (!replaced) return

            // The transaction was seen mined, so it consumed its nonce slot
            // and was not replaced: its receipt is not indexed yet. The
            // transaction is fetched once, so one first seen pending is
            // matched by replacement key instead.
            if (replaced.blockNumber) return

            try {
              // Look up the transaction in the nonce slot, since the block
              // scan below misses a replacement mined before the wait starts.
              if (!transaction) {
                retrying = true
                const found = (await getAction(
                  client,
                  getTransaction,
                  'getTransaction',
                )({
                  nonce: replaced.nonce,
                  sender: replaced.from,
                }).catch((error) => {
                  // Without the method, only the block scan runs from now
                  // on. Other errors retry the lookup on the next block.
                  if (
                    error instanceof MethodNotFoundRpcError ||
                    error instanceof MethodNotSupportedRpcError
                  )
                    transaction = replaced
                  return undefined
                })) as GetTransactionReturnType<chain> | undefined
                retrying = false

                // The transaction still holds its nonce slot.
                if (
                  (found as Transaction | undefined)?.hash.toLowerCase() ===
                  replaced.hash
                ) {
                  transaction = found
                  return
                }

                // Another transaction holds the nonce slot, so it replaced
                // this one. A pending replacement has no receipt yet.
                if (found) {
                  const replacementReceipt = await getAction(
                    client,
                    getTransactionReceipt,
                    'getTransactionReceipt',
                  )({ dedupe: false, hash: found.hash }).catch((error) => {
                    if (error instanceof TransactionReceiptNotFoundError)
                      return undefined
                    throw error
                  })
                  if (!replacementReceipt) return

                  receipt = replacementReceipt
                  replacementResponse = {
                    reason:
                      client.chain?.transactionReplacement?.getReason?.({
                        replaced,
                        replacement: found,
                      }) ??
                      getReplacementReason(
                        replaced as Transaction,
                        found as Transaction,
                      ),
                    replacedTransaction: replaced as Transaction,
                    transaction: found as Transaction,
                    transactionReceipt: receipt,
                  }

                  // Check if we have enough confirmations. If not, continue polling.
                  if (
                    confirmations > 1 &&
                    (!receipt.blockNumber ||
                      blockNumber - receipt.blockNumber + 1n < confirmations)
                  )
                    return

                  done(() => {
                    emit.onReplaced?.(replacementResponse!)
                    emit.resolve(receipt!)
                  })
                  return
                }
              }

              // Let's retrieve the transactions from the current block.
              // We need to retry as some RPC Providers may be slow to sync
              // up mined blocks.
              retrying = true
              const block = await withRetry(
                () =>
                  getAction(
                    client,
                    getBlock,
                    'getBlock',
                  )({
                    blockNumber,
                    includeTransactions: true,
                  }),
                {
                  delay: retryDelay,
                  retryCount,
                  signal,
                  shouldRetry: ({ error }) =>
                    error instanceof BlockNotFoundError,
                },
              )
              retrying = false

              const replacedKey = getReplacementKey(replaced as Transaction)
              const replacementTransaction = (
                block.transactions as {} as Transaction[]
              ).find(
                (candidate) =>
                  isAddressEqual(candidate.from, replaced.from) &&
                  candidate.hash !== replaced.hash &&
                  getReplacementKey(candidate) === replacedKey,
              )

              // If we couldn't find a replacement transaction, continue polling.
              if (!replacementTransaction) return

              // If we found a replacement transaction, return it's receipt.
              receipt = await getAction(
                client,
                getTransactionReceipt,
                'getTransactionReceipt',
              )({
                dedupe: false,
                hash: replacementTransaction.hash,
              })
              replacementResponse = {
                reason:
                  client.chain?.transactionReplacement?.getReason?.({
                    replaced,
                    replacement: replacementTransaction,
                  }) ??
                  getReplacementReason(
                    replaced as Transaction,
                    replacementTransaction,
                  ),
                replacedTransaction: replaced as Transaction,
                transaction: replacementTransaction,
                transactionReceipt: receipt,
              }

              // Check if we have enough confirmations. If not, continue polling.
              if (
                confirmations > 1 &&
                (!receipt.blockNumber ||
                  blockNumber - receipt.blockNumber + 1n < confirmations)
              )
                return

              done(() => {
                emit.onReplaced?.(replacementResponse!)
                emit.resolve(receipt!)
              })
            } catch (err_) {
              done(() => emit.reject(err_))
            }
          } else {
            done(() => emit.reject(err))
          }
        }
      }

      _unwatch = getAction(
        client,
        watchBlockNumber,
        'watchBlockNumber',
      )({
        emitMissed: true,
        emitOnBegin: true,
        poll: true,
        pollingInterval,
        async onBlockNumber(blockNumber) {
          // Every caller left, for example by timing out, so stop polling.
          if (!listenersCache.get(observerId)?.current.length) {
            _unwatch?.()
            return
          }
          latest = blockNumber
          while (latest !== undefined && !retrying) {
            const next = latest
            latest = undefined
            await handleBlock(next)
          }
        },
      })
      unwatchers.set(observerId, _unwatch)
    },
  )

  // Remove this caller's listener once its promise settles. `done` only
  // unobserves the caller that started the polling, so a listener from a
  // concurrent caller with the same options would otherwise stay cached: a
  // later wait for the same hash would join it, see an existing observer and
  // never start polling again. The timer is cleared here as well, since a
  // caller that resolves through another caller's poll never reaches `done`.
  // The last caller to leave stops the shared polling, which may have been
  // started by another caller and may never see another block.
  return promise.finally(() => {
    signal?.removeEventListener('abort', onAbort)
    clearTimeout(timer)
    _unobserve?.()
    if (listenersCache.get(observerId)?.current.length) return
    unwatchers.get(observerId)?.()
    unwatchers.delete(observerId)
  })
}

function getReplacementReason(
  replaced: Transaction,
  replacement: Transaction,
): ReplacementReason {
  if (
    (replacement.to && replaced.to
      ? isAddressEqual(replacement.to, replaced.to)
      : replacement.to === replaced.to) &&
    replacement.value === replaced.value &&
    replacement.input === replaced.input
  )
    return 'repriced'
  if (replacement.from === replacement.to && replacement.value === 0n)
    return 'cancelled'
  return 'replaced'
}

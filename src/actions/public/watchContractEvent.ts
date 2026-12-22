import type { Abi, Address, ExtractAbiEvent } from 'abitype'

import type { Client } from '../../clients/createClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import {
  AbiEventSignatureEmptyTopicsError,
  AbiEventSignatureNotFoundError,
  DecodeLogDataMismatch,
  DecodeLogTopicsMismatch,
} from '../../errors/abi.js'
import { InvalidInputRpcError } from '../../errors/rpc.js'
import type { ErrorType } from '../../errors/utils.js'
import type { BlockNumber } from '../../types/block.js'
import type { Chain } from '../../types/chain.js'
import type {
  ContractEventArgs,
  ContractEventName,
} from '../../types/contract.js'
import type { Filter } from '../../types/filter.js'
import type { Log } from '../../types/log.js'
import type { LogTopic } from '../../types/misc.js'
import type { GetPollOptions } from '../../types/transport.js'
import {
  AbiEventAmbiguityError,
  decodeEventLog,
} from '../../utils/abi/decodeEventLog.js'
import {
  type EncodeEventTopicsParameters,
  encodeEventTopics,
} from '../../utils/abi/encodeEventTopics.js'
import { formatLog } from '../../utils/formatters/log.js'
import { getAction } from '../../utils/getAction.js'
import { type ObserveErrorType, observe } from '../../utils/observe.js'
import { poll } from '../../utils/poll.js'
import { type StringifyErrorType, stringify } from '../../utils/stringify.js'
import { createContractEventFilter } from './createContractEventFilter.js'
import { getBlockNumber } from './getBlockNumber.js'
import {
  type GetContractEventsParameters,
  getContractEvents,
} from './getContractEvents.js'
import { getFilterChanges } from './getFilterChanges.js'
import { isRangeError } from './internal/isRangeError.js'
import {
  getSubscriptionTransport,
  shouldPoll,
} from './internal/watchTransport.js'
import { uninstallFilter } from './uninstallFilter.js'

export type WatchContractEventOnLogsParameter<
  abi extends Abi | readonly unknown[] = Abi,
  eventName extends ContractEventName<abi> = ContractEventName<abi>,
  strict extends boolean | undefined = undefined,
> = abi extends Abi
  ? Abi extends abi
    ? Log[]
    : Log<bigint, number, false, ExtractAbiEvent<abi, eventName>, strict>[]
  : Log[]

export type WatchContractEventOnLogsFn<
  abi extends Abi | readonly unknown[] = Abi,
  eventName extends ContractEventName<abi> = ContractEventName<abi>,
  strict extends boolean | undefined = undefined,
> = (logs: WatchContractEventOnLogsParameter<abi, eventName, strict>) => void

export type WatchContractEventParameters<
  abi extends Abi | readonly unknown[] = Abi,
  eventName extends ContractEventName<abi> | undefined = ContractEventName<abi>,
  strict extends boolean | undefined = undefined,
  transport extends Transport = Transport,
> = {
  /** The address of the contract. */
  address?: Address | Address[] | undefined
  /** Contract ABI. */
  abi: abi
  args?:
    | ContractEventArgs<
        abi,
        eventName extends ContractEventName<abi>
          ? eventName
          : ContractEventName<abi>
      >
    | undefined
  /** Contract event. */
  eventName?: eventName | ContractEventName<abi> | undefined
  /** Block to start listening from. */
  fromBlock?: BlockNumber<bigint> | undefined
  /** The callback to call when an error occurred when trying to get for a new block. */
  onError?: ((error: Error) => void) | undefined
  /** The callback to call when new event logs are received. */
  onLogs: WatchContractEventOnLogsFn<
    abi,
    eventName extends ContractEventName<abi>
      ? eventName
      : ContractEventName<abi>,
    strict
  >
  /**
   * Whether or not the logs must match the indexed/non-indexed arguments on `event`.
   * @default false
   */
  strict?: strict | boolean | undefined
} & GetPollOptions<transport>

export type WatchContractEventReturnType = () => void

export type WatchContractEventErrorType =
  | StringifyErrorType
  | ObserveErrorType
  | ErrorType

/**
 * Watches and returns emitted contract event logs.
 *
 * - Docs: https://viem.sh/docs/contract/watchContractEvent
 *
 * This Action will batch up all the event logs found within the [`pollingInterval`](https://viem.sh/docs/contract/watchContractEvent#pollinginterval-optional), and invoke them via [`onLogs`](https://viem.sh/docs/contract/watchContractEvent#onLogs).
 *
 * `watchContractEvent` will attempt to create an [Event Filter](https://viem.sh/docs/contract/createContractEventFilter) and listen to changes to the Filter per polling interval, however, if the RPC Provider does not support Filters (e.g. `eth_newFilter`), then `watchContractEvent` will fall back to using [`getLogs`](https://viem.sh/docs/actions/public/getLogs) instead. If `getLogs` fails for a block range, `watchContractEvent` will retry with smaller block ranges and may call `onLogs` more than once per polling interval.
 *
 * @param client - Client to use
 * @param parameters - {@link WatchContractEventParameters}
 * @returns A function that can be invoked to stop watching for new event logs. {@link WatchContractEventReturnType}
 *
 * @example
 * import { createPublicClient, http, parseAbi } from 'viem'
 * import { mainnet } from 'viem/chains'
 * import { watchContractEvent } from 'viem/contract'
 *
 * const client = createPublicClient({
 *   chain: mainnet,
 *   transport: http(),
 * })
 * const unwatch = watchContractEvent(client, {
 *   address: '0xFBA3912Ca04dd458c843e2EE08967fC04f3579c2',
 *   abi: parseAbi(['event Transfer(address indexed from, address indexed to, uint256 value)']),
 *   eventName: 'Transfer',
 *   args: { from: '0xc961145a54C96E3aE9bAA048c4F4D6b04C13916b' },
 *   onLogs: (logs) => console.log(logs),
 * })
 */
export function watchContractEvent<
  chain extends Chain | undefined,
  const abi extends Abi | readonly unknown[],
  eventName extends ContractEventName<abi> | undefined = undefined,
  strict extends boolean | undefined = undefined,
  transport extends Transport = Transport,
>(
  client: Client<transport, chain>,
  parameters: WatchContractEventParameters<abi, eventName, strict, transport>,
): WatchContractEventReturnType {
  const {
    abi,
    address,
    args,
    batch = true,
    eventName,
    fromBlock,
    onError,
    onLogs,
    poll: poll_,
    pollingInterval = client.pollingInterval,
    strict: strict_,
  } = parameters

  const enablePolling = (() => {
    if (typeof poll_ !== 'undefined') return poll_
    if (typeof fromBlock === 'bigint') return true
    return shouldPoll(client)
  })()

  const pollContractEvent = () => {
    const strict = strict_ ?? false
    const observerId = stringify([
      'watchContractEvent',
      address,
      args,
      batch,
      client.uid,
      eventName,
      pollingInterval,
      strict,
      fromBlock,
    ])

    return observe(observerId, { onLogs, onError }, (emit) => {
      let active = true
      let previousBlockNumber =
        fromBlock === undefined ? undefined : fromBlock - 1n
      let filter: Filter<'event', abi, eventName> | undefined
      let initialized = false

      const emitLogs = (logs: Log[]) => {
        if (logs.length === 0) return
        if (batch) emit.onLogs(logs as any)
        else for (const log of logs) emit.onLogs([log] as any)
      }

      // Fetches the logs of the blocks from `from` to `to`, inclusive.
      const getLogsInRange = (from: bigint, to: bigint) =>
        getAction(
          client,
          getContractEvents,
          'getContractEvents',
        )({
          abi,
          address,
          args,
          eventName,
          fromBlock: from,
          toBlock: to,
          strict,
        } as {} as GetContractEventsParameters)

      const unwatch = poll(
        async () => {
          if (!initialized) {
            try {
              // A filter without `fromBlock` starts at the current block. Read it
              // first, so the `getLogs` fall back resumes from there if the filter
              // is lost. If it cannot be read, use `getLogs` instead of a filter.
              const blockNumber =
                previousBlockNumber ??
                (await getAction(client, getBlockNumber, 'getBlockNumber')({}))
              filter = (await getAction(
                client,
                createContractEventFilter,
                'createContractEventFilter',
              )({
                abi,
                address,
                args: args as any,
                eventName: eventName as any,
                strict: strict as any,
                // A re-created filter starts after the last emitted log, so the
                // logs from `fromBlock` are not emitted again.
                fromBlock:
                  previousBlockNumber === undefined
                    ? undefined
                    : previousBlockNumber + 1n,
              })) as Filter<'event', abi, eventName>
              previousBlockNumber = blockNumber
            } catch {
              // Fall back to `getLogs` instead of polling an uninstalled filter.
              filter = undefined
            }
            initialized = true
            // Unwatch can run while `eth_newFilter` is still in flight, so the
            // cleanup path never sees this filter. Drop it here instead.
            if (!active) {
              if (filter)
                await getAction(
                  client,
                  uninstallFilter,
                  'uninstallFilter',
                )({ filter })
              filter = undefined
              return
            }
            if (filter) return
          }

          try {
            if (filter) {
              const logs = await getAction(
                client,
                getFilterChanges,
                'getFilterChanges',
              )({ filter })
              // Read the last block before `onLogs` can mutate the batch.
              previousBlockNumber =
                logs.at(-1)?.blockNumber ?? previousBlockNumber
              emitLogs(logs)
              return
            }

            // If the filter doesn't exist, we will fall back to use `getLogs`.
            // The fall back exists because some RPC Providers do not support filters.
            const blockNumber = await getAction(
              client,
              getBlockNumber,
              'getBlockNumber',
            )({})

            // Without `fromBlock`, start watching from the current block.
            previousBlockNumber ??= blockNumber

            // RPC Providers limit `eth_getLogs` by block range, log count or response
            // size. `size` is the most blocks to request at once: it starts with all
            // new blocks and halves whenever a request fails.
            let size = blockNumber - previousBlockNumber
            while (previousBlockNumber < blockNumber) {
              const from = previousBlockNumber + 1n
              const end: bigint = previousBlockNumber + size
              const to = end < blockNumber ? end : blockNumber

              const logs = await getLogsInRange(from, to).catch((error) => {
                // A single block cannot be split, and a smaller range does not
                // help when the RPC Provider is unreachable or rejects the client.
                if (from === to || !isRangeError(error)) throw error
              })
              if (!active) return
              if (!logs) {
                size = (to - from + 1n) / 2n
                continue
              }

              // Only move past blocks whose logs were fetched, so none are skipped.
              previousBlockNumber = to
              emitLogs(logs)
            }
          } catch (err) {
            // If a filter has been set and gets uninstalled, providers will throw an InvalidInput error.
            // Reinitialize the filter when this occurs
            if (filter && err instanceof InvalidInputRpcError)
              initialized = false
            emit.onError?.(err as Error)
          }
        },
        {
          emitOnBegin: true,
          interval: pollingInterval,
        },
      )

      return async () => {
        active = false
        if (filter)
          await getAction(
            client,
            uninstallFilter,
            'uninstallFilter',
          )({ filter })
        unwatch()
      }
    })
  }

  const subscribeContractEvent = () => {
    const strict = strict_ ?? false
    const observerId = stringify([
      'watchContractEvent',
      address,
      args,
      batch,
      client.uid,
      eventName,
      pollingInterval,
      strict,
    ])

    let active = true
    let unsubscribe = () => (active = false)
    return observe(observerId, { onLogs, onError }, (emit) => {
      ;(async () => {
        try {
          const transport = getSubscriptionTransport(client)

          // A topic filter cannot select an anonymous event, so the
          // subscription can deliver logs that match no requested event. Skip
          // them when the watch names an event, as the polling path does.
          const skipUnmatched = Boolean(eventName || strict_)

          const topics: LogTopic[] = eventName
            ? encodeEventTopics({
                abi: abi,
                eventName: eventName,
                args,
              } as EncodeEventTopicsParameters)
            : []

          const { unsubscribe: unsubscribe_ } = await transport.subscribe({
            params: ['logs', { address, topics }],
            onData(data: any) {
              if (!active) return
              const log = data.result
              try {
                const decoded = decodeEventLog({
                  abi: abi,
                  data: log.data,
                  eventName,
                  topics: log.topics as any,
                  strict: strict_,
                })
                const formatted = formatLog(log, {
                  args: decoded.args,
                  eventName: decoded.eventName as string,
                })
                emit.onLogs([formatted] as any)
              } catch (err) {
                if (
                  skipUnmatched &&
                  (err instanceof AbiEventAmbiguityError ||
                    err instanceof AbiEventSignatureEmptyTopicsError ||
                    err instanceof AbiEventSignatureNotFoundError)
                )
                  return
                let eventName: string | undefined
                let isUnnamed: boolean | undefined
                if (
                  err instanceof DecodeLogDataMismatch ||
                  err instanceof DecodeLogTopicsMismatch
                ) {
                  // If strict mode is on, and log data/topics do not match event definition, skip.
                  if (strict_) return
                  eventName = err.abiItem.name
                  isUnnamed = err.abiItem.inputs?.some(
                    (x) => !('name' in x && x.name),
                  )
                }

                // Set args to empty if there is an error decoding (e.g. indexed/non-indexed params mismatch).
                const formatted = formatLog(log, {
                  args: isUnnamed ? [] : {},
                  eventName,
                })
                emit.onLogs([formatted] as any)
              }
            },
            onError(error: Error) {
              emit.onError?.(error)
            },
          })
          unsubscribe = unsubscribe_
          if (!active) unsubscribe()
        } catch (err) {
          onError?.(err as Error)
        }
      })()
      return () => unsubscribe()
    })
  }

  return enablePolling ? pollContractEvent() : subscribeContractEvent()
}

import type { Abi, AbiEvent, AbiParameter, ExtractAbiEvent } from 'abitype'

import {
  AbiDecodingDataSizeTooSmallError,
  type AbiDecodingDataSizeTooSmallErrorType,
  AbiEventSignatureEmptyTopicsError,
  type AbiEventSignatureEmptyTopicsErrorType,
  AbiEventSignatureNotFoundError,
  type AbiEventSignatureNotFoundErrorType,
  DecodeLogDataMismatch,
  type DecodeLogDataMismatchErrorType,
  DecodeLogTopicsMismatch,
  type DecodeLogTopicsMismatchErrorType,
} from '../../errors/abi.js'
import { BaseError } from '../../errors/base.js'
import { PositionOutOfBoundsError } from '../../errors/cursor.js'
import type { ErrorType } from '../../errors/utils.js'
import type {
  ContractEventArgsFromTopics,
  ContractEventName,
  EventDefinition,
} from '../../types/contract.js'
import type { Hex } from '../../types/misc.js'
import type {
  IsNarrowable,
  Prettify,
  UnionEvaluate,
} from '../../types/utils.js'
import { checksumAddress } from '../address/getAddress.js'
import { size } from '../data/size.js'
import {
  type ToEventSelectorErrorType,
  toEventSelector,
} from '../hash/toEventSelector.js'
import { bytesRegex, integerRegex } from '../regex.js'
import {
  type DecodeAbiParametersErrorType,
  decodeAbiParameters,
} from './decodeAbiParameters.js'
import { type FormatAbiItemErrorType, formatAbiItem } from './formatAbiItem.js'
import {
  getSelectorIndex,
  type SelectorIndex,
} from './internal/selectorIndex.js'

export type DecodeEventLogParameters<
  abi extends Abi | readonly unknown[] = Abi,
  eventName extends ContractEventName<abi> | undefined = ContractEventName<abi>,
  topics extends Hex[] = Hex[],
  data extends Hex | undefined = undefined,
  strict extends boolean = true,
> = {
  abi: abi
  data?: data | undefined
  eventName?: eventName | ContractEventName<abi> | undefined
  strict?: strict | boolean | undefined
  topics: [signature: Hex, ...args: topics] | []
}

export type DecodeEventLogReturnType<
  abi extends Abi | readonly unknown[] = Abi,
  eventName extends ContractEventName<abi> | undefined = ContractEventName<abi>,
  topics extends Hex[] = Hex[],
  data extends Hex | undefined = undefined,
  strict extends boolean = true,
  ///
  allEventNames extends
    ContractEventName<abi> = eventName extends ContractEventName<abi>
    ? eventName
    : ContractEventName<abi>,
> = IsNarrowable<abi, Abi> extends true
  ? {
      [name in allEventNames]: Prettify<
        {
          eventName: name
        } & UnionEvaluate<
          ContractEventArgsFromTopics<abi, name, strict> extends infer allArgs
            ? topics extends readonly []
              ? // Anonymous events use the first topic for an indexed argument.
                ExtractAbiEvent<abi extends Abi ? abi : Abi, name> extends {
                  anonymous: true
                }
                ? { args: allArgs }
                : data extends undefined
                  ? { args?: undefined }
                  : { args?: allArgs | undefined }
              : { args: allArgs }
            : never
        >
      >
    }[allEventNames]
  : {
      eventName: eventName
      args: readonly unknown[] | undefined
    }

export type DecodeEventLogErrorType =
  | AbiDecodingDataSizeTooSmallErrorType
  | AbiEventAmbiguityErrorType
  | AbiEventSignatureEmptyTopicsErrorType
  | AbiEventSignatureNotFoundErrorType
  | DecodeAbiParametersErrorType
  | DecodeLogTopicsMismatchErrorType
  | DecodeLogDataMismatchErrorType
  | FormatAbiItemErrorType
  | ToEventSelectorErrorType
  | ErrorType

const docsPath = '/docs/contract/decodeEventLog'

/** Named, non-anonymous events of each ABI by selector. */
const eventsCache = /*#__PURE__*/ new WeakMap<Abi, SelectorIndex>()

export function decodeEventLog<
  const abi extends Abi | readonly unknown[],
  eventName extends ContractEventName<abi> | undefined = undefined,
  topics extends Hex[] = Hex[],
  data extends Hex | undefined = undefined,
  strict extends boolean = true,
>(
  parameters: DecodeEventLogParameters<abi, eventName, topics, data, strict>,
): DecodeEventLogReturnType<abi, eventName, topics, data, strict> {
  const {
    abi,
    data,
    eventName,
    strict: strict_,
    topics,
  } = parameters as DecodeEventLogParameters

  const strict = strict_ ?? true
  // Anonymous events omit the signature topic, so `topics[0]` is an indexed
  // argument. A signature match still wins when the log has one.
  const signature = topics[0]
  // Indexed inputs are not part of a selector, so several events can share one
  // and differ only in which inputs are indexed (ERC-20 and ERC-721
  // `Transfer`). Only the log tells them apart. Hex is case-insensitive, and
  // selectors are lowercase.
  const selector = signature?.toLowerCase() as Hex | undefined
  const bySelector = (() => {
    if (!selector) return []
    const index = getSelectorIndex(abi, eventsCache, toSelector)
    if (!index) return abi.filter((item) => toSelector(item) === selector)
    return index.get(selector) ?? []
  })() as readonly AbiEvent[]
  if (bySelector.length > 0)
    return decodeBySelector({
      argTopics: topics.slice(1),
      data,
      items: bySelector,
      strict,
    }) as DecodeEventLogReturnType<abi, eventName, topics, data, strict>

  const events = abi.filter(
    (item): item is AbiEvent => item.type === 'event' && 'name' in item,
  )
  const candidates = anonymousCandidates(events, topics.length, eventName)
  if (candidates.length > 1)
    throw new AbiEventAmbiguityError(candidates.map((item) => item.name))
  const abiItem = candidates[0]
  if (!abiItem) {
    if (!signature) throw new AbiEventSignatureEmptyTopicsError({ docsPath })
    throw new AbiEventSignatureNotFoundError(signature, { docsPath })
  }

  return decodeMatchedEventLog({
    argTopics: topics,
    data,
    plan: toEventPlan(abiItem),
    strict,
  }) as DecodeEventLogReturnType<abi, eventName, topics, data, strict>
}

function toSelector(item: Abi[number]) {
  if (item.type !== 'event' || !('name' in item) || item.anonymous)
    return undefined
  return toEventSelector(formatAbiItem(item) as EventDefinition)
}

/**
 * An event parsed once, so decoding many logs against it skips re-reading its
 * inputs and recomputing its selector.
 *
 * @internal
 */
export type EventPlan = {
  abiItem: AbiEvent
  /** Indexed inputs with their argument index and topic shortcut. */
  indexedInputs: readonly [
    param: AbiParameter,
    argIndex: number,
    topicKind: TopicKind,
  ][]
  isUnnamed: boolean
  nonIndexedInputs: readonly AbiParameter[]
  /** Selector as `decodeEventLog` computes it, filled on first use. */
  selector: Hex | undefined
}

/**
 * How an indexed topic decodes: as is (hashed types), read directly
 * (`address`, wide `uint`, `bytesN`), or through `decodeAbiParameters`.
 */
type TopicKind = 'address' | 'bytes' | 'decode' | 'hashed' | 'uint'

/** @internal */
export function toEventPlan(abiItem: AbiEvent): EventPlan {
  const { inputs } = abiItem
  const isUnnamed = inputs?.some((x) => !('name' in x && x.name))
  return {
    abiItem,
    indexedInputs: inputs
      .map((x, i) => [x, i] as const)
      .filter(([x]) => 'indexed' in x && x.indexed)
      .map(([x, i]) => [x, i, topicKind(x)] as const),
    isUnnamed,
    nonIndexedInputs: inputs.filter((x) => !('indexed' in x && x.indexed)),
    selector: undefined,
  }
}

/**
 * Decodes a log against one event, as `decodeEventLog` does with an ABI that
 * holds only that event.
 *
 * @internal
 */
export function decodeEventLogWithPlan(
  plan: EventPlan,
  {
    data,
    eventName,
    strict,
    topics,
  }: {
    data: Hex | undefined
    eventName: string | undefined
    strict: boolean
    topics: readonly Hex[]
  },
): DecodeEventLogReturnType {
  const { abiItem } = plan
  const signature = topics[0]
  // `decodeEventLog` only considers events with a name.
  const events = 'name' in abiItem ? [abiItem] : []
  if (events.length > 0 && signature && !abiItem.anonymous) {
    plan.selector ??= toEventSelector(formatAbiItem(abiItem) as EventDefinition)
    if (signature.toLowerCase() === plan.selector)
      return decodeMatchedEventLog({
        argTopics: topics.slice(1),
        data,
        plan,
        strict,
      })
  }
  if (anonymousCandidates(events, topics.length, eventName).length === 0) {
    if (!signature) throw new AbiEventSignatureEmptyTopicsError({ docsPath })
    throw new AbiEventSignatureNotFoundError(signature, { docsPath })
  }
  return decodeMatchedEventLog({ argTopics: topics, data, plan, strict })
}

function anonymousCandidates(
  events: readonly AbiEvent[],
  topicCount: number,
  eventName: string | undefined,
) {
  // Nothing in a log identifies an anonymous event, so any log with the same
  // topic count fits it. Anonymous events are only considered when requested:
  // `eventName` names one, or every event in the ABI is anonymous. Otherwise a
  // log from another contract is decoded as the anonymous event.
  const requested = (() => {
    if (eventName) return events.filter((item) => item.name === eventName)
    if (events.every((item) => item.anonymous)) return events
    return []
  })()
  // `eventName` does not skip the arity check, or a same-name overload with
  // extra topics is guessed.
  return requested.filter(
    (item) => item.anonymous && indexedCount(item) === topicCount,
  )
}

function indexedCount(item: AbiEvent) {
  return item.inputs?.filter((input) => input.indexed).length ?? 0
}

function decodeBySelector({
  argTopics,
  data,
  items,
  strict,
}: {
  argTopics: readonly Hex[]
  data: Hex | undefined
  items: readonly AbiEvent[]
  strict: boolean
}): DecodeEventLogReturnType {
  if (items.length === 1)
    return decodeMatchedEventLog({
      argTopics,
      data,
      plan: toEventPlan(items[0]!),
      strict,
    })

  // Try each event sharing the selector until one decodes whole.
  let error: unknown
  for (const item of items) {
    try {
      return decodeMatchedEventLog({
        argTopics,
        data,
        plan: toEventPlan(item),
        strict: true,
      })
    } catch (err) {
      error ??= err
    }
  }
  if (strict) throw error

  // None of them fits the log, so partially decode the first match.
  return decodeMatchedEventLog({
    argTopics,
    data,
    plan: toEventPlan(items[0]!),
    strict: false,
  })
}

function decodeMatchedEventLog({
  argTopics,
  data,
  plan,
  strict,
}: {
  argTopics: readonly Hex[]
  data: Hex | undefined
  plan: EventPlan
  strict: boolean
}): DecodeEventLogReturnType {
  const { abiItem, indexedInputs, isUnnamed, nonIndexedInputs } = plan
  const { name, inputs } = abiItem

  const args: any = isUnnamed ? [] : {}

  // Decode topics (indexed args).
  const missingIndexedInputs: [AbiParameter, number][] = []

  for (let i = 0; i < indexedInputs.length; i++) {
    const [param, argIndex, kind] = indexedInputs[i]!
    const topic = argTopics[i]
    if (!topic) {
      if (strict)
        throw new DecodeLogTopicsMismatch({
          abiItem,
          param: param as AbiParameter & { indexed: boolean },
        })
      // Track missing indexed inputs to decode from data when strict is false
      missingIndexedInputs.push([param, argIndex])
      continue
    }
    args[isUnnamed ? argIndex : param.name || argIndex] = decodeTopic(
      param,
      kind,
      topic,
    )
  }

  // Decode data (non-indexed args + missing indexed args when strict is false).

  // When strict is false, missing indexed inputs should be decoded from data
  const inputsToDecode = strict
    ? nonIndexedInputs
    : [...missingIndexedInputs.map(([param]) => param), ...nonIndexedInputs]

  if (inputsToDecode.length > 0) {
    if (data && data !== '0x') {
      try {
        const decodedData = decodeAbiParameters(
          inputsToDecode,
          data,
        ) as unknown[]
        if (decodedData) {
          let dataIndex = 0
          // First, assign missing indexed parameters (when strict is false)
          if (!strict) {
            for (const [param, argIndex] of missingIndexedInputs) {
              args[isUnnamed ? argIndex : param.name || argIndex] =
                decodedData[dataIndex++]
            }
          }
          // Then, assign non-indexed parameters
          if (isUnnamed) {
            for (let i = 0; i < inputs.length; i++)
              if (args[i] === undefined && dataIndex < decodedData.length)
                args[i] = decodedData[dataIndex++]
          } else
            for (let i = 0; i < nonIndexedInputs.length; i++)
              args[nonIndexedInputs[i]!.name!] = decodedData[dataIndex++]
        }
      } catch (err) {
        if (strict) {
          if (
            err instanceof AbiDecodingDataSizeTooSmallError ||
            err instanceof PositionOutOfBoundsError
          )
            throw new DecodeLogDataMismatch({
              abiItem,
              data: data,
              params: inputsToDecode,
              size: size(data),
            })
          throw err
        }
      }
    } else if (strict) {
      throw new DecodeLogDataMismatch({
        abiItem,
        data: '0x',
        params: inputsToDecode,
        size: 0,
      })
    }
  }

  return {
    eventName: name,
    args: Object.values(args).length > 0 ? args : undefined,
  } as DecodeEventLogReturnType
}

function topicKind(param: AbiParameter): TopicKind {
  const { type } = param
  if (typeof type !== 'string') return 'decode'
  // Dynamic types are indexed by their hash.
  if (
    type === 'string' ||
    type === 'bytes' ||
    type === 'tuple' ||
    type.match(/^(.*)\[(\d+)?\]$/)
  )
    return 'hashed'
  if (type === 'address') return 'address'
  if (bytesRegex.test(type)) return 'bytes'
  // Integers wider than 48 bits decode to a `bigint` of the whole word.
  const integer = integerRegex.exec(type)
  if (integer?.[1] === 'uint' && Number(integer[2] ?? 256) > 48) return 'uint'
  return 'decode'
}

const topicRegex = /^0x[0-9a-fA-F]{64}$/

function decodeTopic(param: AbiParameter, kind: TopicKind, value: Hex) {
  // A well-formed topic decodes to the same value read directly.
  if (kind !== 'decode' && kind !== 'hashed' && topicRegex.test(value)) {
    if (kind === 'address')
      return checksumAddress(`0x${value.slice(26).toLowerCase()}`)
    if (kind === 'uint') return BigInt(value)
    return value.slice(0, 2 + Number(param.type.slice(5)) * 2).toLowerCase()
  }
  // Dynamic types are indexed by their hash.
  if (
    param.type === 'string' ||
    param.type === 'bytes' ||
    param.type === 'tuple' ||
    param.type.match(/^(.*)\[(\d+)?\]$/)
  )
    return value
  const decodedArg = decodeAbiParameters([param], value) || []
  return decodedArg[0]
}

/** Error type thrown when an anonymous event log matches more than one event. */
export type AbiEventAmbiguityErrorType = AbiEventAmbiguityError & {
  name: 'AbiEventAmbiguityError'
}
/**
 * Thrown by {@link decodeEventLog} when an anonymous event log fits more than
 * one requested anonymous event with the same number of indexed inputs.
 */
export class AbiEventAmbiguityError extends BaseError {
  constructor(eventNames: readonly string[]) {
    // `eventName` cannot choose between overloads that share a name, so those
    // need an ABI narrowed to one event.
    const distinct = new Set(eventNames).size === eventNames.length
    super('Ambiguous anonymous event log.', {
      docsPath,
      metaMessages: [
        `Matched ${eventNames.map((name) => `\`${name}\``).join(', ')}.`,
        'These events take the same number of indexed topics.',
        distinct
          ? 'Pass `eventName` to choose one.'
          : 'Pass an `abi` that holds only the event to decode.',
      ],
      name: 'AbiEventAmbiguityError',
    })
  }
}

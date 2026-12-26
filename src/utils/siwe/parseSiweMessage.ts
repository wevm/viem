import type { Address } from 'abitype'

import type { ExactPartial, Prettify } from '../../types/utils.js'
import type { SiweMessage } from './types.js'
import { getSiweAuthority } from './utils.js'

const siweDateTimeRegex =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d+)?(Z|[+-]\d{2}:\d{2})$/

function isValidSiweDateTime(value: string): boolean {
  const match = value.match(siweDateTimeRegex)
  if (!match) return false
  if (Number.isNaN(new Date(value).getTime())) return false
  // JS Date rolls over out-of-range parts (`2023-02-30` becomes March 2), so
  // check that each part survives a round trip.
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map(Number)
  const date = new Date(0)
  date.setUTCFullYear(year!, month! - 1, day!)
  date.setUTCHours(hour!, minute!, second!)
  return (
    date.getUTCMonth() === month! - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second
  )
}

function parseSiweDateTime(value: string): Date {
  // Reject non-RFC-3339 / non-EIP-4361 date-time strings before Date coercion
  // (JS Date accepts many non-SIWE forms that would otherwise look "valid").
  if (!isValidSiweDateTime(value)) return new Date(Number.NaN)
  return new Date(value)
}

/**
 * @description Parses EIP-4361 formatted message into message fields object.
 *
 * The message can be the prefix (up to the statement), the suffix (from `URI`),
 * or both. Returns an empty object when the message has any other text, such as
 * fields that are out of order, a line between the address and `URI`, or text
 * after the last field.
 *
 * @see https://eips.ethereum.org/EIPS/eip-4361
 *
 * @returns EIP-4361 fields object
 */
export function parseSiweMessage(
  message: string,
): Prettify<ExactPartial<SiweMessage>> {
  const prefixMatch = message.match(prefixRegex)
  const { scheme, statement, ...prefix } = (prefixMatch?.groups ?? {}) as {
    address: Address
    domain: string
    scheme?: string
    statement?: string
  }
  if (prefixMatch && !getSiweAuthority(prefix.domain, scheme)) return {}
  // The suffix starts where the prefix ends. Without a statement, the prefix
  // is followed by one more line feed (as `createSiweMessage` emits) or by none.
  const rest = (() => {
    const rest = message.slice(prefixMatch?.[0].length ?? 0)
    if (prefixMatch && statement === undefined && rest.startsWith('\n'))
      return rest.slice(1)
    return rest
  })()
  const suffixMatch = rest.match(suffixRegex)
  if (rest && !suffixMatch) return {}
  const {
    chainId,
    expirationTime,
    issuedAt,
    notBefore,
    requestId,
    resources: resources_,
    ...suffix
  } = (suffixMatch?.groups ?? {}) as {
    chainId: string
    expirationTime?: string
    issuedAt?: string
    nonce: string
    notBefore?: string
    requestId?: string
    resources?: string
    uri: string
    version: '1'
  }
  const resources = resources_?.split('\n- ').slice(1)
  // A `Chain ID` above `Number.MAX_SAFE_INTEGER` would round to another number,
  // so omit it instead of returning a chain the message does not name.
  const chainIdNumber = Number(chainId)
  return {
    ...prefix,
    ...suffix,
    ...(chainId && Number.isSafeInteger(chainIdNumber)
      ? { chainId: chainIdNumber }
      : {}),
    ...(expirationTime
      ? { expirationTime: parseSiweDateTime(expirationTime) }
      : {}),
    ...(issuedAt ? { issuedAt: parseSiweDateTime(issuedAt) } : {}),
    ...(notBefore ? { notBefore: parseSiweDateTime(notBefore) } : {}),
    ...(requestId !== undefined ? { requestId } : {}),
    ...(resources ? { resources } : {}),
    ...(scheme ? { scheme } : {}),
    ...(statement !== undefined ? { statement } : {}),
  }
}

// https://regexr.com/80gdj
const prefixRegex =
  /^(?:(?<scheme>[a-zA-Z][a-zA-Z0-9+\-.]*):\/\/)?(?<domain>(?:(?:[a-zA-Z0-9\-._~!$&'()*+,;=:]|%[0-9a-fA-F]{2})*@)?(?:\[[a-zA-Z0-9\-._~!$&'()*+,;=:]+\]|(?:[a-zA-Z0-9\-._~!$&'()*+,;=]|%[0-9a-fA-F]{2})+)(?::[0-9]{1,5})?) (?:wants you to sign in with your Ethereum account:\n)(?<address>0x[a-fA-F0-9]{40})\n\n(?:(?<statement>.*)\n\n)?/

// Matches the whole input, from `URI` to the last field.
const suffixRegex =
  /^(?:URI: (?<uri>.+))\n(?:Version: (?<version>.+))\n(?:Chain ID: (?<chainId>\d+))\n(?:Nonce: (?<nonce>[a-zA-Z0-9]+))\n(?:Issued At: (?<issuedAt>.+))(?:\nExpiration Time: (?<expirationTime>.+))?(?:\nNot Before: (?<notBefore>.+))?(?:\nRequest ID: (?<requestId>.*))?(?:\nResources:(?<resources>(?:\n- .+)*))?$/

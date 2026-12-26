import type { Address } from 'abitype'

import type { ExactPartial } from '../../types/utils.js'
import { isAddress } from '../address/isAddress.js'
import { isAddressEqual } from '../address/isAddressEqual.js'
import type { SiweMessage } from './types.js'
import { getSiweAuthority, isUri } from './utils.js'

export type ValidateSiweMessageParameters = {
  /**
   * Ethereum address to check against.
   */
  address?: Address | undefined
  /**
   * [EIP-155](https://eips.ethereum.org/EIPS/eip-155) Chain ID to check against.
   */
  chainId?: number | undefined
  /**
   * [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986) authority to check against.
   */
  domain?: string | undefined
  /**
   * EIP-4361 message fields.
   */
  message: ExactPartial<SiweMessage>
  /**
   * Random string to check against.
   */
  nonce?: string | undefined
  /**
   * [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986#section-3.1) URI scheme to check against.
   */
  scheme?: string | undefined
  /**
   * Current time to check optional `expirationTime` and `notBefore` fields.
   *
   * @default new Date()
   */
  time?: Date | undefined
}

export type ValidateSiweMessageReturnType = boolean

/**
 * @description Validates EIP-4361 message.
 *
 * @see https://eips.ethereum.org/EIPS/eip-4361
 */
export function validateSiweMessage(
  parameters: ValidateSiweMessageParameters,
): ValidateSiweMessageReturnType {
  const {
    address,
    chainId,
    domain,
    message,
    nonce,
    scheme,
    time = new Date(),
  } = parameters

  // `0` is a valid chain ID and `''` never matches a real field, so compare
  // against `undefined`: an empty expected value fails rather than skips the check.
  if (chainId !== undefined && message.chainId !== chainId) return false
  if (message.domain !== undefined) {
    const authority = getSiweAuthority(message.domain, message.scheme)
    if (authority === undefined) return false
    if (domain !== undefined && authority !== domain) return false
  } else if (domain !== undefined) return false
  if (nonce !== undefined && message.nonce !== nonce) return false
  // EIP-4361: if `scheme` is not specified, HTTPS is assumed by default.
  if (scheme !== undefined && (message.scheme ?? 'https') !== scheme)
    return false

  // EIP-4361 requires `nonce = 8*( ALPHA / DIGIT )` and `version = "1"`.
  if (message.nonce !== undefined && !nonceRegex.test(message.nonce))
    return false
  if (message.version !== undefined && message.version !== '1') return false
  // EIP-4361 requires `uri` and every resource to be RFC 3986 URIs.
  if (message.uri !== undefined && !isUri(message.uri)) return false
  if (message.resources?.some((resource) => !isUri(resource))) return false

  // Invalid `time` makes both lifetime comparisons false in JS; reject first.
  if (Number.isNaN(time.getTime())) return false

  // Invalid Date (e.g. non-RFC-3339 SIWE timestamp coerced at parse) is truthy;
  // comparisons against it are always false and previously skipped checks.
  if (message.issuedAt && Number.isNaN(message.issuedAt.getTime())) return false
  if (message.expirationTime) {
    if (Number.isNaN(message.expirationTime.getTime())) return false
    if (time >= message.expirationTime) return false
  }
  if (message.notBefore) {
    if (Number.isNaN(message.notBefore.getTime())) return false
    if (time < message.notBefore) return false
  }

  try {
    if (!message.address) return false
    if (!isAddress(message.address, { strict: false })) return false
    if (address !== undefined && !isAddressEqual(message.address, address))
      return false
  } catch {
    return false
  }

  return true
}

const nonceRegex = /^[a-zA-Z0-9]{8,}$/

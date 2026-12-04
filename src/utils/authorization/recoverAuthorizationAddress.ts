import type { Address } from 'abitype'

import { BaseError } from '../../errors/base.js'
import {
  InvalidYParityError,
  type InvalidYParityErrorType,
} from '../../errors/transaction.js'
import type { ErrorType } from '../../errors/utils.js'
import type {
  Authorization,
  AuthorizationRequest,
  SignedAuthorization,
} from '../../types/authorization.js'
import type { ByteArray, Hex, Signature } from '../../types/misc.js'
import type { OneOf } from '../../types/utils.js'
import { isHex } from '../data/isHex.js'
import { hexToBigInt } from '../encoding/fromHex.js'
import { toHex } from '../encoding/toHex.js'
import {
  type RecoverAddressErrorType,
  recoverAddress,
} from '../signature/recoverAddress.js'
import {
  type HashAuthorizationErrorType,
  hashAuthorization,
} from './hashAuthorization.js'

export type RecoverAuthorizationAddressParameters<
  authorization extends OneOf<
    Authorization | AuthorizationRequest | SignedAuthorization
  > = OneOf<Authorization | AuthorizationRequest | SignedAuthorization>,
  //
  _signature = Hex | ByteArray | OneOf<Signature | SignedAuthorization>,
> = {
  /**
   * The Authorization object.
   *
   * - If an unsigned `authorization` is provided, the `signature` property is required.
   * - If a signed `authorization` is provided, the `signature` property does not need to be provided.
   */
  authorization:
    | authorization
    | OneOf<Authorization | AuthorizationRequest | SignedAuthorization>
} & (authorization extends SignedAuthorization
  ? {
      /** Signature of the Authorization. Not required if the `authorization` is signed. */
      signature?: _signature | undefined
    }
  : {
      /** Signature of the Authorization. Not required if the `authorization` is signed. */
      signature: _signature
    })

export type RecoverAuthorizationAddressReturnType = Address

export type RecoverAuthorizationAddressErrorType =
  | HashAuthorizationErrorType
  | InvalidYParityErrorType
  | InvalidSValueErrorType
  | RecoverAddressErrorType
  | ErrorType

export async function recoverAuthorizationAddress<
  const authorization extends OneOf<
    Authorization | AuthorizationRequest | SignedAuthorization
  >,
>(
  parameters: RecoverAuthorizationAddressParameters<authorization>,
): Promise<RecoverAuthorizationAddressReturnType> {
  const { authorization } = parameters
  const signature = (parameters.signature ?? authorization) as Signature

  // EIP-7702 recovers the authority with `y_parity` as the raw recovery id, so a
  // tuple with any other `yParity` (such as 27 or 28) has no authority.
  if (
    typeof signature === 'object' &&
    typeof signature.yParity === 'number' &&
    signature.yParity !== 0 &&
    signature.yParity !== 1
  )
    throw new InvalidYParityError({ yParity: BigInt(signature.yParity) })

  // Recover first so a malformed signature fails with its own error.
  const address = await recoverAddress({
    hash: hashAuthorization(authorization as AuthorizationRequest),
    signature,
  })

  // EIP-7702 also requires `s <= secp256k1n / 2`, so a tuple with a larger `s` has
  // no authority, although `secp256k1n - s` with the other `yParity` recovers one.
  const s = (() => {
    if (typeof signature === 'object' && 's' in signature)
      return hexToBigInt(signature.s)
    const signatureHex = isHex(signature) ? signature : toHex(signature)
    return hexToBigInt(`0x${signatureHex.slice(66, 130)}`)
  })()
  if (s > secp256k1HalfN) throw new InvalidSValueError({ s })

  return address
}

/** `secp256k1n / 2`, the largest `s` that EIP-2 allows. */
const secp256k1HalfN =
  0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0n

export type InvalidSValueErrorType = InvalidSValueError & {
  name: 'InvalidSValueError'
}
export class InvalidSValueError extends BaseError {
  constructor({ s }: { s: bigint }) {
    super(
      `Invalid \`s\` value "${s}". Expected a value of at most secp256k1n / 2.`,
      { name: 'InvalidSValueError' },
    )
  }
}

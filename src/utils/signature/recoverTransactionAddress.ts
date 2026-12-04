import type { Address } from 'abitype'
import { BaseError } from '../../errors/base.js'
import {
  InvalidSValueError,
  type InvalidSValueErrorType,
} from '../../errors/transaction.js'
import type { ErrorType } from '../../errors/utils.js'
import type { ByteArray, Hex, Signature } from '../../types/misc.js'
import type { TransactionSerialized } from '../../types/transaction.js'
import { isHex } from '../data/isHex.js'
import { hexToBigInt } from '../encoding/fromHex.js'
import { toHex } from '../encoding/toHex.js'
import { type Keccak256ErrorType, keccak256 } from '../hash/keccak256.js'
import { parseTransaction } from '../transaction/parseTransaction.js'
import {
  type SerializeTransactionErrorType,
  serializeTransaction,
} from '../transaction/serializeTransaction.js'
import {
  type RecoverAddressErrorType,
  recoverAddress,
} from './recoverAddress.js'
import type { SerializeSignatureErrorType } from './serializeSignature.js'

export type RecoverTransactionAddressParameters = {
  serializedTransaction: TransactionSerialized
  signature?: Hex | ByteArray | Signature
}

export type RecoverTransactionAddressReturnType = Address

export type RecoverTransactionAddressErrorType =
  | UnsupportedTransactionTypeError
  | InvalidSValueErrorType
  | SerializeTransactionErrorType
  | RecoverAddressErrorType
  | Keccak256ErrorType
  | SerializeSignatureErrorType
  | ErrorType

export async function recoverTransactionAddress(
  parameters: RecoverTransactionAddressParameters,
): Promise<RecoverTransactionAddressReturnType> {
  const { serializedTransaction, signature: signature_ } = parameters

  const transaction = parseTransaction(serializedTransaction)

  if ('frames' in transaction) throw new UnsupportedTransactionTypeError()

  const signature = signature_ ?? {
    r: transaction.r!,
    s: transaction.s!,
    v: transaction.v!,
    yParity: transaction.yParity!,
  }

  const serialized = serializeTransaction({
    ...transaction,
    r: undefined,
    s: undefined,
    v: undefined,
    yParity: undefined,
    sidecars: undefined,
  })

  // Recover first so a malformed signature fails with its own error.
  const address = await recoverAddress({
    hash: keccak256(serialized),
    signature,
  })

  // EIP-2: since Homestead, a transaction signature with `s > secp256k1n / 2` is
  // invalid. Typed and EIP-155 transactions all postdate Homestead. A legacy
  // transaction without a chain id may predate it, so it is not checked.
  if (transaction.type !== 'legacy' || transaction.chainId !== undefined) {
    const s = (() => {
      if (typeof signature === 'object' && 's' in signature)
        return hexToBigInt(signature.s)
      const signatureHex = isHex(signature) ? signature : toHex(signature)
      return hexToBigInt(`0x${signatureHex.slice(66, 130)}`)
    })()
    if (s > secp256k1HalfN) throw new InvalidSValueError({ s })
  }

  return address
}

/** Cannot recover a single signer from an EIP-8141 transaction. */
class UnsupportedTransactionTypeError extends BaseError {
  override readonly name =
    'RecoverTransactionAddress.UnsupportedTransactionTypeError'

  constructor() {
    super('Cannot recover a single signer from an EIP-8141 transaction.')
  }
}
/** `secp256k1n / 2`, the largest `s` that EIP-2 allows. */
const secp256k1HalfN =
  0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0n

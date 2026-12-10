// TODO: Find opportunities to make this file less duplicated + more simplified with Viem v3.

import type { Address } from 'abitype'
import * as Hex from 'ox/Hex'
import * as Signature from 'ox/Signature'
import {
  AccountConfig,
  type AccountOperation,
  type AccountSimulation,
  type AuthorizationTempo,
  type KeyAuthorization,
  type TransactionReceipt as ox_TransactionReceipt,
  SignatureEnvelope,
  type TempoAddress,
  TxEnvelopeTempo as TxTempo,
} from 'ox/tempo'
import type { Account } from '../accounts/types.js'
import type {
  SignedAuthorization,
  SignedAuthorizationList,
} from '../types/authorization.js'
import type { ExtractCapabilities } from '../types/capabilities.js'
import type { FeeValuesEIP1559 } from '../types/fee.js'
import type { Signature as viem_Signature } from '../types/misc.js'
import type {
  RpcTransaction as viem_RpcTransaction,
  RpcTransactionRequest as viem_RpcTransactionRequest,
} from '../types/rpc.js'
import type {
  AccessList,
  TransactionBase,
  TransactionRequestBase,
  TransactionSerializableBase,
  TransactionSerializedGeneric,
  Transaction as viem_Transaction,
  TransactionReceipt as viem_TransactionReceipt,
  TransactionRequest as viem_TransactionRequest,
  TransactionSerializable as viem_TransactionSerializable,
  TransactionSerialized as viem_TransactionSerialized,
  TransactionType as viem_TransactionType,
} from '../types/transaction.js'
import type {
  ExactPartial,
  OneOf,
  PartialBy,
  UnionOmit,
} from '../types/utils.js'
import { getTransactionType as viem_getTransactionType } from '../utils/transaction/getTransactionType.js'
import {
  type ParseTransactionReturnType,
  parseTransaction as viem_parseTransaction,
} from '../utils/transaction/parseTransaction.js'
import { serializeTransaction as viem_serializeTransaction } from '../utils/transaction/serializeTransaction.js'
import type { RootAccount } from './Account.js'
import { parseApproval } from './accounts/Signature.js'

export type Transaction<
  bigintType = bigint,
  numberType = number,
  pending extends boolean = false,
> = OneOf<
  | viem_Transaction<bigintType, numberType, pending>
  | TransactionTempo<bigintType, numberType, pending>
>
export type TransactionRpc<pending extends boolean = false> = OneOf<
  | viem_RpcTransaction<pending>
  | (Omit<
      TransactionTempo<Hex.Hex, Hex.Hex, pending, '0x76'>,
      'authorizationList' | 'keyAuthorization' | 'signature'
    > & {
      authorizationList?: AuthorizationTempo.ListRpc | undefined
      keyAuthorization?: KeyAuthorization.Rpc | null | undefined
      operation?: AccountOperation.TransactionRpc | undefined
      signature: SignatureEnvelope.SignatureEnvelopeRpc
    })
>

export type TransactionTempo<
  quantity = bigint,
  index = number,
  isPending extends boolean = boolean,
  type = 'tempo',
> = PartialBy<
  Omit<
    TransactionBase<quantity, index, isPending>,
    'input' | 'nonce' | 'value' | 'to'
  >,
  'r' | 's' | 'v' | 'yParity'
> & {
  accessList: AccessList
  authorizationList?: AuthorizationTempo.ListSigned<quantity, index> | undefined
  calls: readonly TxTempo.Call<quantity>[]
  chainId: index
  feeToken?: Address | undefined
  feePayerSignature?: viem_Signature | undefined
  keyAuthorization?: KeyAuthorization.Signed<quantity, index> | null | undefined
  operation?: AccountOperation.TransactionOperation | undefined
  /** Sequence number, or for expiring nonce transactions (TIP-1106) an opaque `uint64` discriminator, often above `Number.MAX_SAFE_INTEGER`. */
  nonce: quantity
  nonceKey?: quantity | undefined
  signature: SignatureEnvelope.SignatureEnvelope
  type: type
  validBefore?: index | undefined
  validAfter?: index | undefined
} & Omit<FeeValuesEIP1559<quantity>, 'gasPrice'> & {
    /** Effective gas price the transaction paid, once included. */
    gasPrice?: quantity | undefined
  }

export type TransactionRequest<
  bigintType = bigint,
  numberType = number,
> = OneOf<
  | viem_TransactionRequest<bigintType, numberType>
  | TransactionRequestTempo<bigintType, numberType>
>
export type TransactionRequestRpc = OneOf<
  | viem_RpcTransactionRequest
  | (Omit<
      TransactionRequestTempo<Hex.Hex, Hex.Hex, '0x76'>,
      'accountSimulation' | 'authorizationList' | 'keyAuthorizationSimulation'
    > & {
      aaAuthorizationList?: AuthorizationTempo.ListRpc | undefined
      /** Account simulation spec, named `configurableAccountSimulation` by the node. */
      configurableAccountSimulation?: AccountSimulation.Rpc | undefined
      /** Owner quorum simulation spec of the account signing `keyAuthorization`. */
      keyAuthorizationSimulation?: AccountSimulation.Rpc | undefined
    })
>

export type TransactionReceipt<
  quantity = bigint,
  index = number,
  status = 'success' | 'reverted' | 'pending',
  type = TransactionType,
  operation = AccountOperation.TransactionOperation,
> = viem_TransactionReceipt<quantity, index, status, type> & {
  feePayer?: Address | undefined
  feeToken?: Address | undefined
  operation?: operation | undefined
}

export type TransactionReceiptRpc = TransactionReceipt<
  Hex.Hex,
  Hex.Hex,
  ox_TransactionReceipt.RpcStatus | 'pending',
  ox_TransactionReceipt.RpcType,
  AccountOperation.TransactionRpc
>

export type TransactionRequestTempo<
  quantity = bigint,
  index = number,
  type = 'tempo',
> = TransactionRequestBase<quantity, index, type> &
  ExactPartial<FeeValuesEIP1559<quantity>> & {
    accessList?: AccessList | undefined
    accountSimulation?: AccountSimulation.Spec | undefined
    authorizationList?:
      | readonly (
          | AuthorizationTempo.Signed<quantity, index>
          | SignedAuthorization<index>
        )[]
      | undefined
    calls?: readonly TxTempo.Call<quantity, TempoAddress.Address>[] | undefined
    capabilities?: ExtractCapabilities<'fillTransaction', 'Request'> | undefined
    /** Fee-payer account, external relay URL, or sponsorship preference. */
    feePayer?: Account | boolean | string | undefined
    feeToken?: TempoAddress.Address | bigint | undefined
    /**
     * Hash of a stored configurable account operation to approve. With an owner account as
     * `account` and no `owner`, the operation names the configurable account.
     */
    hash?: Hex.Hex | undefined
    keyAuthorization?: KeyAuthorization.Signed<quantity, index> | undefined
    /**
     * Owner quorum to model, for gas estimation, in place of the signature of
     * `keyAuthorization` while its configurable account signer (TIP-1111) has
     * not reached its threshold. `signer` is the account that signs it.
     */
    keyAuthorizationSimulation?: AccountSimulation.Spec | undefined
    /** Nonce lane, or `'expiring'` for time-bounded transactions. `nonce` can distinguish otherwise identical expiring transactions. */
    nonceKey?: 'expiring' | quantity | undefined
    owner?: RootAccount | undefined
    signatures?: readonly SignatureEnvelope.Serialized[] | undefined
    validBefore?: index | undefined
    validAfter?: index | undefined
  }

export type TransactionSerializable = OneOf<
  viem_TransactionSerializable | TransactionSerializableTempo
>

export type TransactionSerializableTempo<
  quantity = bigint,
  index = number,
> = TransactionSerializableBase<quantity, index> &
  ExactPartial<FeeValuesEIP1559<quantity>> & {
    accessList?: AccessList | undefined
    authorizationList?: SignedAuthorizationList<index> | undefined
    calls: readonly TxTempo.Call<quantity>[]
    chainId: number
    feeToken?: Address | bigint | undefined
    feePayerSignature?: viem_Signature | null | undefined
    keyAuthorization?: KeyAuthorization.Signed<quantity, index> | undefined
    keyAuthorizationSimulation?: AccountSimulation.Spec | undefined
    nonceKey?: quantity | undefined
    owner?: RootAccount | undefined
    signature?: SignatureEnvelope.SignatureEnvelope<quantity, index> | undefined
    validBefore?: index | undefined
    validAfter?: index | undefined
    type?: 'tempo' | undefined
  } & (
    | {
        from: Address
        accountSimulation?: AccountSimulation.Spec | undefined
        signatures?: readonly SignatureEnvelope.Serialized[] | undefined
      }
    | {
        from?: Address | undefined
        accountSimulation?: undefined
        signatures?: readonly SignatureEnvelope.Serialized[] | undefined
      }
    | {
        from?: Address | undefined
        accountSimulation?: AccountSimulation.Spec | undefined
        signatures?: undefined
      }
  )

export type TransactionSerialized<
  type extends TransactionType = TransactionType,
> = viem_TransactionSerialized<type> | TransactionSerializedTempo

export type TransactionSerializedTempo = `0x76${string}`
export type TransactionSerializedFeePayer = `0x78${string}`

export type TransactionType = viem_TransactionType | 'tempo'

/** Longest distance, in seconds, between now and an expiring nonce transaction's `validBefore`. */
export const expiringNonceMaxExpiry = 300

export function getType(
  transaction: Record<string, unknown>,
): Transaction['type'] {
  const account = transaction.account as
    | { keyType?: string | undefined; source?: string | undefined }
    | undefined
  if (
    (account?.keyType && account.keyType !== 'secp256k1') ||
    account?.source === 'accessKey' ||
    account?.source === 'configurable' ||
    (Array.isArray(transaction.authorizationList) &&
      transaction.authorizationList.some(
        (authorization) =>
          typeof authorization === 'object' &&
          authorization !== null &&
          'signature' in authorization,
      )) ||
    typeof transaction.calls !== 'undefined' ||
    typeof transaction.feePayer !== 'undefined' ||
    typeof transaction.feePayerSignature !== 'undefined' ||
    typeof transaction.feeToken !== 'undefined' ||
    typeof transaction.keyAuthorization !== 'undefined' ||
    typeof transaction.accountSimulation !== 'undefined' ||
    typeof transaction.keyAuthorizationSimulation !== 'undefined' ||
    typeof transaction.nonceKey !== 'undefined' ||
    typeof transaction.owner !== 'undefined' ||
    typeof transaction.signature !== 'undefined' ||
    typeof transaction.signatures !== 'undefined' ||
    typeof transaction.validBefore !== 'undefined' ||
    typeof transaction.validAfter !== 'undefined'
  )
    return 'tempo' as never
  if (transaction.type) return transaction.type as never
  return viem_getTransactionType(transaction) as never
}

export function isTempo(transaction: Record<string, unknown>) {
  try {
    const type = getType(transaction)
    return type === 'tempo'
  } catch {
    return false
  }
}

export function deserialize<
  const serialized extends TransactionSerializedGeneric,
>(serializedTransaction: serialized): deserialize.ReturnValue<serialized> {
  const type = Hex.slice(serializedTransaction, 0, 1)
  if (type === '0x76' || type === '0x78')
    return deserializeTempo(serializedTransaction as `0x76${string}`) as never
  return viem_parseTransaction(serializedTransaction) as never
}

export declare namespace deserialize {
  export type ReturnValue<
    serialized extends
      TransactionSerializedGeneric = TransactionSerializedGeneric,
  > = serialized extends TransactionSerializedTempo
    ? Omit<TransactionSerializableTempo, 'authorizationList'> & {
        authorizationList?: AuthorizationTempo.ListSigned | undefined
      }
    : serialized extends TransactionSerializedFeePayer
      ? Omit<TransactionSerializableTempo, 'authorizationList'> & {
          authorizationList?: AuthorizationTempo.ListSigned | undefined
        }
      : ParseTransactionReturnType<serialized>
}

export async function serialize(
  transaction: OneOf<
    | viem_TransactionSerializable
    | (UnionOmit<TransactionSerializableTempo, 'authorizationList'> & {
        authorizationList?:
          | readonly (AuthorizationTempo.Signed | SignedAuthorization)[]
          | undefined
      })
  > & {
    feePayer?: Account | true | undefined
    from?: TempoAddress.Address | undefined
  },
  signature?:
    | OneOf<SignatureEnvelope.SignatureEnvelope | viem_Signature>
    | undefined,
) {
  // If the transaction is not a Tempo transaction, route to Viem serializer.
  if (!isTempo(transaction)) {
    if (signature && 'type' in signature && signature.type !== 'secp256k1')
      throw new Error(
        'Unsupported signature type. Expected `secp256k1` but got `' +
          signature.type +
          '`.',
      )
    if (signature && 'type' in signature) {
      const { r, s, yParity } = signature?.signature!
      return viem_serializeTransaction(transaction as never, {
        r: Hex.fromNumber(r, { size: 32 }),
        s: Hex.fromNumber(s, { size: 32 }),
        yParity,
      })
    }
    return viem_serializeTransaction(transaction as never, signature)
  }

  const type = getType(transaction)
  if (type === 'tempo') return serializeTempo(transaction as never, signature)

  throw new Error('Unsupported transaction type')
}

////////////////////////////////////////////////////////////////////////////////////
// Internal

/** @internal */
export function normalizeAuthorizationList(
  authorizationList:
    | readonly (AuthorizationTempo.Signed | SignedAuthorization)[]
    | undefined,
): AuthorizationTempo.ListSigned | undefined {
  if (!authorizationList) return undefined
  return authorizationList.map((authorization) => {
    if ('signature' in authorization && authorization.signature)
      return authorization
    const signed = authorization as SignedAuthorization
    const yParity =
      signed.yParity !== undefined
        ? Number(signed.yParity)
        : signed.v === 28n || signed.v === 1n
          ? 1
          : 0
    return {
      address: signed.address,
      chainId: signed.chainId,
      nonce: BigInt(signed.nonce),
      signature: SignatureEnvelope.from({
        r: BigInt(signed.r),
        s: BigInt(signed.s),
        yParity,
      }),
    }
  })
}

/** @internal */
function deserializeTempo(
  serializedTransaction: TransactionSerializedTempo,
): Omit<TransactionSerializableTempo, 'authorizationList'> & {
  authorizationList?: AuthorizationTempo.ListSigned | undefined
} {
  const { feePayerSignature, nonce, ...tx } = TxTempo.deserialize(
    serializedTransaction,
  )
  return {
    ...tx,
    nonce: Number(nonce ?? 0n),
    feePayerSignature: feePayerSignature
      ? {
          r: Hex.fromNumber(feePayerSignature.r, { size: 32 }),
          s: Hex.fromNumber(feePayerSignature.s, { size: 32 }),
          yParity: feePayerSignature.yParity,
        }
      : feePayerSignature,
  }
}

/** @internal */
async function serializeTempo(
  transaction: TransactionSerializableTempo & {
    feePayer?: Account | true | undefined
    from?: Address | undefined
  },
  sig?: OneOf<SignatureEnvelope.SignatureEnvelope | viem_Signature> | undefined,
) {
  // Track caller signatures separately from synthesized owner approvals.
  const signature_provided = (() => {
    if (transaction.signature) return transaction.signature
    if (sig && 'type' in sig) return sig as SignatureEnvelope.SignatureEnvelope
    if (sig)
      return SignatureEnvelope.from({
        r: BigInt(sig.r!),
        s: BigInt(sig.s!),
        yParity: Number(sig.yParity!),
      })
    return undefined
  })()

  const {
    authorizationList,
    chainId,
    feePayer,
    accountSimulation,
    keyAuthorizationSimulation: _keyAuthorizationSimulation,
    nonce,
    owner: _owner,
    ...rest
  } = transaction

  const feePayerSignature = (() => {
    const feePayerSignature = transaction.feePayerSignature
    if (feePayerSignature)
      return {
        r: BigInt(feePayerSignature.r!),
        s: BigInt(feePayerSignature.s!),
        yParity: Number(feePayerSignature.yParity),
      }
    if (feePayerSignature === null || feePayer) return null
    return undefined
  })()
  const hasPrefilledFeePayerSignature =
    typeof transaction.feePayerSignature !== 'undefined' &&
    transaction.feePayerSignature !== null
  const hasSenderSignature =
    typeof signature_provided !== 'undefined' ||
    Boolean(accountSimulation && transaction.signatures)
  // Sponsorship sender signatures omit `feeToken`.
  const shouldStripFeeTokenForSponsorship =
    // Relay fills a partial sender envelope first.
    (feePayer === true && (!hasSenderSignature || !feePayerSignature)) ||
    // Local fee-payer accounts sign after sender serialization.
    (typeof feePayer === 'object' && !hasSenderSignature) ||
    // Filled transactions can already include fee-payer approval.
    (!hasSenderSignature && hasPrefilledFeePayerSignature)

  const authorizationList_ox = normalizeAuthorizationList(authorizationList)
  const transaction_ox = {
    ...rest,
    ...(authorizationList_ox
      ? { authorizationList: authorizationList_ox }
      : {}),
    calls: rest.calls?.length
      ? rest.calls
      : [
          {
            to:
              rest.to ||
              (!rest.data || rest.data === '0x'
                ? '0x0000000000000000000000000000000000000000'
                : undefined),
            value: rest.value,
            data: rest.data,
          },
        ],
    chainId: Number(chainId),
    feePayerSignature,
    type: 'tempo',
    ...(nonce ? { nonce: BigInt(nonce) } : {}),
  } satisfies TxTempo.TxEnvelopeTempo

  // Sender does not commit to `feeToken` under sponsorship. Strip it
  // for the sender sign payload and the partial sponsorship handoff envelope.
  // Keep it only on the final broadcast envelope so the chain can verify
  // the fee payer.
  const transaction_sender_ox = { ...transaction_ox }
  if (shouldStripFeeTokenForSponsorship) delete transaction_sender_ox.feeToken

  // Combine owner approvals before fee-payer handling.
  const signature = (() => {
    if (signature_provided) return signature_provided
    if (!accountSimulation || !transaction.signatures) return undefined

    const signatures = transaction.signatures.map((approval) =>
      parseApproval(approval),
    )
    const config = AccountConfig.from(accountSimulation.config)
    const account = transaction.from
    if (!account)
      throw new Error('A configurable account sender is required for signing.')
    const { signer = account } = accountSimulation
    // A configurable access key (TIP-1111) approves the keychain digest bound to the sender.
    const delegated = signer.toLowerCase() !== account.toLowerCase()
    const payload = TxTempo.getSignPayload(
      TxTempo.from(transaction_sender_ox),
      delegated ? { from: account } : {},
    )
    const sorted = SignatureEnvelope.sortApprovals({
      account: signer,
      config,
      payload,
      signatures,
    })
    const inner = SignatureEnvelope.from({
      account: signer,
      config,
      signatures: sorted,
    })
    if (!delegated) return inner
    return SignatureEnvelope.from({
      inner,
      type: 'keychain',
      userAddress: account,
      version: 'v2',
    })
  })()

  if (signature && typeof transaction.feePayer === 'object') {
    const tx = TxTempo.from(transaction_ox, {
      signature,
    })

    const sender =
      transaction.from ??
      SignatureEnvelope.extractAddress({
        payload: TxTempo.getSignPayload(tx),
        root: true,
        signature,
      })

    const hash = TxTempo.getFeePayerSignPayload(tx, {
      sender,
    })

    const feePayerSignature = await transaction.feePayer.sign!({
      hash,
    })

    return TxTempo.serialize(tx, {
      feePayerSignature: Signature.from(feePayerSignature),
    })
  }

  if (feePayer === true || (!signature && hasPrefilledFeePayerSignature)) {
    // Fee payer signature was prefilled during `eth_fillTransaction` -- emit
    // a full envelope with both signatures to skip `eth_signRawTransaction`.
    if (signature && feePayerSignature)
      return TxTempo.serialize(transaction_sender_ox, {
        signature,
      })
    if (signature)
      return TxTempo.serialize(transaction_sender_ox, {
        format: 'feePayer',
        sender: transaction.from,
        signature,
      })
    return TxTempo.serialize(transaction_sender_ox, {
      feePayerSignature: null,
    })
  }

  return TxTempo.serialize(
    // If we have specified a fee payer, the user will not be signing over the fee token.
    // Defer the fee token signing to the fee payer. Once the fee payer has signed,
    // keep `feeToken` so the broadcast envelope carries the token the chain must charge.
    transaction_sender_ox,
    {
      feePayerSignature: undefined,
      signature,
    },
  )
}

// Export types required for inference.
// biome-ignore lint/performance/noBarrelFile: _
export {
  /** @deprecated */
  KeyAuthorization as z_KeyAuthorization,
  /** @deprecated */
  SignatureEnvelope as z_SignatureEnvelope,
  /** @deprecated */
  TxEnvelopeTempo as z_TxEnvelopeTempo,
} from 'ox/tempo'

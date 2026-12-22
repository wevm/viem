// TODO: Find opportunities to make this file less duplicated + more simplified with Viem v3.

import type { Address } from 'abitype'
import * as Hex from 'ox/Hex'
import {
  AccountOperation,
  Transaction as ox_Transaction,
  TransactionReceipt as ox_TransactionReceipt,
  TransactionRequest as ox_TransactionRequest,
} from 'ox/tempo'
import type { Account as viem_Account } from '../accounts/types.js'
import { parseAccount } from '../accounts/utils/parseAccount.js'
import type { Block } from '../types/block.js'
import type { RpcBlock } from '../types/rpc.js'
import { formatBlock as viem_formatBlock } from '../utils/formatters/block.js'
import { formatTransaction as viem_formatTransaction } from '../utils/formatters/transaction.js'
import { formatTransactionReceipt as viem_formatTransactionReceipt } from '../utils/formatters/transactionReceipt.js'
import { formatTransactionRequest as viem_formatTransactionRequest } from '../utils/formatters/transactionRequest.js'
import type { Account, ConfigurableAccount } from './Account.js'
import {
  isTempo,
  normalizeAuthorizationList,
  type Transaction,
  type TransactionReceipt,
  type TransactionReceiptRpc,
  type TransactionRequest,
  type TransactionRequestRpc,
  type TransactionRpc,
} from './Transaction.js'

export function formatBlock(block: RpcBlock): Block {
  const { transactions = [], ...rest } = block
  return {
    ...viem_formatBlock({ ...rest, transactions: [] }),
    transactions: transactions.map((transaction) =>
      typeof transaction === 'string'
        ? transaction
        : formatTransaction(transaction as never),
    ),
  } as never
}

export function formatTransaction(
  transaction: TransactionRpc,
): Transaction<bigint, number, boolean> {
  if (!isTempo(transaction)) return viem_formatTransaction(transaction as never)

  // TODO: upstream `blockTimestamp` formatting into `ox`.
  const blockTimestamp =
    transaction.blockTimestamp == null
      ? undefined
      : BigInt(transaction.blockTimestamp)
  const operation = transaction.operation
  const { feePayerSignature, nonce, ...tx } = ox_Transaction.fromRpc(
    transaction as never,
  ) as ox_Transaction.Tempo

  return {
    ...tx,
    accessList: tx.accessList!,
    ...(typeof blockTimestamp !== 'undefined' && { blockTimestamp }),
    feePayerSignature: feePayerSignature
      ? {
          r: Hex.fromNumber(feePayerSignature.r, { size: 32 }),
          s: Hex.fromNumber(feePayerSignature.s, { size: 32 }),
          v: BigInt(feePayerSignature.v ?? 27),
          yParity: feePayerSignature.yParity,
        }
      : undefined,
    nonce: nonce ?? 0n,
    operation: formatOperation(operation),
    typeHex:
      ox_Transaction.toRpcType[
        tx.type as keyof typeof ox_Transaction.toRpcType
      ],
    type: tx.type as 'tempo',
  }
}

export function formatTransactionReceipt(
  receipt: TransactionReceiptRpc,
): TransactionReceipt {
  const transactionReceipt = viem_formatTransactionReceipt(receipt as never)
  return {
    ...transactionReceipt,
    operation: formatOperation(receipt.operation),
    ...(receipt.type === ox_TransactionReceipt.toRpcType.tempo
      ? { type: 'tempo' }
      : {}),
    ...(receipt.status === 'pending'
      ? { status: 'pending', type: 'tempo' }
      : {}),
  } as never
}

/** Formats a transaction operation attached to an RPC result. */
function formatOperation(value: AccountOperation.TransactionRpc | undefined) {
  if (!value) return undefined
  const operation = AccountOperation.fromRpc(value)
  if (operation.type !== 'transaction')
    throw new Error('Expected an account transaction operation.')
  return operation
}

export function formatTransactionRequest(
  r: TransactionRequest,
  action?: string | undefined,
): TransactionRequestRpc {
  const request = r as TransactionRequest & {
    account?: viem_Account | Address | undefined
    feePayerSignature?:
      | { r: Hex.Hex; s: Hex.Hex; yParity: number; v?: number | undefined }
      | null
      | undefined
    keyData?: Hex.Hex | undefined
    keyId?: Address | undefined
    keyType?:
      | 'configurable'
      | 'mlDsa65'
      | 'p256'
      | 'secp256k1'
      | 'slhDsa128'
      | 'webAuthn'
      | undefined
    owner?: viem_Account | ConfigurableAccount | Address | undefined
    signatures?: unknown
  }
  const account = request.account
    ? parseAccount<Account | viem_Account | Address>(request.account)
    : undefined
  const owner = request.owner
    ? parseAccount<Account | ConfigurableAccount | viem_Account | Address>(
        request.owner,
      )
    : undefined

  if (owner?.type === 'json-rpc')
    throw new Error(
      'A local owner account is required to approve a configurable account transaction.',
    )

  // If the request is not a Tempo transaction, route to Viem formatter, keeping relay capabilities.
  if (!isTempo(request))
    return {
      ...viem_formatTransactionRequest(r as never, action),
      ...(request.capabilities ? { capabilities: request.capabilities } : {}),
    } as TransactionRequestRpc

  if (action)
    request.calls = request.calls ?? [
      {
        to:
          r.to ||
          (!r.data || r.data === '0x'
            ? '0x0000000000000000000000000000000000000000'
            : undefined),
        value: r.value,
        data: r.data,
      },
    ]

  // If we have marked the transaction as intended to be paid by a fee
  // payer (feePayer: true), we strip the fee token from the sender's
  // sign payload — per TIP-76 the sender does not commit to it; the fee
  // payer chooses and commits to the token via its own signature.
  //
  // Once the fee payer has signed (`feePayerSignature` is populated),
  // the relay has chosen a token and signed over it. The broadcast
  // envelope must therefore include `feeToken` so the chain can verify
  // the fee payer's signature and identify which token to charge.
  if (request.feePayer === true && !request.feePayerSignature)
    delete request.feeToken

  // Client-only TIP-1107 fields drive local signing and envelope assembly.
  const { owner: _owner, signatures: _signatures, ...rpcRequest } = request
  const authorizationList_ox = normalizeAuthorizationList(
    rpcRequest.authorizationList as never,
  )

  const { authorizationList, ...rpc } = ox_TransactionRequest.toRpc({
    ...rpcRequest,
    ...(authorizationList_ox
      ? { authorizationList: authorizationList_ox }
      : {}),
    type: 'tempo',
  } as never)

  if (action === 'estimateGas') {
    rpc.maxFeePerGas = undefined
    rpc.maxPriorityFeePerGas = undefined
  }

  // The node refuses to sign a request that models configurable account approvals.
  if (action === 'sendTransaction' || action === 'signTransaction') {
    rpc.configurableAccountSimulation = undefined
    rpc.keyAuthorizationSimulation = undefined
  }

  rpc.to = undefined
  rpc.data = undefined
  rpc.value = undefined

  // A call carries no key authorization, so the account's access key would fail
  // node validation until registered. Calls run as the account unless a key is given.
  const call = action === 'call'
  // A configurable access key (TIP-1111) signs as its `keyId` delegate, whichever owner approves.
  const delegate =
    !call &&
    account &&
    'accessKeyAddress' in account &&
    account.keyType === 'configurable'
      ? account
      : undefined
  const signer = call ? undefined : (delegate ?? owner ?? account)
  const keyType_request = formatKeyType(request.keyType)
  const [keyType, keyData] = (() => {
    if (delegate) return ['configurableAccount', undefined]
    const type = signer && 'keyType' in signer ? signer.keyType : signer?.source
    if (!type) return [keyType_request, shimKeyData(request.keyData)]
    if (type === 'webAuthn')
      // Send a 2-byte big-endian length hint (1400 = 0x0578) instead of a
      // 1400-byte dummy blob.  The node's gas estimator expects key_data to
      // be 1, 2, or 4 bytes encoding the desired WebAuthn signature size;
      // anything else falls back to the 800-byte default.
      return ['webAuthn', '0x0578']
    if (['mlDsa65', 'p256', 'secp256k1', 'slhDsa128'].includes(type))
      return [formatKeyType(type), undefined]
    return [keyType_request, shimKeyData(request.keyData)]
  })()

  const keyId =
    signer && 'accessKeyAddress' in signer
      ? signer.accessKeyAddress
      : request.keyId

  if (account) rpc.from = account.address

  return {
    ...rpc,
    // Override the core formatter's `authorizationList`, which drops nested Tempo signatures.
    ...(authorizationList
      ? { aaAuthorizationList: authorizationList, authorizationList: undefined }
      : {}),
    ...(request.capabilities ? { capabilities: request.capabilities } : {}),
    ...(keyData ? { keyData } : {}),
    ...(keyId ? { keyId } : {}),
    ...(keyType ? { keyType } : {}),
    // Keep client-only keys visible to `extract`; undefined values never reach JSON-RPC.
    ...(request.accountSimulation ? { accountSimulation: undefined } : {}),
    ...(request.owner ? { owner: undefined } : {}),
    ...(typeof request.feePayer !== 'undefined'
      ? {
          feePayer:
            typeof request.feePayer === 'object'
              ? parseAccount(request.feePayer)
              : request.feePayer,
        }
      : {}),
    ...('feePayerSignature' in request &&
    request.feePayerSignature !== undefined
      ? { feePayerSignature: request.feePayerSignature }
      : {}),
  } as never
}

/** Maps Viem key types to the node's RPC `SignatureType` names. */
function formatKeyType(keyType: string | undefined) {
  if (keyType === 'configurable') return 'configurableAccount'
  if (keyType === 'slhDsa128') return 'slhDsa128s'
  return keyType
}

/**
 * Auto-shim user-provided keyData that is longer than 4 bytes into a
 * 2-byte big-endian length hint.  The node gas estimator only accepts
 * 1, 2, or 4-byte key_data as a size hint; anything else silently falls
 * back to the 800-byte default.
 */
function shimKeyData(data: Hex.Hex | undefined): Hex.Hex | undefined {
  if (!data) return data
  const byteLength = (data.length - 2) / 2 // subtract "0x" prefix
  if (byteLength <= 4) return data
  return Hex.fromNumber(byteLength, { size: 2 })
}

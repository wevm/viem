import * as Frame from 'ox/Frame'
import * as FrameProof from 'ox/FrameProof'
import * as TransactionRequest_ox from 'ox/TransactionRequest'
import type { ErrorType } from '../../errors/utils.js'
import * as FrameTransaction from '../../frames/internal/transaction.js'
import type { Account } from '../../types/account.js'
import type { AuthorizationList } from '../../types/authorization.js'
import type {
  Chain,
  ExtractChainFormatterParameters,
} from '../../types/chain.js'
import type { ByteArray } from '../../types/misc.js'
import type {
  RpcAuthorizationList,
  RpcTransactionRequest,
} from '../../types/rpc.js'
import type { TransactionRequest } from '../../types/transaction.js'
import type { ExactPartial, UnionOmit } from '../../types/utils.js'
import { bytesToHex, numberToHex } from '../encoding/toHex.js'
import { type DefineFormatterErrorType, defineFormatter } from './formatter.js'

export type FormattedTransactionRequest<
  chain extends Chain | undefined = Chain | undefined,
> = ExtractChainFormatterParameters<
  chain,
  'transactionRequest',
  TransactionRequest
>

export type ExtractFormattedTransactionRequest<
  chain extends Chain | undefined,
  request extends { type?: string | undefined },
  ///
  _transactionRequest = UnionOmit<FormattedTransactionRequest<chain>, 'from'>,
  _transactionType = request['type'],
> = _transactionRequest extends { type?: infer type | undefined }
  ? Extract<_transactionType, type> extends never
    ? never
    : _transactionRequest
  : never

export const rpcTransactionType = {
  legacy: '0x0',
  eip2930: '0x1',
  eip1559: '0x2',
  eip4844: '0x3',
  eip7702: '0x4',
  eip8141: '0x6',
} as const

export type FormatTransactionRequestErrorType =
  | TransactionRequest_ox.toRpc.ErrorType
  | Frame.toRpc.ErrorType
  | FrameProof.toRpc.ErrorType
  | ErrorType

export function formatTransactionRequest(
  request_: ExactPartial<TransactionRequest> & {
    account?: Account | undefined
  },
  action?: string | undefined,
) {
  const request = FrameTransaction.resolve(request_)
  const rpcRequest = {} as RpcTransactionRequest

  if (typeof request.authorizationList !== 'undefined')
    rpcRequest.authorizationList = formatAuthorizationList(
      request.authorizationList,
    )
  if (typeof request.accessList !== 'undefined')
    rpcRequest.accessList = request.accessList
  if (typeof request.blobVersionedHashes !== 'undefined')
    rpcRequest.blobVersionedHashes = request.blobVersionedHashes
  if (typeof request.blobs !== 'undefined') {
    if (typeof request.blobs[0] !== 'string')
      rpcRequest.blobs = (request.blobs as ByteArray[]).map((x) =>
        bytesToHex(x),
      )
    else rpcRequest.blobs = request.blobs
  }
  if (
    (request.type === 'eip8141' || request.frames !== undefined) &&
    typeof request.chainId !== 'undefined'
  )
    rpcRequest.chainId = numberToHex(request.chainId)
  if (typeof request.data !== 'undefined') rpcRequest.data = request.data
  if (
    typeof request.frames !== 'undefined' ||
    typeof request.proofs !== 'undefined'
  ) {
    // Nodes fill and simulate unsigned protocol-verifier claims without their placeholder proofs.
    const proofs =
      action === 'sendTransaction'
        ? (request.proofs ?? [])
        : FrameTransaction.getSimulationProofs(request.proofs ?? [])
    rpcRequest.frames = [
      // Proofs travel as the leading proof frames.
      ...proofs.map((proof) => {
        const { executionGas, ...rest } = FrameProof.toRpc(proof)
        return proof.executionGas === undefined
          ? rest
          : { ...rest, executionGas }
      }),
      ...(request.frames ?? []).map((frame) => {
        const { executionGas, stateGas, ...rest } = Frame.toRpc(frame)
        return {
          ...rest,
          ...(frame.executionGas === undefined ? {} : { executionGas }),
          ...(frame.stateGas === undefined ? {} : { stateGas }),
        }
      }),
    ]
    rpcRequest.type = rpcTransactionType.eip8141
  }
  if (request.account) rpcRequest.from = request.account.address
  if (typeof request.from !== 'undefined') rpcRequest.from = request.from
  if (typeof request.gas !== 'undefined')
    rpcRequest.gas = numberToHex(request.gas)
  if (typeof request.gasPrice !== 'undefined')
    rpcRequest.gasPrice = numberToHex(request.gasPrice)
  if (typeof request.maxFee !== 'undefined')
    rpcRequest.maxFee = numberToHex(request.maxFee)
  if (typeof request.maxFeePerBlobGas !== 'undefined')
    rpcRequest.maxFeePerBlobGas = numberToHex(request.maxFeePerBlobGas)
  if (typeof request.maxFeePerGas !== 'undefined')
    rpcRequest.maxFeePerGas = numberToHex(request.maxFeePerGas)
  if (typeof request.maxPriorityFeePerGas !== 'undefined')
    rpcRequest.maxPriorityFeePerGas = numberToHex(request.maxPriorityFeePerGas)
  if (typeof request.nonce !== 'undefined')
    rpcRequest.nonce = numberToHex(request.nonce)
  if (
    request.frames ||
    request.proofs ||
    request.type === 'eip8141' ||
    request.nonceKeys !== undefined
  )
    rpcRequest.nonceKeys = TransactionRequest_ox.toRpc({
      nonceKeys: FrameTransaction.resolveNonceKeys(request.nonceKeys),
    }).nonceKeys
  if (typeof request.to !== 'undefined') rpcRequest.to = request.to
  if (typeof request.type !== 'undefined')
    rpcRequest.type = rpcTransactionType[request.type]
  if (typeof request.value !== 'undefined')
    rpcRequest.value = numberToHex(request.value)

  return rpcRequest
}

export type DefineTransactionRequestErrorType =
  | DefineFormatterErrorType
  | ErrorType

export const defineTransactionRequest = /*#__PURE__*/ defineFormatter(
  'transactionRequest',
  formatTransactionRequest,
)

//////////////////////////////////////////////////////////////////////////////

function formatAuthorizationList(
  authorizationList: AuthorizationList<number, boolean>,
): RpcAuthorizationList {
  return authorizationList.map(
    (authorization) =>
      ({
        address: authorization.address,
        r: authorization.r
          ? numberToHex(BigInt(authorization.r))
          : authorization.r,
        s: authorization.s
          ? numberToHex(BigInt(authorization.s))
          : authorization.s,
        chainId: numberToHex(authorization.chainId),
        nonce: numberToHex(authorization.nonce),
        ...(typeof authorization.yParity !== 'undefined'
          ? { yParity: numberToHex(authorization.yParity) }
          : {}),
        ...(typeof authorization.v !== 'undefined' &&
        typeof authorization.yParity === 'undefined'
          ? { v: numberToHex(authorization.v) }
          : {}),
      }) as any,
  ) as RpcAuthorizationList
}

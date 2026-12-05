import * as Frame from 'ox/Frame'
import * as FrameProof from 'ox/FrameProof'
import type { ErrorType } from '../../errors/utils.js'
import type { SignedAuthorizationList } from '../../types/authorization.js'
import type { BlockTag } from '../../types/block.js'
import type {
  Chain,
  ExtractChainFormatterExclude,
  ExtractChainFormatterReturnType,
} from '../../types/chain.js'
import type { Hex } from '../../types/misc.js'
import type { RpcAuthorizationList, RpcTransaction } from '../../types/rpc.js'
import type { Transaction, TransactionType } from '../../types/transaction.js'
import type { ExactPartial, UnionLooseOmit } from '../../types/utils.js'
import { hexToNumber } from '../encoding/fromHex.js'
import { type DefineFormatterErrorType, defineFormatter } from './formatter.js'

type TransactionPendingDependencies =
  | 'blockHash'
  | 'blockNumber'
  | 'transactionIndex'

export type FormattedTransaction<
  chain extends Chain | undefined = undefined,
  blockTag extends BlockTag = BlockTag,
  _FormatterReturnType = ExtractChainFormatterReturnType<
    chain,
    'transaction',
    Transaction
  >,
  _ExcludedPendingDependencies extends string = TransactionPendingDependencies &
    ExtractChainFormatterExclude<chain, 'transaction'>,
> = UnionLooseOmit<_FormatterReturnType, TransactionPendingDependencies> & {
  [_K in _ExcludedPendingDependencies]: never
} & Pick<
    Transaction<bigint, number, blockTag extends 'pending' ? true : false>,
    TransactionPendingDependencies
  >

export const transactionType = {
  '0x0': 'legacy',
  '0x1': 'eip2930',
  '0x2': 'eip1559',
  '0x3': 'eip4844',
  '0x4': 'eip7702',
  '0x6': 'eip8141',
} as const satisfies Record<Hex, TransactionType>

export type FormatTransactionErrorType =
  | Frame.fromRpc.ErrorType
  | FrameProof.fromRpc.ErrorType
  | ErrorType

export function formatTransaction(
  transaction: ExactPartial<RpcTransaction>,
  _?: string | undefined,
) {
  const type = transaction.type
    ? (transactionType as any)[transaction.type]
    : undefined
  // Fields a transaction type does not have are left out of the copy, since
  // `delete` would turn the result into a slow dictionary-mode object.
  const rest = (() => {
    const value = transaction as Record<string, unknown>
    if (type === 'legacy') {
      const {
        accessList: _accessList,
        maxFeePerBlobGas: _maxFeePerBlobGas,
        maxFeePerGas: _maxFeePerGas,
        maxPriorityFeePerGas: _maxPriorityFeePerGas,
        yParity: _yParity,
        ...rest
      } = value
      return rest as typeof transaction
    }
    if (type === 'eip2930') {
      const {
        maxFeePerBlobGas: _maxFeePerBlobGas,
        maxFeePerGas: _maxFeePerGas,
        maxPriorityFeePerGas: _maxPriorityFeePerGas,
        ...rest
      } = value
      return rest as typeof transaction
    }
    if (type === 'eip1559') {
      const { maxFeePerBlobGas: _maxFeePerBlobGas, ...rest } = value
      return rest as typeof transaction
    }
    if (type === 'eip8141') {
      const {
        accessList: _accessList,
        authorizationList: _authorizationList,
        maxFeePerBlobGas: _maxFeePerBlobGas,
        maxFeePerGas: _maxFeePerGas,
        r: _r,
        s: _s,
        v: _v,
        yParity: _yParity,
        ...rest
      } = value
      return rest as typeof transaction
    }
    return transaction
  })()

  const transaction_ = {
    ...rest,
    blockHash: transaction.blockHash ? transaction.blockHash : null,
    blockNumber: transaction.blockNumber
      ? BigInt(transaction.blockNumber)
      : null,
    ...(transaction.blockTimestamp != null && {
      blockTimestamp: BigInt(transaction.blockTimestamp),
    }),
    chainId: transaction.chainId ? hexToNumber(transaction.chainId) : undefined,
    gas: transaction.gas ? BigInt(transaction.gas) : undefined,
    gasPrice: transaction.gasPrice ? BigInt(transaction.gasPrice) : undefined,
    ...(() => {
      // Parsed for every type, since parsing can throw.
      const maxFeePerBlobGas = transaction.maxFeePerBlobGas
        ? BigInt(transaction.maxFeePerBlobGas)
        : undefined
      const maxFeePerGas = transaction.maxFeePerGas
        ? BigInt(transaction.maxFeePerGas)
        : undefined
      const maxPriorityFeePerGas = transaction.maxPriorityFeePerGas
        ? BigInt(transaction.maxPriorityFeePerGas)
        : undefined
      if (type === 'legacy' || type === 'eip2930') return {}
      if (type === 'eip1559') return { maxFeePerGas, maxPriorityFeePerGas }
      if (type === 'eip8141')
        return {
          maxFee: transaction.maxFee ? BigInt(transaction.maxFee) : undefined,
          maxPriorityFeePerGas,
        }
      return { maxFeePerBlobGas, maxFeePerGas, maxPriorityFeePerGas }
    })(),
    nonce: transaction.nonce ? hexToNumber(transaction.nonce) : undefined,
    to: transaction.to ? transaction.to : null,
    transactionIndex: transaction.transactionIndex
      ? Number(transaction.transactionIndex)
      : null,
    type,
    typeHex: transaction.type ? transaction.type : undefined,
    value: transaction.value ? BigInt(transaction.value) : undefined,
    ...(type !== 'eip8141' && {
      v: transaction.v ? BigInt(transaction.v) : undefined,
    }),
  } as Transaction

  if (transaction.authorizationList && type !== 'eip8141')
    transaction_.authorizationList = formatAuthorizationList(
      transaction.authorizationList,
    )

  if (transaction.frames) {
    // Proofs travel as the leading proof frames.
    const count = transaction.frames.findIndex(
      (frame) => Number(frame.mode) !== FrameProof.mode,
    )
    const proofs = transaction.frames.slice(
      0,
      count === -1 ? transaction.frames.length : count,
    )
    transaction_.frames = transaction.frames
      .slice(proofs.length)
      .map(Frame.fromRpc)
    if (proofs.length) transaction_.proofs = proofs.map(FrameProof.fromRpc)
  }
  if (transaction.nonceKeys)
    transaction_.nonceKeys = transaction.nonceKeys.map((key) => BigInt(key))

  const yParity = (() => {
    // If `yParity` is provided, we will use it.
    if (transaction.yParity) return Number(transaction.yParity)

    // If no `yParity` provided, try derive from `v`.
    if (typeof transaction_.v === 'bigint') {
      if (transaction_.v === 0n || transaction_.v === 27n) return 0
      if (transaction_.v === 1n || transaction_.v === 28n) return 1
      if (transaction_.v >= 35n) return transaction_.v % 2n === 0n ? 1 : 0
    }

    return undefined
  })()
  if (type !== 'legacy' && type !== 'eip8141') transaction_.yParity = yParity

  return transaction_
}

export type DefineTransactionErrorType = DefineFormatterErrorType | ErrorType

export const defineTransaction = /*#__PURE__*/ defineFormatter(
  'transaction',
  formatTransaction,
)

//////////////////////////////////////////////////////////////////////////////

function formatAuthorizationList(
  authorizationList: RpcAuthorizationList,
): SignedAuthorizationList {
  return authorizationList.map((authorization) => ({
    address: (authorization as any).address,
    chainId: Number(authorization.chainId),
    nonce: Number(authorization.nonce),
    r: authorization.r,
    s: authorization.s,
    yParity: Number(authorization.yParity),
  })) as SignedAuthorizationList
}

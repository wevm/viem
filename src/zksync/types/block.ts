import type { Address } from 'abitype'
import type { Block, BlockTag } from '../../types/block.js'
import type { Hash, Hex } from '../../types/misc.js'
import type { RpcBlock } from '../../types/rpc.js'
import type { Assign } from '../../types/utils.js'
import type { ZksyncRpcTransaction, ZksyncTransaction } from './transaction.js'

export type ZksyncBatchDetails = Omit<
  ZksyncBlockDetails,
  'operatorAddress' | 'protocolVersion'
> & {
  l1GasPrice: number
  l2FairGasPrice: number
}

export type ZksyncRpcBatchDetails = Omit<
  ZksyncRpcBlockDetails,
  'l1BatchNumber' | 'operatorAddress' | 'protocolVersion'
> & {
  commitment: Hash
}

export type ZksyncBlock<
  includeTransactions extends boolean = boolean,
  blockTag extends BlockTag = BlockTag,
> = Assign<
  Block<
    bigint,
    includeTransactions,
    blockTag,
    ZksyncTransaction<blockTag extends 'pending' ? true : false>
  >,
  {
    l1BatchNumber: bigint | null
    l1BatchTimestamp: bigint | null
  }
>

export type ZksyncBlockDetails = {
  number: number
  timestamp: number
  l1BatchNumber: number
  l1TxCount: number
  l2TxCount: number
  rootHash?: Hash
  status: string
  commitTxHash?: Hash
  committedAt?: Date
  proveTxHash?: Hash
  provenAt?: Date
  executeTxHash?: Hash
  executedAt?: Date
  baseSystemContractsHashes: {
    bootloader: Hash
    default_aa: Hash
  }
  operatorAddress: Address
  protocolVersion?: string
}

export type ZksyncRpcBlockDetails = {
  number: number
  timestamp: number
  l1BatchNumber: number
  l1TxCount: number
  l2TxCount: number
  rootHash: Hash
  status: string
  commitTxHash: Hash | null
  committedAt: string | null
  proveTxHash: Hash | null
  provenAt: string | null
  executeTxHash: Hash | null
  executedAt: string | null
  baseSystemContractsHashes: {
    bootloader: Hash
    default_aa: Hash
    evm_emulator: Hash | null
  }
  operatorAddress: Address
  protocolVersion: string
  l1GasPrice: number
  l2FairGasPrice: number
  fairPubdataPrice: number | null
  commitChainId: number | null
  commitTxFinality: string | null
  executeChainId: number | null
  executeTxFinality: string | null
  precommitChainId: number | null
  precommitTxFinality: string | null
  precommitTxHash: Hash | null
  precommittedAt: string | null
  proveChainId: number | null
  proveTxFinality: string | null
}

export type ZksyncRpcBlock<
  blockTag extends BlockTag = BlockTag,
  includeTransactions extends boolean = boolean,
> = Assign<
  RpcBlock<
    blockTag,
    includeTransactions,
    ZksyncRpcTransaction<blockTag extends 'pending' ? true : false>
  >,
  {
    l1BatchNumber: Hex | null
    l1BatchTimestamp: Hex | null
  }
>

export type ZksyncNumberParameter = {
  number: number
}

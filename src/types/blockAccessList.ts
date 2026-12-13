import type { Address } from 'abitype'
import type { Hash, Hex } from './misc.js'

/**
 * Post-value of a storage slot after the access at `index`.
 *
 * `index` is the block access index: `0` for pre-execution system
 * operations, `1..n` for the transactions of the block, and `n + 1` for
 * post-execution operations (withdrawals, requests).
 */
export type BlockAccessListStorageChange<index = number> = {
  /** Block access index of the change. */
  index: index
  /** Post-value of the storage slot. */
  value: Hash
}

/** Changes of a single storage slot, in block access index order. */
export type BlockAccessListSlotChanges<index = number> = {
  /** Storage slot. */
  key: Hash
  /** Changes of the slot. */
  changes: BlockAccessListStorageChange<index>[]
}

/** Post-balance of an account after the access at `index`. */
export type BlockAccessListBalanceChange<quantity = bigint, index = number> = {
  /** Block access index of the change. */
  index: index
  /** Post-balance of the account (in wei). */
  value: quantity
}

/** Post-nonce of an account after the access at `index`. */
export type BlockAccessListNonceChange<index = number> = {
  /** Block access index of the change. */
  index: index
  /** Post-nonce of the account. */
  value: index
}

/** Post-code of an account after the access at `index`. */
export type BlockAccessListCodeChange<index = number> = {
  /** Block access index of the change. */
  index: index
  /** Post-code of the account. */
  code: Hex
}

/** Accesses and post-state changes of a single account in a block. */
export type BlockAccessListAccount<quantity = bigint, index = number> = {
  /** Address of the accessed account. */
  address: Address
  /** Storage slots written in the block, with their post-values. */
  storageChanges: BlockAccessListSlotChanges<index>[]
  /** Storage slots read (but not written) in the block. */
  storageReads: Hash[]
  /** Post-balances of the account. */
  balanceChanges: BlockAccessListBalanceChange<quantity, index>[]
  /** Post-nonces of the account. */
  nonceChanges: BlockAccessListNonceChange<index>[]
  /** Post-code of the account. */
  codeChanges: BlockAccessListCodeChange<index>[]
}

/**
 * [EIP-7928](https://eips.ethereum.org/EIPS/eip-7928) block access list:
 * every account accessed in a block, with its storage reads and its
 * post-state changes, in canonical (address) order.
 */
export type BlockAccessList<
  quantity = bigint,
  index = number,
> = BlockAccessListAccount<quantity, index>[]

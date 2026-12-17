import type { ErrorType } from '../../errors/utils.js'
import type { BlockAccessList } from '../../types/blockAccessList.js'
import type { RpcBlockAccessList } from '../../types/rpc.js'
import { hexToNumber } from '../encoding/fromHex.js'

export type FormatBlockAccessListErrorType = ErrorType

/**
 * Formats an RPC [EIP-7928](https://eips.ethereum.org/EIPS/eip-7928) block
 * access list into a {@link BlockAccessList}.
 *
 * Block access indices and nonces are formatted to `number`s and balances to
 * `bigint`s. Storage keys, storage values and code are left as hex. Missing
 * (or `null`) change lists are normalized to empty arrays.
 */
export function formatBlockAccessList(
  blockAccessList: RpcBlockAccessList,
): BlockAccessList {
  return blockAccessList.map((account) => ({
    address: account.address,
    storageChanges: (account.storageChanges ?? []).map((slot) => ({
      key: slot.key,
      changes: (slot.changes ?? []).map((change) => ({
        index: hexToNumber(change.index),
        value: change.value,
      })),
    })),
    storageReads: account.storageReads ?? [],
    balanceChanges: (account.balanceChanges ?? []).map((change) => ({
      index: hexToNumber(change.index),
      value: BigInt(change.value),
    })),
    nonceChanges: (account.nonceChanges ?? []).map((change) => ({
      index: hexToNumber(change.index),
      value: hexToNumber(change.value),
    })),
    codeChanges: (account.codeChanges ?? []).map((change) => ({
      index: hexToNumber(change.index),
      code: change.code,
    })),
  }))
}

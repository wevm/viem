import type { Address } from 'abitype'

import type { Client } from '../../clients/createClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import { zeroAddress } from '../../constants/address.js'
import type { ErrorType } from '../../errors/utils.js'
import type { Chain } from '../../types/chain.js'
import type { UnionOmit } from '../../types/utils.js'
import {
  type GetAddressErrorType,
  getAddress,
} from '../../utils/address/getAddress.js'
import { type PadErrorType, pad } from '../../utils/data/pad.js'
import { type SliceErrorType, slice } from '../../utils/data/slice.js'
import { getAction } from '../../utils/getAction.js'
import {
  type GetStorageAtErrorType,
  type GetStorageAtParameters,
  getStorageAt,
} from './getStorageAt.js'

export type GetImplementationParameters = {
  /** The proxy address. */
  address: Address
} & UnionOmit<GetStorageAtParameters, 'address' | 'slot'>

export type GetImplementationReturnType = Address | undefined

export type GetImplementationErrorType =
  | GetAddressErrorType
  | GetStorageAtErrorType
  | PadErrorType
  | SliceErrorType
  | ErrorType

/**
 * Returns the implementation address of an [EIP-1967](https://eips.ethereum.org/EIPS/eip-1967) proxy, read from its logic contract storage slot.
 *
 * - Docs: https://viem.sh/docs/contract/getImplementation
 * - JSON-RPC Methods: [`eth_getStorageAt`](https://ethereum.org/en/developers/docs/apis/json-rpc/#eth_getstorageat)
 *
 * @param client - Client to use
 * @param parameters - {@link GetImplementationParameters}
 * @returns The implementation address, or `undefined` if the logic slot is empty. {@link GetImplementationReturnType}
 *
 * @example
 * import { createPublicClient, http } from 'viem'
 * import { mainnet } from 'viem/chains'
 * import { getImplementation } from 'viem/actions'
 *
 * const client = createPublicClient({
 *   chain: mainnet,
 *   transport: http(),
 * })
 * const implementation = await getImplementation(client, {
 *   address: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
 * })
 */
export async function getImplementation<chain extends Chain | undefined>(
  client: Client<Transport, chain>,
  parameters: GetImplementationParameters,
): Promise<GetImplementationReturnType> {
  const {
    address,
    blockHash,
    blockNumber,
    blockTag = client.experimental_blockTag ?? 'latest',
    requireCanonical,
  } = parameters
  const value = await getAction(
    client,
    getStorageAt,
    'getStorageAt',
  )({
    address,
    // bytes32(uint256(keccak256('eip1967.proxy.implementation')) - 1)
    slot: '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',
    ...(blockHash
      ? { blockHash, requireCanonical }
      : blockNumber !== undefined
        ? { blockNumber }
        : { blockTag }),
  })

  if (!value) return undefined

  const implementation = slice(pad(value), 12)
  if (implementation === zeroAddress) return undefined
  return getAddress(implementation)
}

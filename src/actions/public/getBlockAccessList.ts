import type { Client } from '../../clients/createClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import type { ErrorType } from '../../errors/utils.js'
import type { BlockTag } from '../../types/block.js'
import type { BlockAccessList } from '../../types/blockAccessList.js'
import type { Chain } from '../../types/chain.js'
import type { Hash } from '../../types/misc.js'
import type { RequestErrorType } from '../../utils/buildRequest.js'
import {
  type NumberToHexErrorType,
  numberToHex,
} from '../../utils/encoding/toHex.js'
import {
  type FormatBlockAccessListErrorType,
  formatBlockAccessList,
} from '../../utils/formatters/blockAccessList.js'

export type GetBlockAccessListParameters =
  | {
      /** Hash of the block. */
      blockHash?: Hash | undefined
      blockNumber?: undefined
      blockTag?: undefined
    }
  | {
      blockHash?: undefined
      /** The block number. */
      blockNumber?: bigint | undefined
      blockTag?: undefined
    }
  | {
      blockHash?: undefined
      blockNumber?: undefined
      /**
       * The block tag.
       * @default 'latest'
       */
      blockTag?: BlockTag | undefined
    }

export type GetBlockAccessListReturnType = BlockAccessList | null

export type GetBlockAccessListErrorType =
  | NumberToHexErrorType
  | FormatBlockAccessListErrorType
  | RequestErrorType
  | ErrorType

/**
 * Returns the [EIP-7928](https://eips.ethereum.org/EIPS/eip-7928) block access list of a block: every account accessed in the block, with its storage reads and its post-state (storage, balance, nonce, code) changes.
 *
 * - Docs: https://viem.sh/docs/actions/public/getBlockAccessList
 * - JSON-RPC Methods: [`eth_getBlockAccessList`](https://github.com/ethereum/execution-apis/blob/main/src/eth/block.yaml)
 *
 * Returns `null` if the block is unknown or `blockTag: 'pending'` is requested. Nodes return a `ResourceNotFoundRpcError` for blocks before the Amsterdam fork.
 *
 * @param client - Client to use
 * @param parameters - {@link GetBlockAccessListParameters}
 * @returns The block access list. {@link GetBlockAccessListReturnType}
 *
 * @example
 * import { createPublicClient, http } from 'viem'
 * import { sepolia } from 'viem/chains'
 * import { getBlockAccessList } from 'viem/actions'
 *
 * const client = createPublicClient({
 *   chain: sepolia,
 *   transport: http(),
 * })
 * const blockAccessList = await getBlockAccessList(client)
 */
export async function getBlockAccessList<chain extends Chain | undefined>(
  client: Client<Transport, chain>,
  {
    blockHash,
    blockNumber,
    blockTag = client.experimental_blockTag ?? 'latest',
  }: GetBlockAccessListParameters = {},
): Promise<GetBlockAccessListReturnType> {
  const blockNumberHex =
    blockNumber !== undefined ? numberToHex(blockNumber) : undefined

  const blockAccessList = await client.request(
    {
      method: 'eth_getBlockAccessList',
      params: [blockHash || blockNumberHex || blockTag],
    },
    { dedupe: Boolean(blockHash || blockNumberHex) },
  )

  if (!blockAccessList) return null
  return formatBlockAccessList(blockAccessList)
}

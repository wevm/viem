import type {
  TestClient,
  TestClientMode,
} from '../../clients/createTestClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import type { ErrorType } from '../../errors/utils.js'
import type { Account } from '../../types/account.js'
import type { Chain } from '../../types/chain.js'
import type { Hash } from '../../types/misc.js'
import type { RequestErrorType } from '../../utils/buildRequest.js'

/** Node metadata, as returned by both Anvil and Hardhat. */
export type GetMetadataReturnType = {
  /** Chain ID of the node. */
  chainId: number
  /** Client version of the node (e.g. `'anvil/v1.8.7'`). */
  clientVersion: string
  /** Forked network of the node. Omitted when the node is not a fork. */
  forkedNetwork?:
    | {
        /** Chain ID of the forked network. */
        chainId: number
        /** Hash of the block the node was forked from. */
        forkBlockHash: Hash
        /** Number of the block the node was forked from. */
        forkBlockNumber: bigint
      }
    | undefined
  /** Random identifier of the node instance. Changes when the node restarts or resets. */
  instanceId: Hash
  /** Hash of the latest block. */
  latestBlockHash: Hash
  /** Number of the latest block. */
  latestBlockNumber: bigint
}

export type GetMetadataErrorType = RequestErrorType | ErrorType

/**
 * Returns metadata about the node, including its instance identifier and forked network. Only supported by Anvil and Hardhat.
 *
 * - Docs: https://viem.sh/docs/actions/test/getMetadata
 *
 * @param client - Client to use
 * @returns Node metadata. {@link GetMetadataReturnType}
 *
 * @example
 * import { createTestClient, http } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { getMetadata } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * const metadata = await getMetadata(client)
 */
export async function getMetadata<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
): Promise<GetMetadataReturnType> {
  const {
    chainId,
    clientVersion,
    forkedNetwork,
    instanceId,
    latestBlockHash,
    latestBlockNumber,
  } = await client.request({
    method: `${client.mode}_metadata`,
  })
  return {
    chainId,
    clientVersion,
    ...(forkedNetwork && {
      forkedNetwork: {
        chainId: forkedNetwork.chainId,
        forkBlockHash: forkedNetwork.forkBlockHash,
        forkBlockNumber: BigInt(forkedNetwork.forkBlockNumber),
      },
    }),
    instanceId,
    latestBlockHash,
    latestBlockNumber: BigInt(latestBlockNumber),
  }
}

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
import { hexToBigInt } from '../../utils/encoding/fromHex.js'

export type GetNodeInfoReturnType = {
  /** Hash of the current block. */
  currentBlockHash: Hash
  /** Number of the current block. */
  currentBlockNumber: bigint
  /** Timestamp of the current block (in seconds). */
  currentBlockTimestamp: bigint
  /** Block environment of the node. */
  environment: {
    /** Base fee per gas of the current block. */
    baseFee: bigint
    /** Chain ID of the node. */
    chainId: number
    /** Configured block gas limit. */
    gasLimit: bigint
    /** Configured gas price. */
    gasPrice: bigint
  }
  /** Fork configuration of the node. Empty when the node is not a fork. */
  forkConfig: {
    /** Block number the node was forked from. */
    forkBlockNumber?: bigint | undefined
    /** Retry backoff (in milliseconds) for requests to the forked network. */
    forkRetryBackoff?: number | undefined
    /** URL of the forked network, with credentials redacted. */
    forkUrl?: string | undefined
  }
  /** Enabled hardfork. */
  hardFork: string
  /** Network type of the node (e.g. `'ethereum'`). */
  network?: string | undefined
  /** How transactions are ordered for mining. */
  transactionOrder: 'fees' | 'fifo'
}

export type GetNodeInfoErrorType = RequestErrorType | ErrorType

/**
 * Returns the configuration of the node, including its fork configuration. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/getNodeInfo
 *
 * @param client - Client to use
 * @returns Node configuration. {@link GetNodeInfoReturnType}
 *
 * @example
 * import { createTestClient, http } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { getNodeInfo } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * const nodeInfo = await getNodeInfo(client)
 */
export async function getNodeInfo<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
): Promise<GetNodeInfoReturnType> {
  const {
    currentBlockHash,
    currentBlockNumber,
    currentBlockTimestamp,
    environment,
    forkConfig,
    hardFork,
    network,
    transactionOrder,
  } = await client.request({
    method: `${client.mode}_nodeInfo`,
  })
  const { forkBlockNumber, forkRetryBackoff, forkUrl } = forkConfig
  return {
    currentBlockHash,
    currentBlockNumber: hexToBigInt(currentBlockNumber),
    currentBlockTimestamp: BigInt(currentBlockTimestamp),
    environment: {
      baseFee: hexToBigInt(environment.baseFee),
      chainId: environment.chainId,
      gasLimit: hexToBigInt(environment.gasLimit),
      gasPrice: hexToBigInt(environment.gasPrice),
    },
    forkConfig: {
      ...(typeof forkBlockNumber === 'number' && {
        forkBlockNumber: BigInt(forkBlockNumber),
      }),
      ...(typeof forkRetryBackoff === 'number' && { forkRetryBackoff }),
      ...(forkUrl && { forkUrl }),
    },
    hardFork,
    ...(network && { network }),
    transactionOrder,
  }
}

import type {
  TestClient,
  TestClientMode,
} from '../../clients/createTestClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import type { ErrorType } from '../../errors/utils.js'
import type { Account } from '../../types/account.js'
import type { Chain } from '../../types/chain.js'
import type { RequestErrorType } from '../../utils/buildRequest.js'

/** The fixed mining interval in whole seconds, or `null` unless the node mines only on an interval. */
export type GetIntervalMiningReturnType = number | null

/** Errors that can occur when reading the mining interval. */
export type GetIntervalMiningErrorType = RequestErrorType | ErrorType

/**
 * Returns the node's mining interval in seconds. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/getIntervalMining
 *
 * @param client - Client to use
 * @returns The fixed mining interval in whole seconds, or `null` unless the node mines only on an interval. {@link GetIntervalMiningReturnType}
 *
 * @example
 * import { createTestClient, http } from 'viem'
 * import { getIntervalMining } from 'viem/actions'
 * import { foundry } from 'viem/chains'
 *
 * const client = createTestClient({
 *   chain: foundry,
 *   mode: 'anvil',
 *   transport: http(),
 * })
 * const interval = await getIntervalMining(client)
 */
export async function getIntervalMining<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
): Promise<GetIntervalMiningReturnType> {
  return client.request({ method: `${client.mode}_getIntervalMining` })
}

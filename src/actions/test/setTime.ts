import type {
  TestClient,
  TestClientMode,
} from '../../clients/createTestClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import type { ErrorType } from '../../errors/utils.js'
import type { Account } from '../../types/account.js'
import type { Chain } from '../../types/chain.js'
import type { RequestErrorType } from '../../utils/buildRequest.js'
import { numberToHex } from '../../utils/encoding/toHex.js'

export type SetTimeParameters = {
  /** The timestamp (in seconds). */
  timestamp: bigint
}

export type SetTimeErrorType = RequestErrorType | ErrorType

/**
 * Sets the node's clock to the given timestamp. Following blocks continue from it. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/setTime
 *
 * @param client - Client to use
 * @param parameters – {@link SetTimeParameters}
 *
 * @example
 * import { createTestClient, http } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { setTime } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * await setTime(client, { timestamp: 1671744314n })
 */
export async function setTime<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
  { timestamp }: SetTimeParameters,
) {
  await client.request({
    method: `${client.mode}_setTime`,
    params: [numberToHex(timestamp)],
  })
}

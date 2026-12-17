import type {
  TestClient,
  TestClientMode,
} from '../../clients/createTestClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import type { ErrorType } from '../../errors/utils.js'
import type { Account } from '../../types/account.js'
import type { Chain } from '../../types/chain.js'
import type { RequestErrorType } from '../../utils/buildRequest.js'

export type SetAutoImpersonateErrorType = RequestErrorType | ErrorType

/**
 * Enables or disables impersonation of every account. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/setAutoImpersonate
 *
 * @param client - Client to use
 * @param enabled - Whether to impersonate every account.
 *
 * @example
 * import { createTestClient, http } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { setAutoImpersonate } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * await setAutoImpersonate(client, true)
 */
export async function setAutoImpersonate<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
  enabled: boolean,
) {
  await client.request({
    method: `${client.mode}_autoImpersonateAccount`,
    params: [enabled],
  })
}

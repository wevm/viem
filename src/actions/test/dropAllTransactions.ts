import type {
  TestClient,
  TestClientMode,
} from '../../clients/createTestClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import type { ErrorType } from '../../errors/utils.js'
import type { Account } from '../../types/account.js'
import type { Chain } from '../../types/chain.js'
import type { RequestErrorType } from '../../utils/buildRequest.js'

export type DropAllTransactionsErrorType = RequestErrorType | ErrorType

/**
 * Removes all transactions from the mempool. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/dropAllTransactions
 *
 * @param client - Client to use
 *
 * @example
 * import { createTestClient, http } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { dropAllTransactions } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * await dropAllTransactions(client)
 */
export async function dropAllTransactions<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(client: TestClient<TestClientMode, Transport, chain, account, false>) {
  await client.request({
    method: `${client.mode}_dropAllTransactions`,
  })
}

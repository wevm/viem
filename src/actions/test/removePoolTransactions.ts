import type { Address } from 'abitype'

import type {
  TestClient,
  TestClientMode,
} from '../../clients/createTestClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import type { ErrorType } from '../../errors/utils.js'
import type { Account } from '../../types/account.js'
import type { Chain } from '../../types/chain.js'
import type { RequestErrorType } from '../../utils/buildRequest.js'

export type RemovePoolTransactionsParameters = {
  /** The address whose transactions to remove. */
  address: Address
}

export type RemovePoolTransactionsErrorType = RequestErrorType | ErrorType

/**
 * Removes all transactions sent by an account from the mempool. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/removePoolTransactions
 *
 * @param client - Client to use
 * @param parameters – {@link RemovePoolTransactionsParameters}
 *
 * @example
 * import { createTestClient, http } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { removePoolTransactions } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * await removePoolTransactions(client, {
 *   address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
 * })
 */
export async function removePoolTransactions<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
  { address }: RemovePoolTransactionsParameters,
) {
  await client.request({
    method: `${client.mode}_removePoolTransactions`,
    params: [address],
  })
}

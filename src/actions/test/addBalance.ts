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
import { numberToHex } from '../../utils/encoding/toHex.js'

export type AddBalanceParameters = {
  /** The account address. */
  address: Address
  /** Amount (in wei) to add. */
  value: bigint
}

export type AddBalanceErrorType = RequestErrorType | ErrorType

/**
 * Increases the balance of an account. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/addBalance
 *
 * @param client - Client to use
 * @param parameters – {@link AddBalanceParameters}
 *
 * @example
 * import { createTestClient, http, parseEther } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { addBalance } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * await addBalance(client, {
 *   address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
 *   value: parseEther('1'),
 * })
 */
export async function addBalance<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
  { address, value }: AddBalanceParameters,
) {
  await client.request({
    method: `${client.mode}_addBalance`,
    params: [address, numberToHex(value)],
  })
}

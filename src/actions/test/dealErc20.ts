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

export type DealErc20Parameters = {
  /** The account address. */
  address: Address
  /** Token balance (in the token's smallest unit) to set. */
  amount: bigint
  /** The ERC-20 token address. */
  token: Address
}

export type DealErc20ErrorType = RequestErrorType | ErrorType

/**
 * Sets the ERC-20 token balance of an account. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/dealErc20
 *
 * @param client - Client to use
 * @param parameters – {@link DealErc20Parameters}
 *
 * @example
 * import { createTestClient, http, parseUnits } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { dealErc20 } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * await dealErc20(client, {
 *   address: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
 *   amount: parseUnits('100', 6),
 *   token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
 * })
 */
export async function dealErc20<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
  { address, amount, token }: DealErc20Parameters,
) {
  await client.request({
    method: `${client.mode}_dealERC20`,
    params: [address, token, numberToHex(amount)],
  })
}

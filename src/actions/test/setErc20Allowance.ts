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

export type SetErc20AllowanceParameters = {
  /** Allowance (in the token's smallest unit) to set. */
  amount: bigint
  /** The token owner address. */
  owner: Address
  /** The spender address. */
  spender: Address
  /** The ERC-20 token address. */
  token: Address
}

export type SetErc20AllowanceErrorType = RequestErrorType | ErrorType

/**
 * Sets the ERC-20 allowance an owner grants to a spender. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/setErc20Allowance
 *
 * @param client - Client to use
 * @param parameters – {@link SetErc20AllowanceParameters}
 *
 * @example
 * import { createTestClient, http, parseUnits } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { setErc20Allowance } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * await setErc20Allowance(client, {
 *   amount: parseUnits('100', 6),
 *   owner: '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC',
 *   spender: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
 *   token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
 * })
 */
export async function setErc20Allowance<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
  { amount, owner, spender, token }: SetErc20AllowanceParameters,
) {
  await client.request({
    method: `${client.mode}_setERC20Allowance`,
    params: [owner, spender, token, numberToHex(amount)],
  })
}

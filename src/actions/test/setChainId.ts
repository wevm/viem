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

export type SetChainIdParameters = {
  /** The chain ID. */
  chainId: number
}

export type SetChainIdErrorType = RequestErrorType | ErrorType

/**
 * Sets the chain ID of the node. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/setChainId
 *
 * @param client - Client to use
 * @param parameters – {@link SetChainIdParameters}
 *
 * @example
 * import { createTestClient, http } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { setChainId } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * await setChainId(client, { chainId: 1337 })
 */
export async function setChainId<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
  { chainId }: SetChainIdParameters,
) {
  await client.request({
    method: `${client.mode}_setChainId`,
    params: [numberToHex(chainId)],
  })
}

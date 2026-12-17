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

export type RollbackParameters = {
  /**
   * The number of blocks to remove from the head of the chain.
   * @default 1
   */
  depth?: number | undefined
}

export type RollbackErrorType = RequestErrorType | ErrorType

/**
 * Removes blocks from the head of the chain. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/rollback
 *
 * @param client - Client to use
 * @param parameters – {@link RollbackParameters}
 *
 * @example
 * import { createTestClient, http } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { rollback } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * await rollback(client, { depth: 2 })
 */
export async function rollback<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
  { depth = 1 }: RollbackParameters = {},
) {
  await client.request({
    method: `${client.mode}_rollback`,
    params: [numberToHex(depth)],
  })
}

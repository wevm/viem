import type {
  TestClient,
  TestClientMode,
} from '../../clients/createTestClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import type { ErrorType } from '../../errors/utils.js'
import type { Account } from '../../types/account.js'
import type { Chain } from '../../types/chain.js'
import type { Hex } from '../../types/misc.js'
import type { TransactionRequest } from '../../types/transaction.js'
import type { RequestErrorType } from '../../utils/buildRequest.js'
import {
  type FormattedTransactionRequest,
  formatTransactionRequest,
} from '../../utils/formatters/transactionRequest.js'

export type ReorgParameters<
  chain extends Chain | undefined = Chain | undefined,
> = {
  /** Number of blocks to replace, counted back from the latest block. */
  depth: number
  /** Transactions to include in the replacement blocks. */
  transactions?:
    | readonly {
        /** Index of the replacement block to include the transaction in, from `0` to `depth - 1`. */
        block: number
        /** A serialized signed transaction, or a transaction request sent from an unlocked account. */
        transaction: Hex | FormattedTransactionRequest<chain>
      }[]
    | undefined
}

export type ReorgErrorType = RequestErrorType | ErrorType

/**
 * Replaces the latest blocks with new blocks, optionally containing the given transactions. The chain keeps its height. Only supported by Anvil.
 *
 * - Docs: https://viem.sh/docs/actions/test/reorg
 *
 * @param client - Client to use
 * @param parameters – {@link ReorgParameters}
 *
 * @example
 * import { createTestClient, http } from 'viem'
 * import { foundry } from 'viem/chains'
 * import { reorg } from 'viem/actions'
 *
 * const client = createTestClient({
 *   mode: 'anvil',
 *   chain: foundry,
 *   transport: http(),
 * })
 * await reorg(client, { depth: 2 })
 */
export async function reorg<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: TestClient<TestClientMode, Transport, chain, account, false>,
  { depth, transactions = [] }: ReorgParameters<chain>,
) {
  const format =
    client.chain?.formatters?.transactionRequest?.format ||
    formatTransactionRequest
  await client.request({
    method: `${client.mode}_reorg`,
    params: [
      depth,
      transactions.map(
        ({ block, transaction }) =>
          [
            typeof transaction === 'string'
              ? transaction
              : format(transaction as TransactionRequest, 'reorg'),
            block,
          ] as const,
      ),
    ],
  })
}

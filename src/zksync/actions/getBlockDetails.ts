import type { Client } from '../../clients/createClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import type { Account } from '../../types/account.js'
import type { Chain } from '../../types/chain.js'
import type {
  ZksyncBlockDetails,
  ZksyncNumberParameter,
} from '../types/block.js'
import type { PublicZksyncRpcSchema } from '../types/eip1193.js'

export type GetBlockDetailsParameters = ZksyncNumberParameter

export type GetBlockDetailsReturnType = ZksyncBlockDetails

export async function getBlockDetails<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: Client<Transport, chain, account, PublicZksyncRpcSchema>,
  parameters: GetBlockDetailsParameters,
): Promise<GetBlockDetailsReturnType> {
  const result = await client.request({
    method: 'zks_getBlockDetails',
    params: [parameters.number],
  })
  if (result === null) return result as unknown as GetBlockDetailsReturnType
  const {
    commitTxHash,
    committedAt,
    executeTxHash,
    executedAt,
    proveTxHash,
    provenAt,
    ...rest
  } = result
  return {
    ...rest,
    ...(commitTxHash === null ? {} : { commitTxHash }),
    ...(committedAt === null ? {} : { committedAt: new Date(committedAt) }),
    ...(proveTxHash === null ? {} : { proveTxHash }),
    ...(provenAt === null ? {} : { provenAt: new Date(provenAt) }),
    ...(executeTxHash === null ? {} : { executeTxHash }),
    ...(executedAt === null ? {} : { executedAt: new Date(executedAt) }),
  }
}

import type { Client } from '../../clients/createClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import type { Account } from '../../types/account.js'
import type { Chain } from '../../types/chain.js'
import type {
  ZksyncBatchDetails,
  ZksyncNumberParameter,
} from '../types/block.js'
import type { PublicZksyncRpcSchema } from '../types/eip1193.js'

export type GetL1BatchDetailsParameters = ZksyncNumberParameter

export type GetL1BatchDetailsReturnType = ZksyncBatchDetails

export async function getL1BatchDetails<
  chain extends Chain | undefined,
  account extends Account | undefined,
>(
  client: Client<Transport, chain, account, PublicZksyncRpcSchema>,
  parameters: GetL1BatchDetailsParameters,
): Promise<GetL1BatchDetailsReturnType> {
  const { committedAt, executedAt, provenAt, ...rest } = await client.request({
    method: 'zks_getL1BatchDetails',
    params: [parameters.number],
  })
  return {
    ...rest,
    committedAt: committedAt === null ? null : new Date(committedAt),
    provenAt: provenAt === null ? null : new Date(provenAt),
    executedAt: executedAt === null ? null : new Date(executedAt),
  }
}

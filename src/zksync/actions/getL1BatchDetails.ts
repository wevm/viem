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
  const result = await client.request({
    method: 'zks_getL1BatchDetails',
    params: [parameters.number],
  })
  if (result === null) return result as unknown as GetL1BatchDetailsReturnType
  const {
    commitTxHash,
    committedAt,
    executeTxHash,
    executedAt,
    proveTxHash,
    provenAt,
    ...rest
  } = result
  // `ZksyncBatchDetails` requires `l1BatchNumber`, which this response does not include.
  return {
    ...rest,
    ...(commitTxHash === null ? {} : { commitTxHash }),
    ...(committedAt === null ? {} : { committedAt: new Date(committedAt) }),
    ...(proveTxHash === null ? {} : { proveTxHash }),
    ...(provenAt === null ? {} : { provenAt: new Date(provenAt) }),
    ...(executeTxHash === null ? {} : { executeTxHash }),
    ...(executedAt === null ? {} : { executedAt: new Date(executedAt) }),
  } as unknown as GetL1BatchDetailsReturnType
}

import type { Client } from '../../clients/createClient.js'
import type { Transport } from '../../clients/transports/createTransport.js'
import {
  BaseFeeScalarError,
  type BaseFeeScalarErrorType,
  Eip1559FeesNotSupportedError,
  type Eip1559FeesNotSupportedErrorType,
} from '../../errors/fee.js'
import type { ErrorType } from '../../errors/utils.js'
import type { Account } from '../../types/account.js'
import type { Block } from '../../types/block.js'
import type {
  Chain,
  ChainEstimateFeesPerGasFnParameters,
  ChainFeesFnParameters,
  GetChainParameter,
} from '../../types/chain.js'
import type {
  FeeValuesEIP1559,
  FeeValuesLegacy,
  FeeValuesType,
} from '../../types/fee.js'
import { getAction } from '../../utils/getAction.js'
import { LruMap } from '../../utils/lru.js'
import type { PrepareTransactionRequestParameters } from '../wallet/prepareTransactionRequest.js'
import {
  type EstimateMaxPriorityFeePerGasErrorType,
  internal_estimateMaxPriorityFeePerGas,
} from './estimateMaxPriorityFeePerGas.js'
import { getBlock } from './getBlock.js'
import { type GetGasPriceErrorType, getGasPrice } from './getGasPrice.js'

/**
 * Whether each client's network has EIP-1559 fees, keyed by client uid.
 *
 * @internal
 */
export const eip1559NetworkCache = /*#__PURE__*/ new LruMap<boolean>(128)

export type EstimateFeesPerGasParameters<
  chain extends Chain | undefined = Chain | undefined,
  chainOverride extends Chain | undefined = Chain | undefined,
  type extends FeeValuesType = FeeValuesType,
> = {
  /**
   * The type of fee values to return.
   *
   * - `legacy`: Returns the legacy gas price.
   * - `eip1559`: Returns the max fee per gas and max priority fee per gas.
   *
   * @default 'eip1559'
   */
  type?: type | FeeValuesType | undefined
} & GetChainParameter<chain, chainOverride>

export type EstimateFeesPerGasReturnType<
  type extends FeeValuesType = FeeValuesType,
> =
  | (type extends 'legacy' ? FeeValuesLegacy : never)
  | (type extends 'eip1559' ? FeeValuesEIP1559 : never)

export type EstimateFeesPerGasErrorType =
  | BaseFeeScalarErrorType
  | EstimateMaxPriorityFeePerGasErrorType
  | GetGasPriceErrorType
  | Eip1559FeesNotSupportedErrorType
  | ErrorType

/**
 * Returns an estimate for the fees per gas (in wei) for a
 * transaction to be likely included in the next block.
 * Defaults to [`chain.fees.estimateFeesPerGas`](/docs/clients/chains#fees-estimatefeespergas) if set.
 *
 * - Docs: https://viem.sh/docs/actions/public/estimateFeesPerGas
 *
 * @param client - Client to use
 * @param parameters - {@link EstimateFeesPerGasParameters}
 * @returns An estimate (in wei) for the fees per gas. {@link EstimateFeesPerGasReturnType}
 *
 * @example
 * import { createPublicClient, http } from 'viem'
 * import { mainnet } from 'viem/chains'
 * import { estimateFeesPerGas } from 'viem/actions'
 *
 * const client = createPublicClient({
 *   chain: mainnet,
 *   transport: http(),
 * })
 * const maxPriorityFeePerGas = await estimateFeesPerGas(client)
 * // { maxFeePerGas: ..., maxPriorityFeePerGas: ... }
 */
export async function estimateFeesPerGas<
  chain extends Chain | undefined,
  chainOverride extends Chain | undefined,
  type extends FeeValuesType = 'eip1559',
>(
  client: Client<Transport, chain>,
  args?: EstimateFeesPerGasParameters<chain, chainOverride, type> | undefined,
): Promise<EstimateFeesPerGasReturnType<type>> {
  return internal_estimateFeesPerGas(client, args as any)
}

export async function internal_estimateFeesPerGas<
  chain extends Chain | undefined,
  chainOverride extends Chain | undefined,
  type extends FeeValuesType = 'eip1559',
>(
  client: Client<Transport, chain>,
  args: EstimateFeesPerGasParameters<chain, chainOverride, type> & {
    block?: Block | undefined
    request?: PrepareTransactionRequestParameters<Chain, Account> | undefined
  },
): Promise<EstimateFeesPerGasReturnType<type>> {
  const {
    block: block_,
    chain = client.chain,
    request,
    type = 'eip1559',
  } = args || {}

  // Chain fee hooks receive the block and the request, so the requests they
  // depend on are made in sequence.
  const hasFeeHooks = Object.values(chain?.fees ?? {}).some(
    (fee) => typeof fee === 'function',
  )

  // Without chain fee hooks, legacy fees never read the block.
  const blockPromise =
    block_ || (type === 'legacy' && !hasFeeHooks)
      ? undefined
      : getAction(client, getBlock, 'getBlock')({})
  // A rejection is thrown when the block is awaited.
  blockPromise?.catch(() => {})

  // Without chain fee hooks, the priority fee does not depend on the block,
  // so it is estimated concurrently with the block request, unless the
  // network is already known to lack EIP-1559 fees.
  const priorityFeePromise =
    blockPromise &&
    type === 'eip1559' &&
    !hasFeeHooks &&
    typeof request?.maxPriorityFeePerGas !== 'bigint' &&
    eip1559NetworkCache.get(client.uid) !== false
      ? internal_estimateMaxPriorityFeePerGas(
          client as Client<Transport, Chain>,
          {
            block: blockPromise,
            chain,
            request,
          },
        )
      : undefined
  // A rejection is thrown when the priority fee is awaited.
  priorityFeePromise?.catch(() => {})

  // The block error takes precedence over the priority fee error.
  const block = block_ ?? (await blockPromise)
  if (blockPromise)
    eip1559NetworkCache.set(
      client.uid,
      typeof block?.baseFeePerGas === 'bigint',
    )

  const baseFeeMultiplier = await (async () => {
    if (typeof chain?.fees?.baseFeeMultiplier === 'function')
      return chain.fees.baseFeeMultiplier({
        block: block as Block,
        client,
        request,
      } as ChainFeesFnParameters)
    return chain?.fees?.baseFeeMultiplier ?? 1.2
  })()
  if (baseFeeMultiplier < 1) throw new BaseFeeScalarError()

  const decimals = baseFeeMultiplier.toString().split('.')[1]?.length ?? 0
  const denominator = 10 ** decimals
  const multiply = (base: bigint) =>
    (base * BigInt(Math.round(baseFeeMultiplier * denominator))) /
    BigInt(denominator)

  if (typeof chain?.fees?.estimateFeesPerGas === 'function') {
    const fees = (await chain.fees.estimateFeesPerGas({
      block: block as Block,
      client,
      multiply,
      request,
      type,
    } as ChainEstimateFeesPerGasFnParameters)) as unknown as EstimateFeesPerGasReturnType<type>

    if (fees !== null) {
      if (type !== 'eip1559') return fees
      // Keep the fees that the request sets, as the estimate below does.
      const { maxFeePerGas, maxPriorityFeePerGas } =
        fees as EstimateFeesPerGasReturnType<'eip1559'>
      const priorityFee = request?.maxPriorityFeePerGas ?? maxPriorityFeePerGas
      return {
        maxFeePerGas:
          request?.maxFeePerGas ??
          maxFeePerGas - maxPriorityFeePerGas + priorityFee,
        maxPriorityFeePerGas: priorityFee,
      } as EstimateFeesPerGasReturnType<type>
    }
  }

  if (type === 'eip1559') {
    if (typeof block?.baseFeePerGas !== 'bigint')
      throw new Eip1559FeesNotSupportedError()

    const maxPriorityFeePerGas =
      typeof request?.maxPriorityFeePerGas === 'bigint'
        ? request.maxPriorityFeePerGas
        : await (priorityFeePromise ??
            internal_estimateMaxPriorityFeePerGas(
              client as Client<Transport, Chain>,
              {
                block: block as Block,
                chain,
                request,
              },
            ))

    const baseFeePerGas = multiply(block.baseFeePerGas)
    const maxFeePerGas =
      request?.maxFeePerGas ?? baseFeePerGas + maxPriorityFeePerGas

    return {
      maxFeePerGas,
      maxPriorityFeePerGas,
    } as EstimateFeesPerGasReturnType<type>
  }

  const gasPrice =
    request?.gasPrice ??
    multiply(await getAction(client, getGasPrice, 'getGasPrice')({}))
  return {
    gasPrice,
  } as EstimateFeesPerGasReturnType<type>
}

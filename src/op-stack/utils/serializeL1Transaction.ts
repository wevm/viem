import { InvalidSerializableTransactionError } from '../../errors/transaction.js'
import type { Chain } from '../../types/chain.js'
import type { Hex } from '../../types/misc.js'
import type {
  TransactionRequestEIP1559,
  TransactionRequestEIP2930,
  TransactionRequestEIP7702,
  TransactionRequestLegacy,
  TransactionSerializable,
} from '../../types/transaction.js'
import type { OneOf, UnionOmit } from '../../types/utils.js'
import { getTransactionType } from '../../utils/transaction/getTransactionType.js'
import { serializeTransaction } from '../../utils/transaction/serializeTransaction.js'
import { parseGwei } from '../../utils/unit/parseGwei.js'

export type L1FeeTransactionRequest = UnionOmit<
  OneOf<
    | TransactionRequestLegacy
    | TransactionRequestEIP2930
    | TransactionRequestEIP1559
    | TransactionRequestEIP7702
  >,
  'from'
>

// Set upper-limit-ish stub values. Shouldn't affect the estimate too much as we are
// tweaking dust bytes here (as opposed to long `data` bytes).
// See: https://github.com/ethereum-optimism/optimism/blob/54d02df55523c9e1b4b38ed082c12a42087323a0/packages/contracts-bedrock/src/L2/GasPriceOracle.sol#L242-L248.
const placeholderFee = parseGwei('5')
const placeholderPriorityFee = parseGwei('1')

export function serializeL1Transaction(
  args: L1FeeTransactionRequest,
  chain: Chain | null | undefined,
): Hex {
  let type: 'legacy' | 'eip2930' | 'eip1559' | 'eip7702' = 'eip1559'
  try {
    const inferred = getTransactionType(args as TransactionSerializable)
    if (
      inferred === 'legacy' ||
      inferred === 'eip2930' ||
      inferred === 'eip1559' ||
      inferred === 'eip7702'
    )
      type = inferred
  } catch (error) {
    if (!(error instanceof InvalidSerializableTransactionError)) throw error
  }

  const shared = {
    chainId: chain?.id ?? 1,
    data: args.data,
    gas: args.gas ?? (args.data ? 300_000n : 21_000n),
    nonce: args.nonce ?? 1,
    to: args.to,
    value: args.value,
  }

  if (type === 'legacy' || type === 'eip2930')
    return serializeTransaction({
      ...shared,
      accessList: args.accessList,
      gasPrice: args.gasPrice ?? placeholderFee,
      type,
    } as TransactionSerializable)

  const maxFeePerGas = args.maxFeePerGas ?? placeholderFee
  return serializeTransaction({
    ...shared,
    accessList: args.accessList,
    authorizationList: type === 'eip7702' ? args.authorizationList : undefined,
    maxFeePerGas,
    maxPriorityFeePerGas:
      args.maxPriorityFeePerGas ??
      (maxFeePerGas < placeholderPriorityFee
        ? maxFeePerGas
        : placeholderPriorityFee),
    type,
  } as TransactionSerializable)
}

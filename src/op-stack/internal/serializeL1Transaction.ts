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
import { numberToHex } from '../../utils/encoding/toHex.js'
import { keccak256 } from '../../utils/hash/keccak256.js'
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

/** Serializes the unsigned transaction that the gas price oracle prices, keeping the request's type, gas, nonce, and fees. */
export function serializeL1Transaction(
  args: L1FeeTransactionRequest,
  chain: Chain | null | undefined,
): Hex {
  const { authorizationList, gasPrice, maxFeePerGas, maxPriorityFeePerGas } =
    args

  // A request without a type or fee fields is priced as eip1559, without
  // `getTransactionType`, which throws for it.
  const inferred =
    args.type ||
    authorizationList !== undefined ||
    gasPrice !== undefined ||
    maxFeePerGas !== undefined ||
    maxPriorityFeePerGas !== undefined
      ? getTransactionType(args as TransactionSerializable)
      : 'eip1559'
  const type =
    inferred === 'legacy' || inferred === 'eip2930' || inferred === 'eip7702'
      ? inferred
      : 'eip1559'

  const shared = {
    accessList: args.accessList,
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
      gasPrice: gasPrice ?? placeholderFee,
      type,
    } as TransactionSerializable)

  // The placeholders stay within each other's bounds, so a request with only
  // one of the fees does not fail the tip-above-cap check.
  const maxFee =
    maxFeePerGas ??
    (maxPriorityFeePerGas && maxPriorityFeePerGas > placeholderFee
      ? maxPriorityFeePerGas
      : placeholderFee)
  return serializeTransaction({
    ...shared,
    authorizationList:
      type === 'eip7702'
        ? authorizationList?.map((authorization, index) =>
            // The oracle adds the size of the transaction's own signature, but
            // not the signatures inside authorizations, so one without a full
            // signature is priced with a distinct, incompressible placeholder.
            authorization.r === undefined ||
            authorization.s === undefined ||
            (authorization.yParity === undefined &&
              authorization.v === undefined)
              ? {
                  ...authorization,
                  r: keccak256(numberToHex(index * 2)),
                  s: keccak256(numberToHex(index * 2 + 1)),
                  yParity: 1,
                }
              : authorization,
          )
        : undefined,
    maxFeePerGas: maxFee,
    maxPriorityFeePerGas:
      maxPriorityFeePerGas ??
      (maxFee < placeholderPriorityFee ? maxFee : placeholderPriorityFee),
    type,
  } as TransactionSerializable)
}

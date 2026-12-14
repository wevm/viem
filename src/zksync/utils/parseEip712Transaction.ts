import { BaseError } from '../../errors/base.js'
import { InvalidSerializedTransactionError } from '../../errors/transaction.js'
import type { Hex } from '../../types/misc.js'
import {
  fromHex,
  fromRlp,
  hexToBigInt,
  hexToNumber,
} from '../../utils/index.js'
import { assertCanonicalIntegers } from '../../utils/transaction/parseTransaction.js'
import type { ZksyncTransactionSerializableEIP712 } from '../types/transaction.js'

export function parseEip712Transaction(
  transaction: Hex,
): ZksyncTransactionSerializableEIP712 {
  const payload = fromHex(transaction, 'bytes')
  if (payload[0] !== 113) throw new BaseError('transaction type must be eip712')

  function validHex(value: Hex): Hex {
    if (!value || value === '0x') return '0x0'
    return value
  }

  function parsePaymasterArray(arr: Hex[]) {
    if (arr.length === 0) return undefined
    if (arr.length !== 2)
      throw new BaseError(
        `Invalid paymaster parameters, expected to have length of 2, found ${arr.length}!`,
      )

    return {
      paymaster: arr[0],
      paymasterInput: arr[1],
    }
  }

  const raw = fromRlp(payload.slice(1)) as Hex[]
  if (raw.length !== 16)
    throw new InvalidSerializedTransactionError({
      attributes: {
        nonce: raw[0],
        maxPriorityFeePerGas: raw[1],
        maxFeePerGas: raw[2],
        gas: raw[3],
        to: raw[4],
        value: raw[5],
        data: raw[6],
        v: raw[7],
        r: raw[8],
        s: raw[9],
        chainId: raw[10],
        from: raw[11],
        gasPerPubdata: raw[12],
        factoryDeps: raw[13],
        customSignature: raw[14],
        paymasterParams: raw[15],
      },
      serializedTransaction: transaction,
      type: 'eip712',
    })

  assertCanonicalIntegers([
    raw[0],
    raw[1],
    raw[2],
    raw[3],
    raw[5],
    raw[7],
    raw[10],
    raw[12],
  ])

  const paymasterParams = parsePaymasterArray(raw[15] as unknown as Hex[])
  return {
    type: 'eip712',
    nonce: hexToNumber(validHex(raw[0])),
    maxPriorityFeePerGas: hexToBigInt(validHex(raw[1])),
    maxFeePerGas: hexToBigInt(validHex(raw[2])),
    gas: hexToBigInt(validHex(raw[3])),
    to: raw[4],
    value: hexToBigInt(validHex(raw[5])),
    data: raw[6],
    v: hexToBigInt(validHex(raw[7])),
    r: raw[8],
    s: raw[9],
    chainId: hexToNumber(validHex(raw[10])),
    from: raw[11],
    gasPerPubdata: hexToBigInt(validHex(raw[12])),
    factoryDeps: raw[13] as unknown as Hex[],
    customSignature: raw[14],
    paymaster: paymasterParams?.paymaster,
    paymasterInput: paymasterParams?.paymasterInput,
  }
}

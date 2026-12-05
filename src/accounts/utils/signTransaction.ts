import * as Frame_ox from 'ox/Frame'
import * as TxEnvelopeEip8141 from 'ox/TxEnvelopeEip8141'
import { BaseError, type BaseErrorType } from '../../errors/base.js'
import type { ErrorType } from '../../errors/utils.js'
import * as FrameTransaction from '../../frames/internal/transaction.js'
import type { Hex } from '../../types/misc.js'
import type {
  TransactionSerializable,
  TransactionSerialized,
} from '../../types/transaction.js'
import type { MaybePromise } from '../../types/utils.js'
import { concat } from '../../utils/data/concat.js'
import { padHex } from '../../utils/data/pad.js'
import {
  type Keccak256ErrorType,
  keccak256,
} from '../../utils/hash/keccak256.js'
import type { GetTransactionType } from '../../utils/transaction/getTransactionType.js'
import {
  type SerializeTransactionFn,
  serializeTransaction,
} from '../../utils/transaction/serializeTransaction.js'
import { signFrameTransaction } from './internal/signFrameTransaction.js'

import { privateKeyToAddress } from './privateKeyToAddress.js'
import { type SignErrorType, sign } from './sign.js'

export type SignTransactionParameters<
  serializer extends (
    ...args: never[]
  ) => MaybePromise<Hex> = SerializeTransactionFn<TransactionSerializable>,
  transaction extends Parameters<serializer>[0] = Parameters<serializer>[0],
> = {
  privateKey: Hex
  transaction: transaction
  serializer?: serializer | undefined
}

export type SignTransactionReturnType<
  serializer extends (
    ...args: never[]
  ) => MaybePromise<Hex> = SerializeTransactionFn<TransactionSerializable>,
  transaction extends Parameters<serializer>[0] = Parameters<serializer>[0],
> = TransactionSerialized<GetTransactionType<transaction>>

export type SignTransactionErrorType =
  | BaseErrorType
  | Keccak256ErrorType
  | SignErrorType
  | ErrorType

export async function signTransaction<
  serializer extends (
    ...args: never[]
  ) => MaybePromise<Hex> = SerializeTransactionFn<TransactionSerializable>,
  transaction extends Parameters<serializer>[0] = Parameters<serializer>[0],
>(
  parameters: SignTransactionParameters<serializer, transaction>,
): Promise<SignTransactionReturnType<serializer, transaction>> {
  const {
    privateKey,
    transaction: transaction_,
    serializer: serializer_ = serializeTransaction,
  } = parameters
  const serializer = serializer_ as SerializeTransactionFn
  const transaction = FrameTransaction.resolve(
    transaction_ as TransactionSerializable,
  )

  if (FrameTransaction.hasSigningFrames(transaction))
    return (await signFrameTransaction(
      transaction as FrameTransaction.Transaction,
      serializer,
    )) as SignTransactionReturnType<serializer, transaction>

  if (
    transaction.type === 'eip8141' ||
    (!transaction.type && transaction.frames !== undefined)
  ) {
    const {
      from: _from,
      gas: _gas,
      ...envelope
    } = transaction as FrameTransaction.Transaction & {
      from?: Hex | undefined
      gas?: bigint | undefined
    }
    const address = privateKeyToAddress(privateKey).toLowerCase() as Hex
    const key = padHex(address, { size: 32 })
    const isProof = (frame: (typeof envelope.frames)[number]) =>
      frame.mode === 'proof' || frame.mode === Frame_ox.modes.proof
    // Without proof frames, the sender proves the signature hash in a leading one.
    const frames = envelope.frames.some(isProof)
      ? envelope.frames
      : [
          Frame_ox.fromProof({ key: address, verifier: 'secp256k1' }),
          ...envelope.frames,
        ]
    const index = frames.findIndex((frame) => {
      if (!isProof(frame)) return false
      const proof = Frame_ox.toProof(frame)
      return (
        proof.verifier.toLowerCase() === Frame_ox.verifiers.secp256k1 &&
        proof.key.toLowerCase() === key &&
        proof.message === undefined &&
        /^0x0*$/.test(proof.proof)
      )
    })
    if (envelope.sender.toLowerCase() !== address.toLowerCase() || index === -1)
      throw new BaseError(
        'Expected an unsigned secp256k1 proof frame for the transaction sender.',
      )
    if (
      envelope.frames.some(
        (frame) =>
          ((typeof frame.flags === 'number' && (frame.flags & 2) !== 0) ||
            frame.flags === 'approveExecution' ||
            frame.flags === 'approveExecutionAndPayment') &&
          frame.to !== undefined &&
          frame.to.toLowerCase() !== address.toLowerCase(),
      )
    )
      throw new BaseError(
        'Execution approval must target the transaction sender.',
      )

    const proof = (proof?: Hex | undefined) =>
      frames.map((frame, i) =>
        i === index
          ? Frame_ox.fromProof({
              executionGas: frame.executionGas,
              key: address,
              proof,
              verifier: 'secp256k1',
            })
          : frame,
      )
    const signature = await sign({
      hash: TxEnvelopeEip8141.getSignPayload({
        ...envelope,
        frames: proof(),
        nonceKeys: envelope.nonceKeys ?? [],
        nonce: BigInt(envelope.nonce ?? 0),
      }),
      privateKey,
    })
    return (await serializer({
      ...envelope,
      frames: proof(
        concat([
          signature.v === 28n ? '0x01' : '0x00',
          signature.r,
          signature.s,
        ]),
      ),
    })) as SignTransactionReturnType<serializer, transaction>
  }

  const signableTransaction = (() => {
    // Sign the unsigned payload, without a signature set on the transaction
    // (e.g. one returned by `parseTransaction`).
    const unsigned = {
      ...transaction,
      r: undefined,
      s: undefined,
      v: undefined,
      yParity: undefined,
    } as typeof transaction
    // For EIP-4844 Transactions, we want to sign the transaction payload body (tx_payload_body) without the sidecars (ie. without the network wrapper).
    // See: https://github.com/ethereum/EIPs/blob/e00f4daa66bd56e2dbd5f1d36d09fd613811a48b/EIPS/eip-4844.md#networking
    if (transaction.type === 'eip4844')
      return {
        ...unsigned,
        sidecars: false as const,
      }
    return unsigned
  })() as typeof transaction

  const signature = await sign({
    hash: keccak256(await serializer(signableTransaction)),
    privateKey,
  })
  return (await serializer(
    transaction,
    signature,
  )) as SignTransactionReturnType<serializer, transaction>
}

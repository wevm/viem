import * as FrameProof_ox from 'ox/FrameProof'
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
    // Without proofs, the sender proves the signature hash with secp256k1.
    const supplied = envelope.proofs?.length
      ? envelope.proofs
      : [FrameProof_ox.from({ key: address, verifier: 'secp256k1' })]
    const index = supplied.findIndex(
      (proof) =>
        proof.verifier.toLowerCase() === FrameProof_ox.verifiers.secp256k1 &&
        proof.key.toLowerCase() === key &&
        proof.message === undefined &&
        /^0x0*$/.test(proof.proof),
    )
    if (envelope.sender.toLowerCase() !== address.toLowerCase() || index === -1)
      throw new BaseError(
        'Expected an unsigned secp256k1 proof for the transaction sender.',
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

    // The signature hash commits to the proof's length, so a claim-only proof is hashed as the 65-byte placeholder it becomes.
    const proofs = supplied.map((entry, i) =>
      i === index
        ? {
            ...entry,
            proof: padHex('0x', {
              size: FrameProof_ox.verifierProofSize.secp256k1,
            }),
          }
        : entry,
    )

    const signature = await sign({
      hash: TxEnvelopeEip8141.getSignPayload({
        ...envelope,
        proofs,
        nonceKeys: envelope.nonceKeys ?? [],
        nonce: BigInt(envelope.nonce ?? 0),
      }),
      privateKey,
    })
    const proof = concat([
      signature.v === 28n ? '0x01' : '0x00',
      signature.r,
      signature.s,
    ])
    return (await serializer({
      ...envelope,
      proofs: proofs.map((entry, i) =>
        i === index ? { ...entry, proof } : entry,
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

import type { Address } from 'abitype'
import * as LeanSphincs from 'ox/LeanSphincs'
import { BaseError } from '../errors/base.js'
import type { ErrorType } from '../errors/utils.js'
import * as FrameTransaction from '../frames/internal/transaction.js'
import type { Hex } from '../types/misc.js'
import type { TransactionSerializableEIP8141 } from '../types/transaction.js'
import type { LeanSphincsAccount } from './types.js'
import { signFrameTransaction } from './utils/internal/signFrameTransaction.js'

export type PrivateKeyToLeanSphincsAccountOptions = {
  /** Address of the smart account that verifies the key's signatures. */
  address: Address
}

export type PrivateKeyToLeanSphincsAccountErrorType =
  | LeanSphincs.getPublicKey.ErrorType
  | LeanSphincs.sign.ErrorType
  | ErrorType

/**
 * @description Creates an Account for a smart account whose frame transactions a leanSPHINCS (EIP-8504) key approves, from the key's 32-byte private key (`SK.seed`).
 *
 * Frame transactions sent from the Account get a leanSPHINCS verification frame automatically. Key generation and signing run on WebAssembly.
 *
 * :::warning
 * leanSPHINCS is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts
 * import { privateKeyToLeanSphincsAccount } from 'viem/accounts'
 *
 * const account = await privateKeyToLeanSphincsAccount(privateKey, {
 *   address: '0x...',
 * })
 * ```
 *
 * @param privateKey - The 32-byte leanSPHINCS private key.
 * @param options - The smart account address.
 * @returns A leanSPHINCS Account.
 */
export async function privateKeyToLeanSphincsAccount(
  privateKey: Hex,
  options: PrivateKeyToLeanSphincsAccountOptions,
): Promise<LeanSphincsAccount> {
  const { address } = options
  const leanSphincs = await LeanSphincs.wasm()

  return {
    address,
    publicKey: leanSphincs.getPublicKey({ privateKey }),
    async sign({ hash }) {
      return leanSphincs.sign({ payload: hash, privateKey })
    },
    async signMessage() {
      throw new UnsupportedError('signMessage')
    },
    async signTransaction(transaction, options) {
      const resolved = FrameTransaction.resolve(
        transaction as TransactionSerializableEIP8141,
      )
      if (!FrameTransaction.hasSigningFrames(resolved))
        throw new UnsupportedError('signTransaction')
      return signFrameTransaction(
        resolved as TransactionSerializableEIP8141,
        options?.serializer as never,
      )
    },
    async signTypedData() {
      throw new UnsupportedError('signTypedData')
    },
    source: 'leanSphincs',
    type: 'local',
  }
}

class UnsupportedError extends BaseError {
  override readonly name = 'PrivateKeyToLeanSphincsAccount.UnsupportedError'

  constructor(method: string) {
    super(
      `\`${method}\` is not supported: leanSPHINCS accounts sign only frame transactions.`,
    )
  }
}

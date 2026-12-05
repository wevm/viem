import type { Address } from 'abitype'
import * as LeanSphincs from 'ox/LeanSphincs'
import type { CustomSource, LocalAccount } from '../accounts/types.js'
import { signFrameTransaction } from '../accounts/utils/internal/signFrameTransaction.js'
import { BaseError } from '../errors/base.js'
import type { ErrorType as ErrorType_ } from '../errors/utils.js'
import type { Hex } from '../types/misc.js'
import type { TransactionSerializableEIP8141 } from '../types/transaction.js'
import type { Prettify } from '../types/utils.js'
import * as FrameTransaction from './internal/transaction.js'

/** A smart account whose frame transactions a leanSPHINCS key approves. */
export type LeanSphincsAccount = Prettify<
  LocalAccount<'leanSphincs'> & {
    /** Signs a 32-byte hash, returning a 7,740-byte leanSPHINCS signature. */
    sign: NonNullable<CustomSource['sign']>
  }
>

/**
 * Instantiates an Account for a smart account whose frame transactions a leanSPHINCS key approves, from the key's 32-byte private key (`SK.seed`).
 *
 * Frame transactions sent from the Account get a `leanSphincs` verification frame automatically, proved by the protocol's leanSPHINCS verifier. Key generation and signing run on WebAssembly.
 *
 * :::warning
 * leanSPHINCS is experimental. Do not use it in production yet.
 * :::
 *
 * - Docs: https://viem.sh/docs/frames/account
 *
 * @example
 * ```ts
 * import { Account } from 'viem/frames'
 *
 * const account = await Account.fromLeanSphincs('0x...', {
 *   address: '0x...',
 * })
 * ```
 *
 * @param privateKey - The 32-byte leanSPHINCS private key.
 * @param options - The smart account address.
 * @returns Account.
 */
export async function fromLeanSphincs(
  privateKey: Hex,
  options: fromLeanSphincs.Options,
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

export declare namespace fromLeanSphincs {
  /** Options for `Account.fromLeanSphincs`. */
  type Options = {
    /** Address of the smart account whose code checks the key's leanSPHINCS claim with `HASCLAIM`. */
    address: Address
  }

  /** Errors from key generation or signing. */
  type ErrorType =
    | LeanSphincs.getPublicKey.ErrorType
    | LeanSphincs.sign.ErrorType
    | UnsupportedError
    | ErrorType_
}

/** Thrown when a leanSPHINCS Account is asked to sign anything but a frame transaction. */
export class UnsupportedError extends BaseError {
  override readonly name = 'Account.UnsupportedError'

  constructor(method: string) {
    super(
      `Account.fromLeanSphincs: \`${method}\` is not supported. leanSPHINCS accounts sign only frame transactions.`,
    )
  }
}

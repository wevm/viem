import type { Address } from 'abitype'
import * as Hex_ox from 'ox/Hex'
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
    /** Signs a 32-byte hash followed by four zero bytes, returning a 5,646-byte leanSPHINCS signature. */
    sign: NonNullable<CustomSource['sign']>
  }
>

/**
 * Instantiates an Account for a smart account whose frame transactions a leanSPHINCS key approves, from the key's 32-byte private key (seed).
 *
 * Frame transactions sent from the Account get a `leanSphincs` verification frame automatically, proved by the protocol's leanSPHINCS verifier. `publicKey` is the 36-byte leanSPHINCS public key; the smart account checks claims keyed by its Keccak-256 hash.
 *
 * Key generation takes seconds in JavaScript. Call `LeanSphincs.install()` from `ox/wasm` first to run key generation and signing on WebAssembly.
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
 * const account = Account.fromLeanSphincs('0x...', {
 *   address: '0x...',
 * })
 * ```
 *
 * @param privateKey - The 32-byte leanSPHINCS private key.
 * @param options - The smart account address.
 * @returns Account.
 */
export function fromLeanSphincs(
  privateKey: Hex,
  options: fromLeanSphincs.Options,
): LeanSphincsAccount {
  const { address } = options
  const publicKey = LeanSphincs.getPublicKey({ privateKey })
  let signingKey: Hex | undefined

  return {
    address,
    publicKey,
    async sign({ hash }) {
      signingKey ??= LeanSphincs.getSigningKey({ privateKey })
      return LeanSphincs.sign({
        payload: Hex_ox.concat(hash, '0x00000000'),
        signingKey,
      })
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

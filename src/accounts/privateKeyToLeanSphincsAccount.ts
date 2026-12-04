import * as LeanSphincs from 'ox/LeanSphincs'
import type { ErrorType } from '../errors/utils.js'
import type { Hex } from '../types/misc.js'
import type { LeanSphincsAccount } from './types.js'

export type PrivateKeyToLeanSphincsAccountErrorType =
  | LeanSphincs.getPublicKey.ErrorType
  | LeanSphincs.sign.ErrorType
  | ErrorType

/**
 * @description Creates a leanSPHINCS (EIP-8504) Account from a 32-byte private key (`SK.seed`). A smart account that verifies its signatures uses it as an owner.
 *
 * Key generation and signing run on WebAssembly.
 *
 * :::warning
 * leanSPHINCS is experimental. Do not use it in production yet.
 * :::
 *
 * @example
 * ```ts
 * import { generatePrivateKey, privateKeyToLeanSphincsAccount } from 'viem/accounts'
 *
 * const owner = await privateKeyToLeanSphincsAccount(generatePrivateKey())
 * ```
 *
 * @param privateKey - The 32-byte leanSPHINCS private key.
 * @returns A leanSPHINCS Account.
 */
export async function privateKeyToLeanSphincsAccount(
  privateKey: Hex,
): Promise<LeanSphincsAccount> {
  const leanSphincs = await LeanSphincs.wasm()

  return {
    publicKey: leanSphincs.getPublicKey({ privateKey }),
    async sign({ hash }) {
      return leanSphincs.sign({ payload: hash, privateKey })
    },
    type: 'leanSphincs',
  }
}

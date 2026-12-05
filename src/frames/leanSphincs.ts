import * as Frame_ox from 'ox/Frame'
import * as Hex from 'ox/Hex'
import type { LeanSphincsAccount } from '../accounts/types.js'
import type { Frame as Frame_ } from '../types/frame.js'
import * as Frame from './Frame.js'

/** Byte length of a leanSPHINCS signature. */
const signatureSize = 7740

/**
 * Creates execution approval for a leanSPHINCS smart account, including payment unless another frame approves payment.
 *
 * Frame transactions sent from a leanSPHINCS account get this frame automatically; add it yourself to place it among other frames.
 *
 * The account's signature is an `arbitrary` entry that signs the transaction's signature hash. The `VERIFY` frame calls `account.address` with the entry's signature index as 32 bytes of data; the smart account must read the entry, verify it against the account's public key, and approve.
 *
 * The smart account rejects placeholder signatures, so preparation estimates gas by signing and simulating the transaction.
 *
 * - Docs: https://viem.sh/docs/frames/leanSphincs
 *
 * @example
 * ```ts
 * import { privateKeyToLeanSphincsAccount } from 'viem/accounts'
 * import { calls, leanSphincs } from 'viem/frames'
 *
 * const account = await privateKeyToLeanSphincsAccount(privateKey, {
 *   address: '0x...',
 * })
 *
 * frames: [sponsor, leanSphincs({ account }), calls([{ to, value: 1n }])]
 * ```
 *
 * @param options - The leanSPHINCS account and optional frame gas budgets.
 * @returns A verification helper that signs the finalized transaction.
 */
export function leanSphincs(options: leanSphincs.Options) {
  const { account, ...frame } = options

  return Frame.from(function prepare(context) {
    const { entries, signatureIndex } = context
    const hasPayer = entries.some(
      (candidate) =>
        candidate.prepare !== prepare &&
        (candidate.frame.flags === 'approvePayment' ||
          candidate.frame.flags === 'approveExecutionAndPayment' ||
          (typeof candidate.frame.flags === 'number' &&
            (candidate.frame.flags & Frame_ox.flags.approvePayment) !== 0)),
    )

    return {
      frame: {
        ...frame,
        data: Hex.fromNumber(signatureIndex, { size: 32 }),
        flags: hasPayer ? 'approveExecution' : 'approveExecutionAndPayment',
        mode: 'verify',
        to: account.address,
      },
      signatures: [
        {
          placeholder: Hex.padLeft('0x', signatureSize),
          scheme: 'arbitrary',
          simulation: 'signature',
          sign(parameters) {
            return account.sign({ hash: parameters.hash })
          },
        },
      ],
    }
  })
}

export declare namespace leanSphincs {
  /** Account and gas budgets for execution approval. */
  type Options = {
    /** leanSPHINCS account that signs, and whose smart account verifies and approves. */
    account: LeanSphincsAccount
  } & Pick<Frame_, 'executionGas' | 'stateGas'>
}

import type { Address } from 'abitype'
import * as Frame_ox from 'ox/Frame'
import * as Hex from 'ox/Hex'
import type { Hex as Hex_ } from '../types/misc.js'
import * as Frame from './Frame.js'

/** Byte length of a leanSPHINCS signature. */
export const signatureSize = 7740

/**
 * Creates execution approval for a smart account that checks a leanSPHINCS signature, including payment unless another frame approves payment.
 *
 * The signature is an `arbitrary` entry that signs the transaction's signature hash. The `VERIFY` frame calls `account.address` with the entry's signature index as 32 bytes of data; the account must read the entry, verify it against its key, and approve.
 *
 * Node gas filling runs the `VERIFY` frame with a zero placeholder signature, which the account rejects, so give every frame of the transaction explicit `executionGas` and `stateGas`.
 *
 * - Docs: https://viem.sh/docs/frames/leanSphincs
 *
 * @example
 * ```ts
 * import { calls, leanSphincs } from 'viem/frames'
 *
 * frames: [
 *   leanSphincs({ account, executionGas: 99_900n, stateGas: 0n }),
 *   calls([{ to, value: 1n, executionGas: 21_000n, stateGas: 0n }]),
 * ]
 * ```
 *
 * @param options - The account and its frame gas budgets.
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
    /** Smart account that verifies the signature, and the leanSPHINCS key that signs for it. */
    account: Account
    /**
     * Execution gas for the account's verification. The node cannot estimate it, because the placeholder signature does not verify.
     * Public mempools admit at most 100,000 gas of validation, including the signature's intrinsic cost.
     */
    executionGas: bigint
    /** State gas for the account's verification, such as account creation when approval increments a new sender's nonce. */
    stateGas: bigint
  }

  /** A smart account address with a leanSPHINCS signer. */
  type Account = {
    /** Address of the smart account. */
    address: Address
    /** Signs a 32-byte hash, returning a 7,740-byte leanSPHINCS signature. */
    sign: (parameters: { hash: Hex_ }) => Promise<Hex_>
  }
}

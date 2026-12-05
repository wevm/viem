import * as Frame_ox from 'ox/Frame'
import type { Frame as Frame_ } from '../types/frame.js'
import type { LeanSphincsAccount } from './Account.js'
import * as Frame from './Frame.js'

/**
 * Creates execution approval for a leanSPHINCS smart account, including payment unless another frame approves payment.
 *
 * Frame transactions sent from a leanSPHINCS account get this frame automatically; add it yourself to place it among other frames.
 *
 * A leading proof frame proves the account's public key signed the transaction's signature hash, evaluated by the protocol's leanSPHINCS verifier. The `VERIFY` frame calls `account.address`, whose code must check the claim with `HASCLAIM` and approve.
 *
 * - Docs: https://viem.sh/docs/frames/leanSphincs
 *
 * @example
 * ```ts
 * import { Account, calls, leanSphincs } from 'viem/frames'
 *
 * const account = await Account.fromLeanSphincs(privateKey, {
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
    const { entries } = context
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
        flags: hasPayer ? 'approveExecution' : 'approveExecutionAndPayment',
        mode: 'verify',
        to: account.address,
      },
      proofs: [
        {
          key: account.publicKey,
          verifier: 'leanSphincs',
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
    /** leanSPHINCS account that signs, and whose smart account checks the claim and approves. */
    account: LeanSphincsAccount
  } & Pick<Frame_, 'executionGas' | 'stateGas'>
}

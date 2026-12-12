import * as Frame_ox from 'ox/Frame'
import * as Hash from 'ox/Hash'
import * as Hex from 'ox/Hex'
import type { Frame as Frame_ } from '../types/frame.js'
import type { LeanSphincsAccount } from './Account.js'
import * as Frame from './Frame.js'

/**
 * Creates execution approval for a leanSPHINCS smart account, including payment unless another frame approves payment.
 *
 * Frame transactions sent from a leanSPHINCS account get this frame automatically; add it yourself to place it among other frames.
 *
 * A transaction proof shows the account's public key signed the transaction's signature hash, evaluated by the protocol's leanSPHINCS verifier. The claim key is the Keccak-256 hash of the 36-byte public key, and the proof is the public key followed by its signature. The `VERIFY` frame calls `account.address`, whose code must check the claim with `HASCLAIM` and approve.
 *
 * - Docs: https://viem.sh/docs/frames/leanSphincs
 *
 * @example
 * ```ts
 * import { Account, calls, leanSphincs } from 'viem/frames'
 *
 * const account = Account.fromLeanSphincs(privateKey, {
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
          key: Hash.keccak256(account.publicKey),
          verifier: 'leanSphincs',
          async sign(parameters) {
            const signature = await account.sign({ hash: parameters.hash })
            return Hex.concat(account.publicKey, signature)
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

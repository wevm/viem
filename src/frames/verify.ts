import * as Frame_ox from 'ox/Frame'
import * as Signature from 'ox/Signature'
import type { PrivateKeyAccount } from '../accounts/types.js'
import type { Frame as Frame_ } from '../types/frame.js'
import { concat } from '../utils/data/concat.js'
import { slice } from '../utils/data/slice.js'
import * as Frame from './Frame.js'

/**
 * Creates execution approval for a default account, including payment unless another frame approves payment.
 *
 * The account's code-free default code approves when a leading proof frame proves the account signed the transaction's signature hash with secp256k1.
 *
 * - Docs: https://viem.sh/docs/frames/verify
 * @param options - The private-key account and optional frame gas budgets.
 * @returns A verification helper that signs the finalized transaction.
 */
export function verify(options: verify.Options) {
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
          key: account.address,
          verifier: 'secp256k1',
          async sign(parameters) {
            const signature = await account.sign({ hash: parameters.hash })
            const { yParity } = Signature.fromHex(signature)
            // Protocol secp256k1 proofs are `yParity || r || s`.
            return concat([yParity ? '0x01' : '0x00', slice(signature, 0, 64)])
          },
        },
      ],
    }
  })
}

export declare namespace verify {
  /** Account and gas budgets for execution approval. */
  type Options = {
    /** Account that signs the transaction. */
    account: PrivateKeyAccount
  } & Pick<Frame_, 'executionGas' | 'stateGas'>
}

import type { Errors, Hex } from 'ox'
import { Channel } from 'ox/tempo'

import type * as Account from '../../../core/Account.js'
import type * as Chain from '../../../core/Chain.js'
import type * as Client from '../../../core/Client.js'
import * as Abis from '../../Abis.js'
import * as Addresses from '../../Addresses.js'
import type { ReadParameters } from '../../internal/types.js'
import { defineCall, read } from '../../internal/utils.js'
import type * as TempoErrors from '../../errors.js'

/**
 * Verifies a TIP-20 channel reserve voucher signature.
 *
 * Returns whether `signature` is a valid voucher for `cumulativeAmount` from the
 * channel's voucher signer (`authorizedSigner` if set, else the payer). It does
 * not check `cumulativeAmount` against the channel's deposit or settled amount.
 * Throws `ChannelNotFoundError` when the channel does not exist.
 *
 * @example
 * ```ts
 * import { Client, http } from 'viem'
 * import { tempo } from 'viem/chains'
 * import { Actions } from 'viem/tempo'
 * import { Value } from 'viem/utils'
 *
 * const client = Client.create({
 *   chain: tempo,
 *   transport: http(),
 * })
 *
 * const valid = await Actions.channel.verifyVoucher(client, {
 *   channel,
 *   cumulativeAmount: Value.from('40', 6),
 *   signature: '0x...',
 * })
 * ```
 *
 * @param client - Client.
 * @param options - Options.
 * @returns Whether the voucher signature is valid.
 */
export async function verifyVoucher<
  chain extends Chain.Chain | undefined,
  account extends Account.Account | undefined,
>(
  client: Client.Client<chain, account>,
  options: verifyVoucher.Options,
): Promise<verifyVoucher.ReturnType> {
  // Keep call arguments (notably `signature`) out of the read request.
  const { channel, cumulativeAmount, signature, ...rest } = options
  return read(client, {
    ...rest,
    ...verifyVoucher.call({ channel, cumulativeAmount, signature }),
  })
}

export namespace verifyVoucher {
  export type Options = ReadParameters & Args

  export type Args = {
    /** TIP-20 channel. */
    channel: Channel.from.Value
    /** Total voucher amount signed for the channel. */
    cumulativeAmount: bigint
    /** Voucher signature. */
    signature: Hex.Hex
  }

  export type ReturnType = boolean

  // TODO: exhaustive error type
  export type ErrorType =
    | TempoErrors.ExecutionErrorType
    | Errors.GlobalErrorType

  /**
   * Defines a call to the `verifyVoucher` function.
   *
   * Can be passed to [`multicall`](https://viem.sh/docs/contract/multicall).
   *
   * @example
   * ```ts
   * import { Actions } from 'viem/tempo'
   * import { Value } from 'viem/utils'
   *
   * const call = Actions.channel.verifyVoucher.call({
   *   channel,
   *   cumulativeAmount: Value.from('40', 6),
   *   signature: '0x...',
   * })
   * ```
   *
   * @param args - Arguments.
   * @returns The call.
   */
  export function call(args: Args) {
    const { channel, cumulativeAmount, signature } = args
    return defineCall({
      abi: Abis.tip20ChannelReserve,
      address: Addresses.tip20ChannelReserve,
      args: [Channel.from(channel), cumulativeAmount, signature],
      functionName: 'verifyVoucher',
    })
  }
}

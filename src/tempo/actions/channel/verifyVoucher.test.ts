import { Value } from 'ox'
import { Channel } from 'ox/tempo'
import * as tempo from '~test/tempo.js'
import { describe, expect, test } from 'vitest'

import { Account, Actions, Hardfork } from 'viem/tempo'

const payer = Account.fromSecp256k1(tempo.accounts[0]!.privateKey)
const payee = Account.fromSecp256k1(tempo.accounts[1]!.privateKey)
const operator = Account.fromSecp256k1(tempo.accounts[2]!.privateKey)
const client = tempo.getClient({ account: payer, feeToken: tempo.pathUsd })

const zeroHash =
  '0x0000000000000000000000000000000000000000000000000000000000000000'

/** Whether the test chain serves `verifyVoucher` (T15, TIP-1166). */
const supported = !Hardfork.lt(
  (process.env.VITE_TEMPO_HARDFORK ?? 'Tnext').toLowerCase(),
  't15',
)

describe.runIf(supported)('verifyVoucher', () => {
  test('default', async () => {
    const { channelId, channel } = await setupChannel()
    const cumulativeAmount = Value.from('40', 6)
    const signature = await Account.signVoucher(payer, {
      chainId: client.chain!.id,
      channel: channelId,
      cumulativeAmount,
    })

    expect(
      await Actions.channel.verifyVoucher(client, {
        channel,
        cumulativeAmount,
        signature,
      }),
    ).toMatchInlineSnapshot(`true`)
  })

  test('behavior: decorator', async () => {
    const { channelId, channel } = await setupChannel()
    const cumulativeAmount = Value.from('40', 6)
    const signature = await client.channel.signVoucher({
      channel: channelId,
      cumulativeAmount,
    })

    const valid = await client.channel.verifyVoucher({
      channel,
      cumulativeAmount,
      signature,
    })

    expect(valid).toMatchInlineSnapshot(`true`)
  })

  test('behavior: amount is not checked against the deposit', async () => {
    const { channelId, channel } = await setupChannel()
    const cumulativeAmount = Value.from('1000', 6)

    const valid = await Actions.channel.verifyVoucher(client, {
      channel,
      cumulativeAmount,
      signature: await Account.signVoucher(payer, {
        chainId: client.chain!.id,
        channel: channelId,
        cumulativeAmount,
      }),
    })

    expect(valid).toMatchInlineSnapshot(`true`)
  })

  test('behavior: mismatched amount', async () => {
    const { channelId, channel } = await setupChannel()
    const signature = await Account.signVoucher(payer, {
      chainId: client.chain!.id,
      channel: channelId,
      cumulativeAmount: Value.from('40', 6),
    })

    const valid = await Actions.channel.verifyVoucher(client, {
      channel,
      cumulativeAmount: Value.from('41', 6),
      signature,
    })

    expect(valid).toMatchInlineSnapshot(`false`)
  })

  test('behavior: signer is not the voucher signer', async () => {
    const { channelId, channel } = await setupChannel()
    const cumulativeAmount = Value.from('40', 6)

    const valid = await Actions.channel.verifyVoucher(client, {
      channel,
      cumulativeAmount,
      signature: await Account.signVoucher(payee, {
        chainId: client.chain!.id,
        channel: channelId,
        cumulativeAmount,
      }),
    })

    expect(valid).toMatchInlineSnapshot(`false`)
  })

  test('error: channel not found', async () => {
    const { channelId, channel } = await setupChannel()
    const cumulativeAmount = Value.from('40', 6)
    const signature = await Account.signVoucher(payer, {
      chainId: client.chain!.id,
      channel: channelId,
      cumulativeAmount,
    })

    await expect(
      Actions.channel.verifyVoucher(client, {
        channel: { ...channel, salt: `0x${'11'.repeat(32)}` },
        cumulativeAmount,
        signature,
      }),
    ).rejects.toThrow(Actions.channel.ChannelNotFoundError)
  })
})

describe('verifyVoucher.call', () => {
  test('default', () => {
    const channel = Channel.from({
      expiringNonceHash: zeroHash,
      payee: payee.address,
      payer: payer.address,
      salt: zeroHash,
      token: tempo.alphaUsd,
    })

    const { abi: _, ...call } = Actions.channel.verifyVoucher.call({
      channel,
      cumulativeAmount: Value.from('40', 6),
      signature: `0x${'ab'.repeat(65)}`,
    })

    expect(call).toMatchInlineSnapshot(`
      {
        "address": "0x4d50500000000000000000000000000000000000",
        "args": [
          {
            "authorizedSigner": "0x0000000000000000000000000000000000000000",
            "expiringNonceHash": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "operator": "0x0000000000000000000000000000000000000000",
            "payee": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
            "payer": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
            "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "token": "0x20c0000000000000000000000000000000000001",
          },
          40000000n,
          "0xababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababab",
        ],
        "data": "0xcabd6d5a000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb9226600000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8000000000000000000000000000000000000000000000000000000000000000000000000000000000000000020c00000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000002625a0000000000000000000000000000000000000000000000000000000000000001200000000000000000000000000000000000000000000000000000000000000041ababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababab00000000000000000000000000000000000000000000000000000000000000",
        "functionName": "verifyVoucher",
        "to": "0x4d50500000000000000000000000000000000000",
      }
    `)
  })
})

async function setupChannel() {
  const { receipt, ...opened } = await Actions.channel.openSync(client, {
    deposit: Value.from('100', 6),
    operator: operator.address,
    payee: payee.address,
    token: tempo.alphaUsd,
  })
  const channel = Channel.from({
    authorizedSigner: opened.authorizedSigner,
    expiringNonceHash: opened.expiringNonceHash,
    operator: opened.operator,
    payee: opened.payee,
    payer: opened.payer,
    salt: opened.salt,
    token: opened.token,
  })

  return { ...opened, channel, receipt }
}

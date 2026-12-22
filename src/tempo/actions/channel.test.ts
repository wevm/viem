import type { Hex } from 'ox'
import { AccountConfig } from 'ox/tempo'
import { parseEventLogs, parseUnits, toHex, zeroAddress, zeroHash } from 'viem'
import { generatePrivateKey } from 'viem/accounts'
import { Abis, Channel } from 'viem/tempo'
import { beforeAll, describe, expect, test } from 'vitest'
import {
  accounts,
  chain,
  feeToken,
  getClient,
  nodeEnv,
  setupFeeToken,
  setupToken,
} from '~test/tempo/config.js'
import * as Account from '../Account.js'
import * as actions from './index.js'

const payer = accounts[0]
const payee = accounts[1]
const operator = accounts[2]

const payerClient = getClient({
  account: payer,
  chain: chain.extend({ feeToken }),
})

const operatorClient = getClient({
  account: operator,
  chain: chain.extend({ feeToken }),
})

/**
 * Whether the test chain accepts configurable voucher signers (T15, TIP-1166).
 * Earlier forks reject a registered configurable signer with `RootKeyRetired`.
 */
const openingCommitments =
  Number(/^T(\d+)$/.exec(import.meta.env.VITE_TEMPO_HARDFORK ?? '')?.[1]) >= 15

let token: `0x${string}`
let signerId = 0

let tokenId = 0
let channelReserveSupported = false
let verifyVoucherSupported = false

describe.runIf(nodeEnv === 'localnet')('channel', () => {
  beforeAll(async () => {
    channelReserveSupported = await supportsFork(5)
    verifyVoucherSupported = await supportsFork(15)
    if (!channelReserveSupported) return

    await Promise.all([
      setupFeeToken(payerClient, { account: payee }),
      setupFeeToken(payerClient, { account: operator }),
    ])
  })

  test('open and getStates', async (ctx) => {
    if (!channelReserveSupported) ctx.skip()

    const { channelId, channel, receipt } = await setupChannel()

    expect(receipt.status).toBe('success')
    expect(channelId).toBe(Channel.computeId(channel, { chainId: chain.id }))

    const stateById = await actions.channel.getStates(payerClient, {
      channel: channelId,
    })
    const stateByChannel = await actions.channel.getStates(payerClient, {
      channel,
    })
    const states = await actions.channel.getStates(payerClient, {
      channel: [channelId, channel, zeroHash],
    })

    expect(stateById).toEqual({
      closeRequestedAt: 0,
      deposit: parseUnits('100', 6),
      settled: 0n,
    })
    expect(stateByChannel).toEqual(stateById)
    expect(states).toEqual([
      stateById,
      stateById,
      { closeRequestedAt: 0, deposit: 0n, settled: 0n },
    ])
  })

  test('behavior: open defaults', async (ctx) => {
    if (!channelReserveSupported) ctx.skip()

    tokenId += 1
    const { token } = await setupToken(payerClient, {
      name: `Channel Test ${tokenId}`,
      symbol: `CHT${tokenId}`,
    })
    const { receipt, ...opened } = await actions.channel.openSync(payerClient, {
      deposit: parseUnits('100', 6),
      payee: payee.address,
      token,
    })

    expect(receipt.status).toBe('success')
    expect(opened.authorizedSigner).toBe(zeroAddress)
    expect(opened.operator).toBe(zeroAddress)
    expect(opened.salt).toMatch(/^0x[0-9a-fA-F]{64}$/)
  })

  test('behavior: explicit salt', async (ctx) => {
    if (!channelReserveSupported) ctx.skip()

    tokenId += 1
    const { token } = await setupToken(payerClient, {
      name: `Channel Test ${tokenId}`,
      symbol: `CHT${tokenId}`,
    })
    const { receipt, ...opened } = await actions.channel.openSync(payerClient, {
      deposit: parseUnits('100', 6),
      payee: payee.address,
      salt: zeroHash,
      token,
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

    expect(receipt.status).toBe('success')
    expect(opened.salt).toBe(zeroHash)
    expect(opened.channelId).toBe(
      Channel.computeId(channel, { chainId: chain.id }),
    )
  })

  test('settle', async (ctx) => {
    if (!channelReserveSupported) ctx.skip()

    const { channelId, channel, token } = await setupChannel()
    const payeeBalance = await actions.token.getBalance(payerClient, {
      account: payee.address,
      token,
    })
    const signature = await signVoucher({
      channel: channelId,
      cumulativeAmount: parseUnits('40', 6),
    })

    const { receipt, ...settled } = await actions.channel.settleSync(
      operatorClient,
      {
        cumulativeAmount: parseUnits('40', 6),
        channel,
        signature,
      },
    )

    expect(receipt.status).toBe('success')
    expect(settled).toMatchObject({
      channelId,
      cumulativeAmount: parseUnits('40', 6),
      deltaPaid: parseUnits('40', 6),
      newSettled: parseUnits('40', 6),
      payee: payee.address,
      payer: payer.address,
    })

    const state = await actions.channel.getStates(payerClient, {
      channel,
    })
    expect(state).toEqual({
      closeRequestedAt: 0,
      deposit: parseUnits('100', 6),
      settled: parseUnits('40', 6),
    })
    const payeeBalanceAfter = await actions.token.getBalance(payerClient, {
      account: payee.address,
      token,
    })
    expect(payeeBalanceAfter.amount).toBe(
      payeeBalance.amount + parseUnits('40', 6),
    )
  })

  test('signVoucher', async (ctx) => {
    if (!channelReserveSupported) ctx.skip()

    const { channelId, channel } = await setupChannel()
    const cumulativeAmount = parseUnits('40', 6)

    const signature = await actions.channel.signVoucher(payerClient, {
      channel,
      cumulativeAmount,
    })
    const signatureById = await actions.channel.signVoucher(payerClient, {
      channel: channelId,
      cumulativeAmount,
    })

    expect(signature).toBe(signatureById)
    expect(signature).toBe(
      await payer.signVoucher({
        chainId: chain.id,
        channel: channelId,
        cumulativeAmount,
      }),
    )
  })

  test('verifyVoucher', async (ctx) => {
    if (!verifyVoucherSupported) ctx.skip()

    const { channelId, channel } = await setupChannel()
    const cumulativeAmount = parseUnits('40', 6)
    const signature = await signVoucher({
      channel: channelId,
      cumulativeAmount,
    })

    expect(
      await actions.channel.verifyVoucher(payerClient, {
        channel,
        cumulativeAmount,
        signature,
      }),
    ).toBe(true)

    // Not checked against the deposit.
    const overDeposit = parseUnits('1000', 6)
    expect(
      await actions.channel.verifyVoucher(payerClient, {
        channel,
        cumulativeAmount: overDeposit,
        signature: await signVoucher({
          channel: channelId,
          cumulativeAmount: overDeposit,
        }),
      }),
    ).toBe(true)

    expect(
      await actions.channel.verifyVoucher(payerClient, {
        channel,
        cumulativeAmount: parseUnits('41', 6),
        signature,
      }),
    ).toBe(false)

    const otherSignature = await payee.signVoucher({
      chainId: chain.id,
      channel: channelId,
      cumulativeAmount,
    })
    expect(
      await actions.channel.verifyVoucher(payerClient, {
        channel,
        cumulativeAmount,
        signature: otherSignature,
      }),
    ).toBe(false)

    await expect(
      actions.channel.verifyVoucher(payerClient, {
        channel: { ...channel, salt: `0x${'11'.repeat(32)}` },
        cumulativeAmount,
        signature,
      }),
    ).rejects.toMatchObject({
      name: 'ChannelNotFoundError',
    })
  })

  test('topUp', async (ctx) => {
    if (!channelReserveSupported) ctx.skip()

    const { channelId, channel } = await setupChannel()

    await actions.channel.requestCloseSync(payerClient, {
      channel,
    })
    const requestedState = await actions.channel.getStates(payerClient, {
      channel,
    })
    expect(requestedState.closeRequestedAt).toBeGreaterThan(0)

    const { receipt, ...topUp } = await actions.channel.topUpSync(payerClient, {
      additionalDeposit: parseUnits('25', 6),
      channel,
    })

    expect(receipt.status).toBe('success')
    expect(topUp).toMatchObject({
      additionalDeposit: parseUnits('25', 6),
      channelId,
      newDeposit: parseUnits('125', 6),
      payee: payee.address,
      payer: payer.address,
    })

    const state = await actions.channel.getStates(payerClient, {
      channel: channelId,
    })
    expect(state).toEqual({
      closeRequestedAt: 0,
      deposit: parseUnits('125', 6),
      settled: 0n,
    })
  })

  test('close', async (ctx) => {
    if (!channelReserveSupported) ctx.skip()

    const { channelId, channel, token } = await setupChannel()
    const payerBalance = await actions.token.getBalance(payerClient, {
      account: payer.address,
      token,
    })
    const payeeBalance = await actions.token.getBalance(payerClient, {
      account: payee.address,
      token,
    })
    const signature = await signVoucher({
      channel: channelId,
      cumulativeAmount: parseUnits('80', 6),
    })

    const { receipt, ...closed } = await actions.channel.closeSync(
      operatorClient,
      {
        captureAmount: parseUnits('40', 6),
        cumulativeAmount: parseUnits('80', 6),
        channel,
        signature,
      },
    )

    expect(receipt.status).toBe('success')
    expect(closed).toMatchObject({
      channelId,
      payee: payee.address,
      payer: payer.address,
      refundedToPayer: parseUnits('60', 6),
      settledToPayee: parseUnits('40', 6),
    })

    const state = await actions.channel.getStates(payerClient, {
      channel,
    })
    expect(state).toEqual({
      closeRequestedAt: 0,
      deposit: 0n,
      settled: 0n,
    })
    const payerBalanceAfter = await actions.token.getBalance(payerClient, {
      account: payer.address,
      token,
    })
    expect(payerBalanceAfter.amount).toBe(
      payerBalance.amount + parseUnits('60', 6),
    )

    const payeeBalanceAfter = await actions.token.getBalance(payerClient, {
      account: payee.address,
      token,
    })
    expect(payeeBalanceAfter.amount).toBe(
      payeeBalance.amount + parseUnits('40', 6),
    )
  })

  test('requestClose and withdraw', async (ctx) => {
    if (!channelReserveSupported) ctx.skip()

    const { channelId, channel } = await setupChannel()

    const { receipt, ...closeRequested } =
      await actions.channel.requestCloseSync(payerClient, {
        channel,
      })

    expect(receipt.status).toBe('success')
    expect(closeRequested).toMatchObject({
      channelId,
      payee: payee.address,
      payer: payer.address,
    })
    expect(closeRequested.closeGraceEnd).toBeGreaterThan(0n)

    const state = await actions.channel.getStates(payerClient, {
      channel: channelId,
    })
    expect(state.closeRequestedAt).toBeGreaterThan(0)

    await expect(
      actions.channel.withdrawSync(payerClient, {
        channel,
      }),
    ).rejects.toMatchObject({
      name: 'ChannelCloseNotReadyError',
      errorName: 'CloseNotReady',
      readyAt: closeRequested.closeGraceEnd,
    })

    const { blocks } = await actions.simulate.simulateBlocks(payerClient, {
      blocks: [
        {
          blockOverrides: {
            time: closeRequested.closeGraceEnd,
          },
          calls: [actions.channel.withdraw.call({ channel })],
        },
      ],
    })

    const call = blocks[0].calls[0]
    expect(call).toMatchObject({
      result: null,
      status: 'success',
    })
    expect(call.logs).toBeDefined()

    const { args } = actions.channel.withdraw.extractEvent(call.logs!)
    expect(args).toMatchObject({
      channelId,
      payee: payee.address,
      payer: payer.address,
      refundedToPayer: parseUnits('100', 6),
      settledToPayee: 0n,
    })
  })
})

describe('open.call', () => {
  test('behavior: makes no request and keeps a random default salt', () => {
    const args = {
      deposit: parseUnits('1', 6),
      payee: payee.address,
      token: '0x20c0000000000000000000000000000000000001',
    } as const

    const [, , , , salt] = actions.channel.open.call(args).args
    const [, , , , explicit] = actions.channel.open.call({
      ...args,
      salt: zeroHash,
    }).args

    expect(salt).toMatch(/^0x[0-9a-f]{64}$/)
    expect(explicit).toBe(zeroHash)
  })
})

describe('verifyVoucher.call', () => {
  test('behavior: encodes the channel descriptor', () => {
    const channel = Channel.from({
      expiringNonceHash: zeroHash,
      payee: payee.address,
      payer: payer.address,
      salt: zeroHash,
      token: '0x20C0000000000000000000000000000000000001',
    })
    const signature = `0x${'ab'.repeat(65)}` as const

    const call = actions.channel.verifyVoucher.call({
      channel,
      cumulativeAmount: parseUnits('40', 6),
      signature,
    })

    const { abi: _, ...rest } = call
    expect(rest).toMatchInlineSnapshot(`
      {
        "address": "0x4d50500000000000000000000000000000000000",
        "args": [
          {
            "authorizedSigner": "0x0000000000000000000000000000000000000000",
            "expiringNonceHash": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "operator": "0x0000000000000000000000000000000000000000",
            "payee": "0x8C8d35429F74ec245F8Ef2f4Fd1e551cFF97d650",
            "payer": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
            "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "token": "0x20C0000000000000000000000000000000000001",
          },
          40000000n,
          "0xababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababab",
        ],
        "data": "0xcabd6d5a000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb922660000000000000000000000008c8d35429f74ec245f8ef2f4fd1e551cff97d650000000000000000000000000000000000000000000000000000000000000000000000000000000000000000020c00000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000002625a0000000000000000000000000000000000000000000000000000000000000001200000000000000000000000000000000000000000000000000000000000000041ababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababababab00000000000000000000000000000000000000000000000000000000000000",
        "functionName": "verifyVoucher",
        "to": "0x4d50500000000000000000000000000000000000",
      }
    `)
  })
})

async function setupChannel() {
  tokenId += 1
  const { token } = await setupToken(payerClient, {
    name: `Channel Test ${tokenId}`,
    symbol: `CHT${tokenId}`,
  })
  const deposit = parseUnits('100', 6)
  const { receipt, ...opened } = await actions.channel.openSync(payerClient, {
    deposit,
    operator: operator.address,
    payee: payee.address,
    token,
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

  return {
    ...opened,
    channel,
    receipt,
    token,
  }
}

/** Whether a `T<minimum>` or later hardfork is active on the test chain. */
async function supportsFork(minimum: number) {
  const schedule = (await payerClient.request({
    method: 'tempo_forkSchedule',
  } as never)) as {
    schedule: readonly { active: boolean; name: string }[]
  }
  return schedule.schedule.some((fork) => {
    if (!fork.active) return false
    const match = fork.name.match(/^T(\d+)$/)
    return match ? Number(match[1]) >= minimum : false
  })
}

async function signVoucher(parameters: {
  channel: Hex.Hex
  cumulativeAmount: bigint
}) {
  const { channel, cumulativeAmount } = parameters
  return payer.signVoucher({
    chainId: chain.id,
    channel,
    cumulativeAmount,
  })
}

describe.runIf(nodeEnv === 'localnet')('configurable signer', () => {
  beforeAll(async () => {
    ;({ token } = await setupToken(payerClient, {
      name: 'Channel Signer Test',
      symbol: 'CST',
    }))
  })

  describe('getOpenSalt', () => {
    test('behavior: configurable signer without a commitment', async () => {
      const signer = await setupSigner({ commit: false })

      const [salt_1, salt_2] = await Promise.all([
        actions.channel.getOpenSalt(payerClient, { signer }),
        actions.channel.getOpenSalt(payerClient, { signer: signer.address }),
      ])

      expect(salt_1).toMatch(/^0x[0-9a-f]{64}$/)
      expect(salt_1).not.toBe(zeroHash)
      expect(salt_2).not.toBe(salt_1)
    })

    test('behavior: configurable signer with a commitment', async () => {
      const signer = await setupSigner()

      const [byAccount, byAddress] = await Promise.all([
        actions.channel.getOpenSalt(payerClient, { signer }),
        actions.channel.getOpenSalt(payerClient, { signer: signer.address }),
      ])

      expect(byAccount).toBe(AccountConfig.getCommitment(signer.config))
      expect(byAddress).toBe(byAccount)
    })

    test('behavior: root account', async () => {
      const salt = await actions.channel.getOpenSalt(payerClient, {
        signer: payer,
      })

      expect(salt).toMatch(/^0x[0-9a-f]{64}$/)
      expect(salt).not.toBe(zeroHash)
    })
  })

  describe('open', () => {
    test.runIf(openingCommitments)(
      'behavior: authorized signer defaults salt to its commitment',
      async () => {
        const signer = await setupSigner()
        const commitment = AccountConfig.getCommitment(signer.config)

        const { receipt, ...opened } = await actions.channel.openSync(
          payerClient,
          {
            authorizedSigner: signer,
            deposit: parseUnits('1', 6),
            payee: payee.address,
            token,
          },
        )

        expect(receipt.status).toBe('success')
        expect(opened.authorizedSigner).toBe(signer.address)
        expect(opened.salt).toBe(commitment)
        expect(opened.channelId).toBe(
          Channel.computeId(toChannel(opened), { chainId: chain.id }),
        )
        if (openingCommitments)
          expect(
            parseEventLogs({
              abi: Abis.tip20ChannelReserve,
              eventName: 'OpeningCommitmentRecorded',
              logs: receipt.logs,
            }).map((log) => log.args),
          ).toEqual([
            { channelId: opened.channelId, commitment, signer: signer.address },
          ])
      },
    )

    test.runIf(openingCommitments)(
      'behavior: account defaults salt to its commitment',
      async () => {
        const signer = await setupSigner()
        await actions.token.transferSync(payerClient, {
          amount: parseUnits('10', 6),
          to: signer.address,
          token,
        })

        const { receipt, ...opened } = await actions.channel.openSync(
          getClient({ account: signer, chain: chain.extend({ feeToken }) }),
          {
            deposit: parseUnits('1', 6),
            payee: payee.address,
            token,
          },
        )

        expect(receipt.status).toBe('success')
        expect(opened.payer).toBe(signer.address)
        expect(opened.salt).toBe(AccountConfig.getCommitment(signer.config))
      },
    )

    test.runIf(openingCommitments)(
      "behavior: access key defaults salt to its parent's commitment",
      async () => {
        const signer = await setupSigner()
        const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
          access: signer,
        })
        await actions.accessKey.authorizeSync(getClient(), {
          account: signer,
          accessKey,
        })
        await actions.token.transferSync(payerClient, {
          amount: parseUnits('10', 6),
          to: signer.address,
          token,
        })

        const { receipt, ...opened } = await actions.channel.openSync(
          getClient({ account: accessKey, chain: chain.extend({ feeToken }) }),
          {
            deposit: parseUnits('1', 6),
            payee: payee.address,
            token,
          },
        )

        expect(receipt.status).toBe('success')
        expect(opened.payer).toBe(signer.address)
        expect(opened.salt).toBe(AccountConfig.getCommitment(signer.config))
      },
    )

    test.runIf(openingCommitments)(
      'behavior: unregistered account defaults salt to its initial commitment',
      async () => {
        const signer = await setupSigner({ commit: false })
        await actions.token.transferSync(payerClient, {
          amount: parseUnits('10', 6),
          to: signer.address,
          token,
        })
        const commitment = AccountConfig.getCommitment(signer.config)
        expect(
          await actions.accounts.getConfigCommitment(payerClient, {
            account: signer.address,
          }),
        ).toBe(zeroHash)

        // The open registers the account (TIP-1107) before the channel reserve runs.
        const { receipt, ...opened } = await actions.channel.openSync(
          getClient({ account: signer, chain: chain.extend({ feeToken }) }),
          {
            deposit: parseUnits('1', 6),
            payee: payee.address,
            token,
          },
        )

        expect(receipt.status).toBe('success')
        expect(opened.payer).toBe(signer.address)
        expect(opened.salt).toBe(commitment)
        expect(
          await actions.accounts.getConfigCommitment(payerClient, {
            account: signer.address,
          }),
        ).toBe(commitment)
      },
    )

    test('behavior: configurable signer without a commitment', async () => {
      const signer = await setupSigner({ commit: false })

      const { receipt, ...opened } = await actions.channel.openSync(
        payerClient,
        {
          authorizedSigner: signer,
          deposit: parseUnits('1', 6),
          payee: payee.address,
          token,
        },
      )

      expect(receipt.status).toBe('success')
      expect(opened.authorizedSigner).toBe(signer.address)
      expect(opened.salt).toMatch(/^0x[0-9a-f]{64}$/)
      expect(opened.salt).not.toBe(zeroHash)
    })

    test('behavior: explicit salt wins', async () => {
      const signer = await setupSigner({ commit: false })
      const salt = toHex(0x1166, { size: 32 })

      const { receipt, ...opened } = await actions.channel.openSync(
        payerClient,
        {
          authorizedSigner: signer,
          deposit: parseUnits('1', 6),
          payee: payee.address,
          salt,
          token,
        },
      )

      expect(receipt.status).toBe('success')
      expect(opened.salt).toBe(salt)
    })

    test.runIf(openingCommitments)(
      'error: salt not signer commitment',
      async () => {
        const signer = await setupSigner()

        const error = await actions.channel
          .openSync(payerClient, {
            authorizedSigner: signer.address,
            deposit: parseUnits('1', 6),
            payee: payee.address,
            salt: zeroHash,
            token,
          })
          .catch((error) => error)

        expect(error).toBeInstanceOf(
          actions.channel.ChannelSaltNotSignerCommitmentError,
        )
        expect({
          commitment: error.commitment,
          signer: error.signer,
        }).toEqual({
          commitment: AccountConfig.getCommitment(signer.config),
          signer: signer.address,
        })
      },
    )
  })

  describe('topUp', () => {
    test.runIf(openingCommitments)('error: signer config changed', async () => {
      const signer = await setupSigner()
      const { receipt: _, ...opened } = await actions.channel.openSync(
        payerClient,
        {
          authorizedSigner: signer,
          deposit: parseUnits('1', 6),
          payee: payee.address,
          token,
        },
      )
      await actions.accounts.updateConfigSync(getClient(), {
        account: signer,
        currentConfig: signer.config,
        nextConfig: { owners: signer.config.owners, threshold: 1 },
      })

      const error = await actions.channel
        .topUpSync(payerClient, {
          additionalDeposit: parseUnits('1', 6),
          channel: toChannel(opened),
        })
        .catch((error) => error)

      expect(error).toBeInstanceOf(
        actions.channel.ChannelSignerConfigChangedError,
      )
      expect(error.signer).toBe(signer.address)
    })
  })
})

/**
 * Funds a new configurable account and, by default, commits its first config.
 * A committed signer is returned as an account of its committed config.
 */
async function setupSigner(parameters: { commit?: boolean } = {}) {
  const { commit = true } = parameters
  signerId += 1
  const owners = [accounts[17], accounts[18]]
  const salt = toHex(0x116600 + signerId, { size: 32 })
  const signer = Account.fromConfig({
    address: 'infer',
    owners,
    salt,
    threshold: 2,
  })
  await actions.token.transferSync(payerClient, {
    amount: { formatted: '100' },
    to: signer.address,
    token: feeToken,
  })
  if (!commit) return signer
  const { config } = await actions.accounts.updateConfigSync(getClient(), {
    account: signer,
    currentConfig: signer.config,
    nextConfig: {
      owners: signer.config.owners,
      threshold: signer.config.threshold,
    },
  })
  return Account.fromConfig({
    address: signer.address,
    owners,
    salt,
    threshold: 2,
    version: config.version,
  })
}

function toChannel(opened: Channel.from.Value & Record<string, unknown>) {
  return Channel.from({
    authorizedSigner: opened.authorizedSigner,
    expiringNonceHash: opened.expiringNonceHash,
    operator: opened.operator,
    payee: opened.payee,
    payer: opened.payer,
    salt: opened.salt,
    token: opened.token,
  })
}

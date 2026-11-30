import { Channel } from 'ox/tempo'
import { expectTypeOf, test } from 'vitest'

import { Actions as CoreActions } from 'viem'
import { tempoLocalnet } from 'viem/chains'
import { Account, Client, http } from 'viem/tempo'

import { verifyVoucher } from './verifyVoucher.js'

const account = Account.fromSecp256k1(
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
)
const client = Client.create({
  account,
  chain: tempoLocalnet,
  transport: http(),
})

const channel = Channel.from({
  expiringNonceHash: `0x${'00'.repeat(32)}`,
  payee: '0x0000000000000000000000000000000000000002',
  payer: account.address,
  salt: `0x${'00'.repeat(32)}`,
  token: '0x20c0000000000000000000000000000000000001',
})

const args = {
  channel,
  cumulativeAmount: 1n,
  signature: '0x01',
} as const

test('returns a boolean', () => {
  expectTypeOf(verifyVoucher(client, args)).resolves.toEqualTypeOf<boolean>()
  expectTypeOf(
    client.channel.verifyVoucher({ ...args, blockTag: 'latest' }),
  ).resolves.toEqualTypeOf<boolean>()
})

test('call works with contract.read', () => {
  const call = verifyVoucher.call(args)
  expectTypeOf(call.functionName).toEqualTypeOf<'verifyVoucher'>()
  expectTypeOf(
    CoreActions.contract.read(client, call),
  ).resolves.toEqualTypeOf<boolean>()
})

test('requires a channel descriptor and signature', () => {
  // @ts-expect-error missing signature
  verifyVoucher(client, { channel, cumulativeAmount: 1n })
  verifyVoucher.call({
    ...args,
    // @ts-expect-error a channel ID is not a channel descriptor
    channel: `0x${'00'.repeat(32)}`,
  })
})

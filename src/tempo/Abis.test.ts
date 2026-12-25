import { expect, test } from 'vitest'
import { zeroAddress } from '../constants/address.js'
import { zeroHash } from '../constants/bytes.js'
import { decodeFunctionData } from '../utils/abi/decodeFunctionData.js'
import { encodeAbiParameters } from '../utils/abi/encodeAbiParameters.js'
import { encodeEventTopics } from '../utils/abi/encodeEventTopics.js'
import { encodeFunctionData } from '../utils/abi/encodeFunctionData.js'
import { parseEventLogs } from '../utils/abi/parseEventLogs.js'
import * as Abis from './Abis.js'

test('groups Tempo, Earn, Zone, and PropAMM ABIs', () => {
  expect(Abis.core).toContain(Abis.accountKeychain[0])
  expect(Abis.core).toContain(Abis.zonePortal[0])
  expect(Abis.earn).toContain(Abis.earnContributionController[0])
  expect(Abis.earn).toContain(Abis.vedaEngine[0])
  expect(Abis.earn).not.toContain(Abis.earnRouterCallbackData[0])
  expect(Abis.zone).toContain(Abis.zoneOutbox[0])
  expect(Abis.zone).toContain(Abis.zoneInbox[0])
  expect(Abis.propAmm).toEqual(Abis.directPropAmm)
  expect(Abis.all as readonly unknown[]).toEqual([
    ...(Abis.core as readonly unknown[]),
    ...(Abis.earn as readonly unknown[]),
    ...(Abis.zone as readonly unknown[]),
    ...(Abis.propAmm as readonly unknown[]),
  ])
})

test('exposes current ZoneInbox deposit outcomes', () => {
  expect(
    Abis.zoneInbox
      .filter((item) => item.type === 'event')
      .map((item) => item.name),
  ).toEqual([
    'TempoAdvanced',
    'TempoAdvanced',
    'DepositProcessed',
    'DepositFailed',
    'DepositRejected',
    'WithdrawalBounceBackProcessed',
    'WithdrawalBounceBackPending',
    'RefundClaimed',
    'TokenEnabled',
    'VirtualDepositProcessed',
    'VirtualDepositFailed',
    'VirtualAddressKeyInitialized',
    'WithdrawalBounceBackProcessed',
  ])
  expect(Abis.zoneInbox).toContainEqual({
    name: 'DepositFailed',
    type: 'event',
    inputs: [
      { type: 'bytes32', name: 'depositHash', indexed: true },
      { type: 'address', name: 'sender', indexed: true },
      { type: 'address', name: 'token' },
      { type: 'uint128', name: 'amount' },
    ],
  })
  expect(Abis.zoneInbox).toContainEqual({
    name: 'DepositRejected',
    type: 'event',
    inputs: [
      { type: 'bytes32', name: 'depositHash', indexed: true },
      { type: 'address', name: 'sender', indexed: true },
      { type: 'uint8', name: 'depositType' },
      { type: 'address', name: 'token' },
      { type: 'uint128', name: 'amount' },
      { type: 'address', name: 'tempoRefundRecipient' },
    ],
  })
})

test('preserves Tempo ABI items when merging Zone ABIs', () => {
  expect(Abis.zoneFactory).toContainEqual({
    name: 'zones',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ type: 'uint32', name: 'id' }],
    outputs: [
      expect.objectContaining({
        type: 'tuple',
        name: 'info',
      }),
    ],
  })
  expect(Abis.zonePortal).toContainEqual({
    name: 'LeaderUpdated',
    type: 'event',
    inputs: [
      { type: 'address', name: 'previousLeader', indexed: true },
      { type: 'address', name: 'newLeader', indexed: true },
      { type: 'uint64', name: 'leaderEpoch', indexed: true },
      { type: 'uint64', name: 'leaderActivationTempoBlock' },
    ],
  })
})

test('includes the sequencer encryption key address', () => {
  expect(Abis.zonePortal).toContainEqual({
    name: 'sequencerEncryptionKey',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      { type: 'bytes32', name: 'x' },
      { type: 'uint8', name: 'yParity' },
      { type: 'address', name: 'pubkey' },
    ],
  })
})

test('encodes and decodes withdrawals with and without `senderOrg`', () => {
  const withdrawal = {
    token: zeroAddress,
    senderTag: zeroHash,
    to: zeroAddress,
    amount: 1n,
    memo: zeroHash,
    gasLimit: 0n,
    fallbackNonce: 1n,
    callbackData: '0x',
    encryptedSender: '0x',
  } as const

  for (const [args, selector] of [
    [[[withdrawal], zeroHash], '0x91aa3f04'],
    [[[{ ...withdrawal, senderOrg: 7n }], zeroHash], '0xaf3e2f45'],
  ] as const) {
    const data = encodeFunctionData({
      abi: Abis.zonePortal,
      functionName: 'processWithdrawals',
      args,
    })
    expect(data.slice(0, 10)).toBe(selector)
    expect(decodeFunctionData({ abi: Abis.zonePortal, data })).toEqual({
      functionName: 'processWithdrawals',
      args,
    })
  }
})

test('parses processed bounce-backs with and without `fallbackNonce`', () => {
  const events = Abis.zoneInbox.filter(
    (item) =>
      item.type === 'event' && item.name === 'WithdrawalBounceBackProcessed',
  )
  const logs = events.map((event) => ({
    address: zeroAddress,
    blockHash: zeroHash,
    blockNumber: 1n,
    data: encodeAbiParameters(
      [{ type: 'address' }, { type: 'uint128' }],
      [zeroAddress, 5n],
    ),
    logIndex: 0,
    removed: false,
    topics: encodeEventTopics({
      abi: [event],
      args: { fallbackNonce: 9n, zoneFallbackRecipient: zeroAddress },
    } as never) as never,
    transactionHash: zeroHash,
    transactionIndex: 0,
  }))
  const args = {
    amount: 5n,
    token: zeroAddress,
    zoneFallbackRecipient: zeroAddress,
  }
  expect(
    parseEventLogs({
      abi: Abis.zoneInbox,
      eventName: 'WithdrawalBounceBackProcessed',
      logs,
    }).map((log) => log.args),
  ).toEqual([args, { ...args, fallbackNonce: 9n }])
})

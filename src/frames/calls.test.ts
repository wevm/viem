import * as Frame_ox from 'ox/Frame'
import { erc20Abi, parseTransaction } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { Frame } from 'viem/frames'
import { expect, test } from 'vitest'
import { accounts } from '~test/constants.js'
import * as FrameTransaction from './internal/transaction.js'

const account = privateKeyToAccount(accounts[0].privateKey)

test('preserves group boundaries and call inputs', () => {
  const call = {
    to: account.address,
    value: 1n,
    executionGas: 50_000n,
    stateGas: 0n,
  } as const
  const groups = [[call, call], [call], [call, call, call]] as const
  const prepared = FrameTransaction.resolve({
    frames: groups.map((batch) => Frame.calls(batch)),
  })
  expect(
    prepared.frames.map((frame) => {
      const { flags } = frame
      return flags
    }),
  ).toEqual([
    'atomicBatch',
    undefined,
    undefined,
    'atomicBatch',
    'atomicBatch',
    undefined,
  ])
  expect(prepared.frames.every((frame) => frame.mode === 'sender')).toBe(true)
  expect(prepared.frames[0]).toMatchObject(call)
  expect(call).not.toHaveProperty('flags')
  expect(FrameTransaction.resolve(prepared).frames).toEqual(prepared.frames)
})

test.each([
  { batch: [] },
  { batch: null },
  { batch: [null] },
  { batch: [1] },
  { batch: [[{ to: account.address }]] },
  { batch: [{ mode: 'verify', to: account.address }] },
  { batch: [{ flags: 'approvePayment', to: account.address }] },
  { batch: [Frame.verify({ account })] },
  { batch: [Frame.calls([{ to: account.address }])] },
])('rejects invalid batch: $batch', (options) => {
  const { batch } = options

  expect(() =>
    FrameTransaction.resolve({ frames: [Frame.calls(batch as never)] }),
  ).toThrow()
})

test('expands calls before allocating following proofs', async () => {
  const prepared = FrameTransaction.resolve({
    chainId: 8141,
    maxFee: 20n,
    maxPriorityFeePerGas: 1n,
    nonce: 0,
    sender: account.address,
    frames: [
      Frame.verify({ account, executionGas: 50_000n, stateGas: 0n }),
      Frame.calls([
        { to: account.address, executionGas: 100n, stateGas: 0n },
        { to: account.address, executionGas: 100n, stateGas: 0n },
      ]),
      Frame.from(() => ({
        frame: { mode: 'default', executionGas: 100n, stateGas: 0n },
        proofs: [
          {
            executionGas: 10_000n,
            key: account.address,
            placeholder: '0x00',
            verifier: '0x00000000000000000000000000000000000000cc',
            sign: async () => '0x01',
          },
        ],
      })),
    ],
  })

  const serialized = await account.signTransaction(prepared)
  const { frames } = parseTransaction(serialized)

  expect(
    prepared.frames.map((frame) => {
      const { mode, to } = frame
      return { mode, to }
    }),
  ).toMatchInlineSnapshot(`
    [
      {
        "mode": 3,
        "to": "0x00000000000000000000000000000000000081a1",
      },
      {
        "mode": 3,
        "to": "0x00000000000000000000000000000000000000cc",
      },
      {
        "mode": "verify",
        "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      },
      {
        "mode": "sender",
        "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      },
      {
        "mode": "sender",
        "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      },
      {
        "mode": "default",
        "to": undefined,
      },
    ]
  `)
  expect(Frame_ox.toProof(frames![1]!).proof).toMatchInlineSnapshot(`"0x01"`)
})

test('encodes ABI calls alongside raw calldata without leaking ABI fields', () => {
  const recipient = '0x0000000000000000000000000000000000000002'
  const prepared = FrameTransaction.resolve({
    frames: [
      Frame.calls([
        {
          abi: erc20Abi,
          functionName: 'transfer',
          args: [recipient, 1n],
          to: account.address,
          executionGas: 50_000n,
          stateGas: 10_000n,
        },
        { to: recipient, data: '0x1234', value: 2n },
      ]),
    ],
  })

  expect(prepared.frames).toEqual([
    {
      to: account.address,
      data: '0xa9059cbb00000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000001',
      executionGas: 50_000n,
      stateGas: 10_000n,
      flags: 'atomicBatch',
      mode: 'sender',
    },
    { to: recipient, data: '0x1234', value: 2n, mode: 'sender' },
  ])
})

test('uses ABI calldata and appends a data suffix', () => {
  const prepared = FrameTransaction.resolve({
    frames: [
      Frame.calls([
        {
          abi: erc20Abi,
          functionName: 'totalSupply',
          to: account.address,
          data: '0xdead',
          dataSuffix: '0xbeef',
        },
        { to: account.address, data: '0x1234', dataSuffix: '0xabcd' },
      ]),
    ],
  })

  expect(
    prepared.frames.map((frame) => {
      const { data } = frame
      return data
    }),
  ).toEqual(['0x18160dddbeef', '0x1234abcd'])
})

test('rejects ABI arguments that cannot be encoded', () => {
  const batch = [
    { abi: erc20Abi, functionName: 'transfer', args: [account.address] },
  ]

  expect(() =>
    FrameTransaction.resolve({ frames: [Frame.calls(batch as never)] }),
  ).toThrow()
})

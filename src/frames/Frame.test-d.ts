import type { Address } from 'abitype'
import type * as FrameProof_ox from 'ox/FrameProof'
import { createWalletClient, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { mainnet } from 'viem/chains'
import { Frame } from 'viem/frames'
import { expectTypeOf, test } from 'vitest'
import { accounts } from '~test/constants.js'
import type { Account } from '../accounts/types.js'
import type { Frame as FrameType } from '../types/frame.js'
import type { Hex } from '../types/misc.js'
import type {
  TransactionRequest,
  TransactionRequestEIP8141,
  TransactionSerializable,
  TransactionSerializableGeneric,
} from '../types/transaction.js'
import * as FrameTransaction from './internal/transaction.js'

test('accounts belong to frame helpers', () => {
  const account = privateKeyToAccount(accounts[0].privateKey)
  const request = {
    frames: [Frame.verify({ account })],
  } satisfies TransactionRequestEIP8141

  expectTypeOf<TransactionRequestEIP8141>().not.toHaveProperty('signatures')
  account.signTransaction({ ...request, chainId: 1, sender: account.address })
})

test('preparation receives the account and peer entries without a signature index', () => {
  type Parameters_ = Parameters<Frame.Frame>[0]

  expectTypeOf<Parameters_>().toEqualTypeOf<{
    account?: Account | Address | null | undefined
    entries: readonly Frame.Entry[]
  }>()
  expectTypeOf<Parameters_>().not.toHaveProperty('signatureIndex')
  Frame.from((options) => {
    // @ts-expect-error Proofs are allocated by declaration, not by signature index.
    options.signatureIndex
    return { frame: { mode: 'sender' } }
  })
})

test('from returns frames with their proofs', () => {
  type Result = ReturnType<Frame.Frame>

  expectTypeOf<Result['proofs']>().toEqualTypeOf<
    readonly Frame.Proof[] | undefined
  >()
  expectTypeOf<Result>().not.toHaveProperty('signatures')
  expectTypeOf(
    Frame.from(() => ({ frame: { mode: 'sender' } })),
  ).toEqualTypeOf<Frame.Frame>()
})

test('proofs prove claims and sign the claimed hash', () => {
  Frame.from(() => ({
    frame: { mode: 'verify', flags: 'approveExecution' },
    proofs: [
      {
        commit: true,
        key: `0x${'aa'.repeat(32)}`,
        message: `0x${'11'.repeat(32)}`,
        verifier: 'leanSphincs',
        async sign(options) {
          const { hash, transaction } = options

          expectTypeOf(hash).toEqualTypeOf<Hex>()
          expectTypeOf(transaction.frames).toEqualTypeOf<readonly FrameType[]>()
          return '0xaa'
        },
      },
      {
        executionGas: 10_000n,
        key: '0x0000000000000000000000000000000000000001',
        placeholder: '0x0000',
        verifier: '0x00000000000000000000000000000000000000cc',
        sign: async () => '0xaabb',
      },
    ],
  }))

  expectTypeOf<Frame.Proof['verifier']>().toEqualTypeOf<
    FrameProof_ox.Verifier | Address
  >()
  expectTypeOf<Frame.Proof>().not.toHaveProperty('scheme')
  Frame.from(() => ({
    frame: { mode: 'default' },
    proofs: [
      {
        key: '0x01',
        // @ts-expect-error Unknown protocol verifier names are rejected.
        verifier: 'ed25519',
        sign: async () => '0x',
      },
    ],
  }))
})

test('from accepts multiple readonly frames', () => {
  Frame.from(() => ({ frames: [{ mode: 'sender' }] as const }))
  // @ts-expect-error A definition returns either one frame or multiple frames.
  Frame.from(() => ({ frame: { mode: 'sender' }, frames: [] }))
})

test('names and post-fill hooks are returned with frame definitions', () => {
  Frame.from((options) => {
    const { entries } = options

    expectTypeOf(entries).toEqualTypeOf<readonly Frame.Entry[]>()
    expectTypeOf(entries[0]!.proofs).toEqualTypeOf<readonly Frame.Proof[]>()
    expectTypeOf(entries[0]!.proofIndex).toEqualTypeOf<number>()
    return {
      name: 'custom',
      frame: { mode: 'sender' },
      async afterFill(options) {
        const { entries, frameIndex, transaction } = options

        expectTypeOf(entries).toEqualTypeOf<readonly Frame.Entry[]>()
        expectTypeOf(frameIndex).toEqualTypeOf<number>()
        expectTypeOf(transaction.frameContext).toEqualTypeOf<
          Frame.Context | undefined
        >()
        return { frames: [{ index: frameIndex, data: '0x12' }] }
      },
    }
  })
})

test('sign returns a signed frame accepted in transaction frames', async () => {
  const account = privateKeyToAccount(accounts[0].privateKey)
  const request = FrameTransaction.resolve({
    account,
    chainId: 8141,
    sender: account.address,
    frames: [Frame.verify({ account })],
    label: 'payment' as const,
  })

  const result = await Frame.sign(request.frames[1]!, { transaction: request })

  expectTypeOf(result).toEqualTypeOf<Frame.Signed>()
  expectTypeOf(result.proofs).toEqualTypeOf<readonly Hex[]>()
  expectTypeOf<Frame.Signed>().not.toHaveProperty('signatures')
  account.signTransaction({
    ...request,
    frames: [request.frames[0]!, result],
  })
})

test('definition functions are accepted as inputs and preparation returns protocol frames', async () => {
  const account = privateKeyToAccount(accounts[0].privateKey)
  const client = createWalletClient({
    account,
    chain: mainnet,
    transport: http(),
  })
  const definition: Frame.Frame = () => ({
    frame: { mode: 'sender', value: 1n },
  })

  const request = await client.prepareTransactionRequest({
    frames: [definition],
  })

  expectTypeOf(request.frames).toEqualTypeOf<readonly FrameType[]>()
  const { gas: _, ...transaction } = request
  account.signTransaction({ ...transaction, chainId: 8141 })
})

test('frame context is excluded from public transaction types', () => {
  expectTypeOf<
    'frameContext' extends keyof TransactionRequest ? true : false
  >().toEqualTypeOf<false>()
  expectTypeOf<
    'frameContext' extends keyof TransactionSerializable ? true : false
  >().toEqualTypeOf<false>()
  expectTypeOf<
    'frameContext' extends keyof TransactionSerializableGeneric ? true : false
  >().toEqualTypeOf<false>()
})

test('data suffix hook receives protocol frames and returns a suffix', () => {
  Frame.from(() => ({
    frame: { mode: 'sender' },
    dataSuffix(context) {
      expectTypeOf(context.frame).toEqualTypeOf<FrameType>()
      expectTypeOf(context.index).toEqualTypeOf<number>()
      expectTypeOf(context.suffix).toEqualTypeOf<Hex>()
      return context.suffix
    },
  }))
})

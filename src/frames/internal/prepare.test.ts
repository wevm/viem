import * as FrameProof_ox from 'ox/FrameProof'
import * as Hash_ox from 'ox/Hash'
import * as Hex_ox from 'ox/Hex'
import { privateKeyToAccount } from 'viem/accounts'
import { Account, Frame } from 'viem/frames'
import { expect, test } from 'vitest'
import { accounts } from '~test/constants.js'
import type {
  FrameProof as FrameProofType,
  Frame as FrameType,
} from '../../types/frame.js'
import * as FramePrepare from './prepare.js'

const account = privateKeyToAccount(accounts[0].privateKey)
const sponsor = privateKeyToAccount(accounts[1].privateKey)

const sponsorFrame = Frame.from(() => ({
  frame: { flags: 'approvePayment', mode: 'verify', to: sponsor.address },
  proofs: [
    {
      key: sponsor.address,
      verifier: 'secp256k1',
      async sign() {
        return `0x${'ab'.repeat(65)}`
      },
    },
  ],
}))

function summarize(transaction: {
  frames: readonly FrameType[]
  proofs?: readonly FrameProofType[] | undefined
}) {
  const { frames, proofs } = transaction
  return {
    frames: frames.map((frame) => {
      const { data, flags, mode, to } = frame
      return { mode, flags, to, ...(data ? { size: Hex_ox.size(data) } : {}) }
    }),
    proofs: proofs?.map((proof) => {
      const { key, verifier } = proof
      return { key, verifier, size: Hex_ox.size(proof.proof) }
    }),
  }
}

test('prepends execution and payment approval with its proof', () => {
  const transaction = {
    frames: [Frame.calls([{ to: sponsor.address, value: 1n }])],
  }

  const result = FramePrepare.prepare(transaction, account)

  expect(summarize(result)).toMatchInlineSnapshot(`
    {
      "frames": [
        {
          "flags": "approveExecutionAndPayment",
          "mode": "verify",
          "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        },
        {
          "flags": undefined,
          "mode": "sender",
          "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
        },
      ],
      "proofs": [
        {
          "key": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "size": 65,
          "verifier": "0x00000000000000000000000000000000000081a1",
        },
      ],
    }
  `)
  expect(result.frameContext?.entries[0]?.proofIndex).toBe(0)
  expect(transaction.frames).toHaveLength(1)
  expect(summarize(FramePrepare.prepare(result, account))).toEqual(
    summarize(result),
  )
})

test('payment approval does not suppress execution approval', () => {
  const result = FramePrepare.prepare({ frames: [sponsorFrame] }, account)

  expect(summarize(result)).toMatchInlineSnapshot(`
    {
      "frames": [
        {
          "flags": "approveExecution",
          "mode": "verify",
          "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        },
        {
          "flags": "approvePayment",
          "mode": "verify",
          "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
        },
      ],
      "proofs": [
        {
          "key": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "size": 65,
          "verifier": "0x00000000000000000000000000000000000081a1",
        },
        {
          "key": "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
          "size": 65,
          "verifier": "0x00000000000000000000000000000000000081a1",
        },
      ],
    }
  `)
  expect(
    result.frameContext?.entries.map((entry) => entry.proofIndex),
  ).toMatchInlineSnapshot(`
    [
      0,
      1,
    ]
  `)
})

test.each(['approveExecution', 'approveExecutionAndPayment', 2, 3] as const)(
  'preserves explicit execution approval: %s',
  (flags) => {
    const transaction = { frames: [{ flags, mode: 'verify' as const }] }

    expect(FramePrepare.prepare(transaction, account)).toEqual({
      ...transaction,
      nonceKeys: [],
    })
  },
)

test('a verify frame without execution approval does not suppress it', () => {
  const transaction = { frames: [{ mode: 'verify' as const }] }

  expect(
    summarize(FramePrepare.prepare(transaction, account)),
  ).toMatchInlineSnapshot(`
    {
      "frames": [
        {
          "flags": "approveExecutionAndPayment",
          "mode": "verify",
          "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        },
        {
          "flags": undefined,
          "mode": "verify",
          "to": undefined,
        },
      ],
      "proofs": [
        {
          "key": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "size": 65,
          "verifier": "0x00000000000000000000000000000000000081a1",
        },
      ],
    }
  `)
})

test('does not alter ordinary transactions', () => {
  const transaction = { frames: undefined }

  expect(FramePrepare.prepare(transaction, undefined)).toBe(transaction)
})

test('requires explicit verification for an account address', () => {
  expect(() =>
    FramePrepare.prepare(
      { frames: [Frame.calls([{ to: sponsor.address }])] },
      account.address,
    ),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Frame.verify: automatic execution approval requires a local private-key or leanSPHINCS account.

    Pass an account created with \`privateKeyToAccount\` or \`Account.fromLeanSphincs\` as the transaction account, or add a verification frame with \`mode: 'verify'\` and \`flags: 'approveExecution'\` or \`'approveExecutionAndPayment'\`.

    Version: viem@x.y.z]
  `)
})

test('preserves raw frames with supplied proofs and explicit approval', () => {
  const transaction = {
    proofs: [
      FrameProof_ox.from({ key: account.address, verifier: 'secp256k1' }),
    ],
    frames: [
      { flags: 'approveExecutionAndPayment' as const, mode: 'verify' as const },
      { mode: 'sender' as const, to: sponsor.address },
    ],
  }

  expect(FramePrepare.prepare(transaction, account.address)).toEqual({
    ...transaction,
    nonceKeys: [],
  })
  expect(FramePrepare.prepare(transaction, account)).toEqual({
    ...transaction,
    nonceKeys: [],
  })
})

test('recognizes custom verification before inserting default verification', () => {
  const frame = Frame.from((options) => {
    const { entries } = options

    return {
      frame: {
        mode: 'verify',
        flags: 'approveExecutionAndPayment',
        data: entries.some((entry) => entry.proofs.length) ? '0x01' : '0x00',
      },
      proofs: [
        {
          key: account.address,
          verifier: 'secp256k1',
          async sign() {
            return `0x${'ab'.repeat(65)}`
          },
        },
      ],
    }
  })

  const prepared = FramePrepare.prepare({ frames: [frame] }, account.address)

  expect(summarize(prepared)).toMatchInlineSnapshot(`
    {
      "frames": [
        {
          "flags": "approveExecutionAndPayment",
          "mode": "verify",
          "size": 1,
          "to": undefined,
        },
      ],
      "proofs": [
        {
          "key": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "size": 65,
          "verifier": "0x00000000000000000000000000000000000081a1",
        },
      ],
    }
  `)
})

test('reallocates custom proofs after automatic verification is inserted', () => {
  const frame = Frame.from((options) => {
    const { entries } = options

    const proofs = entries.reduce(
      (count, entry) => count + entry.proofs.length,
      0,
    )
    return {
      frame: { mode: 'sender', data: Hex_ox.fromNumber(proofs, { size: 1 }) },
      proofs: [
        {
          executionGas: 1_000n,
          key: sponsor.address,
          placeholder: '0x00',
          verifier: '0x00000000000000000000000000000000000000aa',
          async sign() {
            return '0xaa'
          },
        },
      ],
    }
  })

  const prepared = FramePrepare.prepare({ frames: [frame] }, account)

  expect(summarize(prepared)).toMatchInlineSnapshot(`
    {
      "frames": [
        {
          "flags": "approveExecutionAndPayment",
          "mode": "verify",
          "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        },
        {
          "flags": undefined,
          "mode": "sender",
          "size": 1,
          "to": undefined,
        },
      ],
      "proofs": [
        {
          "key": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "size": 65,
          "verifier": "0x00000000000000000000000000000000000081a1",
        },
        {
          "key": "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
          "size": 1,
          "verifier": "0x00000000000000000000000000000000000000aa",
        },
      ],
    }
  `)
  expect(
    prepared.frameContext?.entries.map((entry) => entry.proofIndex),
  ).toMatchInlineSnapshot(`
    [
      0,
      1,
    ]
  `)
})

test('detects payment approval declared only during custom preparation', () => {
  const payer = Frame.from(() => ({
    frame: { mode: 'verify', flags: 'approvePayment', to: sponsor.address },
  }))
  const verifier = Frame.verify({ account })

  const prepared = FramePrepare.prepare({ frames: [verifier, payer] }, account)
  const automatic = FramePrepare.prepare({ frames: [payer] }, account)

  expect(verifier).not.toHaveProperty('flags')
  expect(payer).not.toHaveProperty('flags')
  expect(prepared.frames.map((frame) => frame.flags)).toMatchInlineSnapshot(`
    [
      "approveExecution",
      "approvePayment",
    ]
  `)
  expect(automatic.frames).toEqual(prepared.frames)
})

test('inserts automatic verification after supplied proofs and expiry', () => {
  const transaction = {
    proofs: [FrameProof_ox.from({ key: sponsor.address, verifier: 'p256' })],
    frames: [
      Frame.expiry(1_800_000_000),
      sponsorFrame,
      Frame.calls([{ to: sponsor.address, value: 1n }]),
    ],
  }

  const prepared = FramePrepare.prepare(transaction, account)

  expect(summarize(prepared)).toMatchInlineSnapshot(`
    {
      "frames": [
        {
          "flags": "none",
          "mode": "verify",
          "size": 8,
          "to": "0x81413f0cf12e9b6a49b1d0439e081c577d57ffff",
        },
        {
          "flags": "approveExecution",
          "mode": "verify",
          "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        },
        {
          "flags": "approvePayment",
          "mode": "verify",
          "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
        },
        {
          "flags": undefined,
          "mode": "sender",
          "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
        },
      ],
      "proofs": [
        {
          "key": "0x00000000000000000000000070997970C51812dc3A010C7d01b50e0d17dc79C8",
          "size": 128,
          "verifier": "0x00000000000000000000000000000000000081a2",
        },
        {
          "key": "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "size": 65,
          "verifier": "0x00000000000000000000000000000000000081a1",
        },
        {
          "key": "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
          "size": 65,
          "verifier": "0x00000000000000000000000000000000000081a1",
        },
      ],
    }
  `)
  expect(summarize(FramePrepare.prepare(prepared, account))).toEqual(
    summarize(prepared),
  )
  expect(transaction.frames).toHaveLength(3)
  expect(transaction.proofs).toHaveLength(1)
})

test('inserts leanSPHINCS verification for a leanSPHINCS account', () => {
  const leanSphincs = Account.fromLeanSphincs(`0x${'11'.repeat(32)}`, {
    address: '0x00000000000000000000000000000000000000bb',
  })

  const prepared = FramePrepare.prepare(
    {
      frames: [
        Frame.expiry(1_800_000_000),
        Frame.calls([{ to: sponsor.address, value: 1n }]),
      ],
    },
    leanSphincs,
  )

  expect(summarize(prepared)).toMatchInlineSnapshot(`
    {
      "frames": [
        {
          "flags": "none",
          "mode": "verify",
          "size": 8,
          "to": "0x81413f0cf12e9b6a49b1d0439e081c577d57ffff",
        },
        {
          "flags": "approveExecutionAndPayment",
          "mode": "verify",
          "to": "0x00000000000000000000000000000000000000bb",
        },
        {
          "flags": undefined,
          "mode": "sender",
          "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
        },
      ],
      "proofs": [
        {
          "key": "0x283edc0164843d50af808ce7b308217b4c05d4a2525139beb6f67e2c19478479",
          "size": 5682,
          "verifier": "0x00000000000000000000000000000000000081a3",
        },
      ],
    }
  `)
  expect(prepared.proofs).toStrictEqual([
    {
      executionGas: FrameProof_ox.verifierGas.leanSphincs,
      key: Hash_ox.keccak256(leanSphincs.publicKey),
      proof: Hex_ox.fromBytes(
        new Uint8Array(FrameProof_ox.verifierProofSize.leanSphincs),
      ),
      verifier: FrameProof_ox.verifiers.leanSphincs,
    },
  ])
})

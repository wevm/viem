import type { Address } from 'abitype'
import { Frame, Secp256k1, Signature, TxEnvelopeEip8141 } from 'ox'
import {
  commitmentsToVersionedHashes,
  fromRlp,
  serializeTransaction,
  sliceHex,
} from 'viem'
import { Transaction as TempoTransaction } from 'viem/tempo'
import { assertType, describe, expect, test } from 'vitest'
import { wagmiContractConfig } from '~test/abis.js'
import { accounts } from '~test/constants.js'
import { blobData, kzg } from '~test/kzg.js'
import { sign } from '../../accounts/utils/sign.js'
import type {
  TransactionSerializableBase,
  TransactionSerializableEIP1559,
  TransactionSerializableEIP2930,
  TransactionSerializableEIP4844,
  TransactionSerializableEIP7702,
  TransactionSerializableEIP8141,
  TransactionSerializableLegacy,
  TransactionSerializedEIP1559,
  TransactionSerializedEIP2930,
  TransactionSerializedEIP4844,
  TransactionSerializedEIP7702,
  TransactionSerializedLegacy,
} from '../../types/transaction.js'
import { sidecarsToVersionedHashes } from '../blob/sidecarsToVersionedHashes.js'
import { toBlobSidecars } from '../blob/toBlobSidecars.js'
import { toBlobs } from '../blob/toBlobs.js'
import { keccak256 } from '../hash/keccak256.js'
import { stringToHex } from '../index.js'
import { parseEther } from '../unit/parseEther.js'
import { parseGwei } from '../unit/parseGwei.js'
import { parseTransaction } from './parseTransaction.js'

const base = {
  to: accounts[1].address,
  nonce: 785,
  value: parseEther('1'),
} satisfies TransactionSerializableBase

describe('eip8141', () => {
  const transaction = {
    chainId: 1,
    frames: [
      Frame.fromProof({ key: accounts[0].address, verifier: 'secp256k1' }),
      {
        flags: 'approveExecutionAndPayment',
        executionGas: 50_000n,
        mode: 'verify',
      },
      {
        executionGas: 50_000n,
        mode: 'sender',
        to: accounts[1].address,
        value: 1n,
      },
    ],
    maxFee: 20n,
    maxPriorityFeePerGas: 1n,
    nonce: 7,
    nonceKeys: [],
    sender: accounts[0].address,
  } satisfies TransactionSerializableEIP8141

  test.each(['eip8141', undefined] as const)(
    'Tempo serialization preserves proof frames: %s',
    async (type) => {
      const envelope = { ...transaction, type }
      expect(TempoTransaction.getType(envelope)).toBe('eip8141')
      expect(await TempoTransaction.serialize(envelope)).toBe(
        serializeTransaction(envelope),
      )
    },
  )

  test('keyed nonce envelope', () => {
    const serialized = serializeTransaction({
      ...transaction,
      nonceKeys: [123n, 456n],
    })
    const parsed = parseTransaction(serialized)
    expect(parsed.nonceKeys).toMatchInlineSnapshot(`
      [
        123n,
        456n,
      ]
    `)
    expect(parsed.nonce).toMatchInlineSnapshot(`7`)
    expect(serializeTransaction(parsed)).toEqual(serialized)
    expect(serialized).not.toEqual(serializeTransaction(transaction))
  })

  test.each([
    [1n, 1n],
    [2n, 1n],
    [-1n],
    [2n ** 256n],
    Array.from({ length: 17 }, (_, i) => BigInt(i)),
  ])('rejects invalid nonce keys %#', (...nonceKeys) => {
    expect(() => serializeTransaction({ ...transaction, nonceKeys })).toThrow()
  })

  test('defaults to the account nonce', () => {
    expect(
      serializeTransaction({ ...transaction, nonceKeys: undefined }),
    ).toEqual(serializeTransaction(transaction))
  })

  test('unsigned', () => {
    expect(serializeTransaction(transaction)).toMatchInlineSnapshot(
      `"0x06f8ea01c00794f39fd6e51aad88f6f4ce6ab8827279cfffb92266f8ccf8a003809400000000000000000000000000000000000081a1c4820c1c8080b881000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb9226600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000ca010380c482c350808080de02809470997970c51812dc3a010c7d01b50e0d17dc79c8c482c350800180c21401c0"`,
    )
  })

  test('signed', () => {
    const envelope = TxEnvelopeEip8141.from({
      ...transaction,
      nonce: BigInt(transaction.nonce),
    })
    const payload = TxEnvelopeEip8141.getSignPayload(envelope)
    expect(payload).toMatchInlineSnapshot(
      `"0x426d30cffc62e7000ac9f8c4ed6a5f4fb2383eff8fcc58ed9c9b17b6835734ab"`,
    )
    const signature = Secp256k1.sign({
      payload,
      privateKey: accounts[0].privateKey,
    })
    const signed = {
      ...transaction,
      frames: [
        Frame.fromProof({
          key: accounts[0].address,
          proof: Signature.toHex(signature),
          verifier: 'secp256k1',
        }),
        ...transaction.frames.slice(1),
      ],
    } satisfies TransactionSerializableEIP8141
    const before = structuredClone(signed)
    const serialized = serializeTransaction(signed)
    expect(serialized).toMatchInlineSnapshot(
      `"0x06f8ea01c00794f39fd6e51aad88f6f4ce6ab8827279cfffb92266f8ccf8a003809400000000000000000000000000000000000081a1c4820c1c8080b881000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb922660000000000000000000000000000000000000000000000000000000000000000bbadde989e8525ab702b74d5a6f3a9181554c9d1d02b1530ebce979397399ef26e6594b5e678d9b36022aa4a1c5684fe117c18b9a7515d22309613833ba860571cca010380c482c350808080de02809470997970c51812dc3a010c7d01b50e0d17dc79c8c482c350800180c21401c0"`,
    )
    expect(
      TxEnvelopeEip8141.getSignPayload(TxEnvelopeEip8141.from(serialized)),
    ).toEqual(payload)
    expect(serializeTransaction(parseTransaction(serialized))).toEqual(
      serialized,
    )
    expect(signed).toEqual(before)
  })

  test('defaults', () => {
    expect(
      serializeTransaction({
        chainId: 0,
        frames: [{}],
        sender: accounts[0].address,
      }),
    ).toMatchInlineSnapshot(
      `"0x06e680c08094f39fd6e51aad88f6f4ce6ab8827279cfffb92266c9c8808080c280808080c28080c0"`,
    )
  })

  test('committed proofs remain in the signing hash', () => {
    const proof = (data: `0x${string}`) =>
      Frame.fromProof({
        commit: true,
        key: accounts[0].address,
        message: keccak256('0x01'),
        proof: data,
        verifier: accounts[1].address,
      })
    const payload = (data: `0x${string}`) =>
      TxEnvelopeEip8141.getSignPayload(
        TxEnvelopeEip8141.from(
          serializeTransaction({
            ...transaction,
            frames: [proof(data), ...transaction.frames.slice(1)],
          }),
        ),
      )
    expect(payload('0xaa')).not.toEqual(payload('0xbb'))
  })

  test('outer signature', () => {
    expect(() =>
      serializeTransaction(transaction, { r: '0x01', s: '0x02', yParity: 0 }),
    ).toThrow('EIP-8141 transactions carry signatures in proof frames')
  })

  test('explicit incompatible type', () => {
    expect(() =>
      serializeTransaction(
        // @ts-expect-error frames are not part of EIP-1559
        { ...transaction, type: 'eip1559' },
      ),
    ).toThrowError(
      expect.objectContaining({
        name: 'SerializeTransaction.InvalidTypeError',
      }),
    )
  })

  test('invalid PeerDAS sidecars', () => {
    const commitment = `0xc0${'00'.repeat(47)}` as const
    const sidecars = {
      blobs: [`0x${'00'.repeat(131_072)}` as const],
      cellProofs: Array.from({ length: 128 }, () => commitment),
      commitments: [commitment],
    }
    const envelope = {
      ...transaction,
      blobVersionedHashes: commitmentsToVersionedHashes({
        commitments: [commitment],
      }),
    }
    expect(() =>
      serializeTransaction({
        ...envelope,
        sidecars: { ...sidecars, cellProofs: [] },
      }),
    ).toThrow('PeerDAS sidecar counts do not match blob hashes.')
    expect(() =>
      serializeTransaction({
        ...envelope,
        sidecars: { ...sidecars, blobs: ['0x00'] },
      }),
    ).toThrow('Invalid blob size or commitment.')
    expect(() =>
      serializeTransaction({
        ...envelope,
        sidecars: {
          ...sidecars,
          cellProofs: sidecars.cellProofs.map(() => '0x00' as const),
        },
      }),
    ).toThrow('Cell proofs must contain 48 bytes.')
  })

  test('PeerDAS wrapper', () => {
    const commitment = `0xc0${'00'.repeat(47)}` as const
    const sidecars = {
      blobs: [`0x${'00'.repeat(131_072)}` as const],
      cellProofs: Array.from({ length: 128 }, () => commitment),
      commitments: [commitment],
    }
    const blobVersionedHashes = commitmentsToVersionedHashes({
      commitments: [commitment],
    })
    const serialized = serializeTransaction({
      ...transaction,
      blobVersionedHashes,
      sidecars,
    })
    const decoded = parseTransaction(serialized)
    expect(decoded.sidecars).toEqual(sidecars)
    expect(decoded.blobVersionedHashes).toEqual(blobVersionedHashes)
    expect(serializeTransaction(decoded)).toEqual(serialized)
    const wrapper = fromRlp(sliceHex(serialized, 1))
    expect(wrapper.length).toBe(5)
    expect(wrapper[1]).toBe('0x01')
  })
})

describe('eip7702', () => {
  const baseEip7702 = {
    ...base,
    authorizationList: [
      {
        address: wagmiContractConfig.address.toLowerCase() as Address,
        chainId: 1,
        nonce: 420,
        r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        v: 27n,
        yParity: 0,
      },
      {
        address: '0x0000000000000000000000000000000000000000',
        chainId: 10,
        nonce: 69,
        r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        v: 28n,
        yParity: 1,
      },
    ],
    chainId: 1,
  } as const satisfies TransactionSerializableEIP7702

  test('default', () => {
    const serialized = serializeTransaction(baseEip7702)
    assertType<TransactionSerializedEIP7702>(serialized)
    expect(serialized).toMatchInlineSnapshot(
      `"0x04f8e3018203118080809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c0f8baf85c0194fba3912ca04dd458c843e2ee08967fc04f3579c28201a480a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fef85a0a9400000000000000000000000000000000000000004501a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe"`,
    )
    expect(parseTransaction(serialized)).toEqual({
      ...baseEip7702,
      type: 'eip7702',
    })
  })

  test('signature', () => {
    expect(
      serializeTransaction(baseEip7702, {
        r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        yParity: 1,
      }),
    ).toMatchInlineSnapshot(
      `"0x04f90126018203118080809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c0f8baf85c0194fba3912ca04dd458c843e2ee08967fc04f3579c28201a480a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fef85a0a9400000000000000000000000000000000000000004501a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe01a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe"`,
    )
    expect(
      serializeTransaction(
        baseEip7702,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          yParity: 0,
        },
      ),
    ).toMatchInlineSnapshot(
      `"0x04f90126018203118080809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c0f8baf85c0194fba3912ca04dd458c843e2ee08967fc04f3579c28201a480a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fef85a0a9400000000000000000000000000000000000000004501a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe80a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe"`,
    )
    expect(
      serializeTransaction(
        baseEip7702,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          v: 0n,
        },
      ),
    ).toMatchInlineSnapshot(
      `"0x04f90126018203118080809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c0f8baf85c0194fba3912ca04dd458c843e2ee08967fc04f3579c28201a480a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fef85a0a9400000000000000000000000000000000000000004501a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe80a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe"`,
    )
    expect(
      serializeTransaction(
        baseEip7702,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          v: 1n,
        },
      ),
    ).toMatchInlineSnapshot(
      `"0x04f90126018203118080809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c0f8baf85c0194fba3912ca04dd458c843e2ee08967fc04f3579c28201a480a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fef85a0a9400000000000000000000000000000000000000004501a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe01a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe"`,
    )
  })

  test('behavior: authorization yParity above 1', () => {
    // Mainnet transaction 0xaec8420968abd74e70ef5b3099d6ba7baa3f069c4f718d7c4d729d591cffcb09,
    // whose authorization holds a `y_parity` of 28.
    const serialized = serializeTransaction({
      authorizationList: [
        {
          address: '0xc498cea4bfedbb8de856491bdd9967e677775f4f',
          chainId: 0,
          nonce: 6,
          r: '0x44754b7f217808e21f1935cfa450380e17a3ab8f2c6996c0190d678f0c14a512',
          s: '0x27a6b869798cbbbd8d538dbc95b9bb28783bf08f8ef88ad6bb82552d0b47b191',
          yParity: 28,
        },
      ],
      chainId: 1,
      gas: 100000n,
      maxFeePerGas: 1082263230n,
      maxPriorityFeePerGas: 1000000000n,
      nonce: 2,
      r: '0x287d894b2ebb8a178a55810b242af186c73de663382358363d58b42628bbded3',
      s: '0x678f589cd41571248f24df7e60912d05f14c76471b859f4abd956c612bf175ee',
      to: '0xdb35624115a810cf541988294a57766cd02acc82',
      type: 'eip7702',
      value: 0n,
      yParity: 0,
    })

    expect(serialized).toMatchInlineSnapshot(
      `"0x04f8c90102843b9aca0084408206be830186a094db35624115a810cf541988294a57766cd02acc828080c0f85cf85a8094c498cea4bfedbb8de856491bdd9967e677775f4f061ca044754b7f217808e21f1935cfa450380e17a3ab8f2c6996c0190d678f0c14a512a027a6b869798cbbbd8d538dbc95b9bb28783bf08f8ef88ad6bb82552d0b47b19180a0287d894b2ebb8a178a55810b242af186c73de663382358363d58b42628bbded3a0678f589cd41571248f24df7e60912d05f14c76471b859f4abd956c612bf175ee"`,
    )
    expect(keccak256(serialized)).toMatchInlineSnapshot(
      `"0xaec8420968abd74e70ef5b3099d6ba7baa3f069c4f718d7c4d729d591cffcb09"`,
    )
  })
})

describe('eip4844', () => {
  const baseEip4844 = {
    ...base,
    blobVersionedHashes: [
      '0x01adbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
    ],
    chainId: 1,
  } as const satisfies TransactionSerializableEIP4844

  test('default', () => {
    const serialized = serializeTransaction(baseEip4844)
    assertType<TransactionSerializedEIP4844>(serialized)
    expect(serialized).toEqual(
      '0x03f84a018203118080809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c080e1a001adbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
    )
    expect(parseTransaction(serialized)).toEqual({
      ...baseEip4844,
      type: 'eip4844',
    })
  })

  test('signature', () => {
    expect(
      serializeTransaction(baseEip4844, {
        r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        yParity: 1,
      }),
    ).toEqual(
      '0x03f88d018203118080809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c080e1a001adbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef01a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(
      serializeTransaction(
        baseEip4844,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          yParity: 0,
        },
      ),
    ).toEqual(
      '0x03f88d018203118080809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c080e1a001adbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef80a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(
      serializeTransaction(
        baseEip4844,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          v: 0n,
        },
      ),
    ).toEqual(
      '0x03f88d018203118080809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c080e1a001adbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef80a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(
      serializeTransaction(
        baseEip4844,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          v: 1n,
        },
      ),
    ).toEqual(
      '0x03f88d018203118080809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c080e1a001adbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef01a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
  })

  test('network wrapper (blobVersionedHashes + sidecars)', () => {
    const sidecars = toBlobSidecars({ data: stringToHex('abcd'), kzg })
    const blobVersionedHashes = sidecarsToVersionedHashes({ sidecars })
    const transaction = {
      ...baseEip4844,
      blobVersionedHashes,
      sidecars,
    } satisfies TransactionSerializableEIP4844
    const serialized = serializeTransaction(transaction)
    assertType<TransactionSerializedEIP4844>(serialized)
    expect(serialized).toMatchSnapshot()
    expect(parseTransaction(serialized)).toEqual({
      ...transaction,
      type: 'eip4844',
    })
  })

  test('network wrapper (blobs + blobVersionedHashes + sidecars)', () => {
    const sidecars = toBlobSidecars({ data: stringToHex('abcd'), kzg })
    const blobVersionedHashes = sidecarsToVersionedHashes({ sidecars })
    const transaction = {
      ...baseEip4844,
      blobVersionedHashes,
      sidecars,
    } satisfies TransactionSerializableEIP4844
    const serialized = serializeTransaction({
      ...transaction,
      blobs: toBlobs({ data: stringToHex('abcd') }),
    } as unknown as TransactionSerializableEIP4844)
    expect(serialized).toMatchSnapshot()
    expect(parseTransaction(serialized)).toEqual({
      ...transaction,
      type: 'eip4844',
    })
  })

  test('network wrapper (blobs + kzg)', () => {
    const transaction = {
      ...baseEip4844,
      blobVersionedHashes: undefined,
      sidecars: undefined,
      blobs: toBlobs({ data: stringToHex(blobData) }),
      kzg,
    } satisfies TransactionSerializableEIP4844
    const serialized = serializeTransaction(transaction)
    assertType<TransactionSerializedEIP4844>(serialized)
    expect(serialized).toMatchSnapshot()
  })
})

describe('eip1559', () => {
  const baseEip1559 = {
    ...base,
    chainId: 1,
    maxFeePerGas: parseGwei('2'),
    maxPriorityFeePerGas: parseGwei('2'),
  }

  test('default', () => {
    const serialized = serializeTransaction(baseEip1559)
    assertType<TransactionSerializedEIP1559>(serialized)
    expect(serialized).toEqual(
      '0x02ef0182031184773594008477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c0',
    )
    expect(parseTransaction(serialized)).toEqual({
      ...baseEip1559,
      type: 'eip1559',
    })
  })

  test('default (all zeros)', () => {
    const baseEip1559Zero = {
      to: accounts[1].address,
      nonce: 0,
      chainId: 1,
      maxFeePerGas: 0n,
      maxPriorityFeePerGas: 0n,
      value: 0n,
    } satisfies TransactionSerializableEIP1559

    const serialized = serializeTransaction(baseEip1559Zero)

    expect(serialized).toEqual(
      '0x02dd01808080809470997970c51812dc3a010c7d01b50e0d17dc79c88080c0',
    )
    expect(parseTransaction(serialized)).toEqual({
      chainId: 1,
      nonce: 0,
      to: accounts[1].address,
      type: 'eip1559',
    })
  })

  test('minimal (w/ maxFeePerGas)', () => {
    const args = {
      chainId: 1,
      maxFeePerGas: 1n,
      nonce: 0,
    }
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual('0x02c90180800180808080c0')
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'eip1559' })
  })

  test('minimal (w/ type)', () => {
    const args = {
      chainId: 1,
      nonce: 0,
      type: 'eip1559',
    } as const
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual('0x02c90180808080808080c0')
    expect(parseTransaction(serialized)).toEqual(args)
  })

  test('args: gas', () => {
    const args = {
      ...baseEip1559,
      gas: 21001n,
    }
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual(
      '0x02f101820311847735940084773594008252099470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c0',
    )
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'eip1559' })
  })

  test('args: accessList', () => {
    const args = {
      ...baseEip1559,
      accessList: [
        {
          address: '0x0000000000000000000000000000000000000000',
          storageKeys: [
            '0x0000000000000000000000000000000000000000000000000000000000000001',
            '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          ],
        },
      ],
    } satisfies TransactionSerializableEIP1559
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual(
      '0x02f88b0182031184773594008477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080f85bf859940000000000000000000000000000000000000000f842a00000000000000000000000000000000000000000000000000000000000000001a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'eip1559' })
  })

  test('args: data', () => {
    const args = {
      ...baseEip1559,
      data: '0x1234',
    } satisfies TransactionSerializableEIP1559
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual(
      '0x02f10182031184773594008477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a7640000821234c0',
    )
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'eip1559' })
  })

  test('signed', async () => {
    const signature = await sign({
      hash: keccak256(serializeTransaction(baseEip1559)),
      privateKey: accounts[0].privateKey,
    })
    const serialized = serializeTransaction(baseEip1559, signature)
    expect(serialized).toEqual(
      '0x02f8720182031184773594008477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c001a0ce18214ff9d06ecaacb61811f9d6dc2be922e8cebddeaf6df0b30d5c498f6d33a05f0487c6dbbf2139f7c705d8054dbb16ecac8ae6256ce2c4c6f2e7ef35b3a496',
    )
    expect(parseTransaction(serialized)).toEqual({
      ...baseEip1559,
      ...signature,
      type: 'eip1559',
      yParity: 1,
    })
  })

  test('signature', () => {
    expect(
      serializeTransaction(
        baseEip1559,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          yParity: 1,
        },
      ),
    ).toEqual(
      '0x02f8720182031184773594008477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c001a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(
      serializeTransaction(
        baseEip1559,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          yParity: 0,
        },
      ),
    ).toEqual(
      '0x02f8720182031184773594008477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c080a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(
      serializeTransaction(
        baseEip1559,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          v: 0n,
        },
      ),
    ).toEqual(
      '0x02f8720182031184773594008477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c080a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(
      serializeTransaction(
        baseEip1559,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          v: 1n,
        },
      ),
    ).toEqual(
      '0x02f8720182031184773594008477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080c001a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
  })

  describe('errors', () => {
    test('invalid access list (invalid address)', () => {
      expect(() =>
        serializeTransaction({
          ...baseEip1559,
          accessList: [
            {
              address:
                '0x0000000000000000000000000000000000000000000000000000000000000001',
              storageKeys: [
                '0x0000000000000000000000000000000000000000000000000000000000000001',
              ],
            },
          ],
        }),
      ).toThrowErrorMatchingInlineSnapshot(`
        [InvalidAddressError: Address "0x0000000000000000000000000000000000000000000000000000000000000001" is invalid.

        - Address must be a hex value of 20 bytes (40 hex characters).
        - Address must match its checksum counterpart.

        Version: viem@x.y.z]
      `)
    })

    test('invalid access list (invalid storage key)', () => {
      expect(() =>
        serializeTransaction({
          ...baseEip1559,
          accessList: [
            {
              address:
                '0x0000000000000000000000000000000000000000000000000000000000000001',
              storageKeys: [
                '0x00000000000000000000000000000000000000000000000000000000000001',
              ],
            },
          ],
        }),
      ).toThrowErrorMatchingInlineSnapshot(`
        [InvalidStorageKeySizeError: Size for storage key "0x00000000000000000000000000000000000000000000000000000000000001" is invalid. Expected 32 bytes. Got 31 bytes.

        Version: viem@x.y.z]
      `)
    })
  })
})

describe('eip2930', () => {
  const baseEip2930 = {
    ...base,
    chainId: 1,
    accessList: [
      {
        address: '0x1234512345123451234512345123451234512345',
        storageKeys: [
          '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
        ],
      },
    ],
    gasPrice: parseGwei('2'),
  } satisfies TransactionSerializableEIP2930

  test('default', () => {
    const serialized = serializeTransaction(baseEip2930)
    assertType<TransactionSerializedEIP2930>(serialized)
    expect(serialized).toEqual(
      '0x01f863018203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080f838f7941234512345123451234512345123451234512345e1a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(parseTransaction(serialized)).toEqual({
      ...baseEip2930,
      type: 'eip2930',
    })
  })

  test('default (all zeros)', () => {
    const baseEip2930Zero = {
      to: accounts[1].address,
      nonce: 0,
      chainId: 1,
      value: 0n,
      gasPrice: 0n,
      accessList: [],
    } satisfies TransactionSerializableEIP2930

    const serialized = serializeTransaction(baseEip2930Zero)

    expect(serialized).toEqual(
      '0x01dc018080809470997970c51812dc3a010c7d01b50e0d17dc79c88080c0',
    )

    expect(parseTransaction(serialized)).toEqual({
      chainId: 1,
      nonce: 0,
      to: accounts[1].address,
      type: 'eip2930',
    })
  })

  test('minimal (w/ accessList & gasPrice)', () => {
    const args = {
      chainId: 1,
      nonce: 0,
      accessList: [
        {
          address: '0x0000000000000000000000000000000000000000',
          storageKeys: [
            '0x0000000000000000000000000000000000000000000000000000000000000001',
          ],
        },
      ],
      gasPrice: parseGwei('2'),
    } satisfies TransactionSerializableEIP2930
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual(
      '0x01f8450180847735940080808080f838f7940000000000000000000000000000000000000000e1a00000000000000000000000000000000000000000000000000000000000000001',
    )
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'eip2930' })
  })

  test('minimal (w/ type)', () => {
    const args = {
      chainId: 1,
      nonce: 0,
      type: 'eip2930',
    } satisfies TransactionSerializableEIP2930
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual('0x01c801808080808080c0')
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'eip2930' })
  })

  test('args: gas', () => {
    const args = {
      ...baseEip2930,
      gas: 21001n,
    }
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual(
      '0x01f8650182031184773594008252099470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080f838f7941234512345123451234512345123451234512345e1a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'eip2930' })
  })

  test('args: data', () => {
    const args = {
      ...baseEip2930,
      data: '0x1234',
    } satisfies TransactionSerializableEIP2930
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual(
      '0x01f865018203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a7640000821234f838f7941234512345123451234512345123451234512345e1a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'eip2930' })
  })

  test('signed', async () => {
    const signature = await sign({
      hash: keccak256(serializeTransaction(baseEip2930)),
      privateKey: accounts[0].privateKey,
    })
    const serialized = serializeTransaction(baseEip2930, signature)
    expect(serialized).toEqual(
      '0x01f8a6018203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080f838f7941234512345123451234512345123451234512345e1a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe01a0dc7b3483c0b183823f07d77247c60678d861080acdc4fb8b9fd131770b475c40a040f16567391132746735aff4d5a3fa5ae42ff3d5d538e341870e0259dc40741a',
    )
    expect(parseTransaction(serialized)).toEqual({
      ...baseEip2930,
      ...signature,
      type: 'eip2930',
      yParity: 1,
    })
  })

  test('signature', () => {
    expect(
      serializeTransaction(
        baseEip2930,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          yParity: 1,
        },
      ),
    ).toEqual(
      '0x01f8a6018203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080f838f7941234512345123451234512345123451234512345e1a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe01a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(
      serializeTransaction(
        baseEip2930,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          yParity: 0,
        },
      ),
    ).toEqual(
      '0x01f8a6018203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080f838f7941234512345123451234512345123451234512345e1a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe80a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(
      serializeTransaction(
        baseEip2930,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          v: 0n,
        },
      ),
    ).toEqual(
      '0x01f8a6018203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080f838f7941234512345123451234512345123451234512345e1a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe80a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(
      serializeTransaction(
        baseEip2930,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          v: 1n,
        },
      ),
    ).toEqual(
      '0x01f8a6018203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080f838f7941234512345123451234512345123451234512345e1a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe01a060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
  })

  describe('errors', () => {
    test('invalid access list (invalid address)', () => {
      expect(() =>
        serializeTransaction({
          ...baseEip2930,
          accessList: [
            {
              address: '0x0',
              storageKeys: [
                '0x0000000000000000000000000000000000000000000000000000000000000001',
              ],
            },
          ],
        }),
      ).toThrowErrorMatchingInlineSnapshot(`
        [InvalidAddressError: Address "0x0" is invalid.

        - Address must be a hex value of 20 bytes (40 hex characters).
        - Address must match its checksum counterpart.

        Version: viem@x.y.z]
      `)
    })

    test('invalid access list (invalid storage key)', () => {
      expect(() =>
        serializeTransaction({
          ...baseEip2930,
          accessList: [
            {
              address: '0x0',
              storageKeys: [
                '0x0000000000000000000000000000000000000000000000000000000000001',
              ],
            },
          ],
        }),
      ).toThrowErrorMatchingInlineSnapshot(`
        [InvalidStorageKeySizeError: Size for storage key "0x0000000000000000000000000000000000000000000000000000000000001" is invalid. Expected 32 bytes. Got 30 bytes.

        Version: viem@x.y.z]
      `)
    })
  })
})

describe('legacy', () => {
  const baseLegacy = {
    ...base,
    gasPrice: parseGwei('2'),
  }

  test('default', () => {
    const serialized = serializeTransaction(baseLegacy)
    assertType<TransactionSerializedLegacy>(serialized)
    expect(serialized).toEqual(
      '0xe88203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080',
    )
    expect(parseTransaction(serialized)).toEqual({
      ...baseLegacy,
      type: 'legacy',
    })
  })

  test('default (all zeros)', () => {
    const baseLegacyZero = {
      to: accounts[1].address,
      nonce: 0,
      value: 0n,
      gasPrice: 0n,
    } satisfies TransactionSerializableLegacy

    const serialized = serializeTransaction(baseLegacyZero)

    expect(serialized).toEqual(
      '0xda8080809470997970c51812dc3a010c7d01b50e0d17dc79c88080',
    )

    expect(parseTransaction(serialized)).toEqual({
      nonce: 0,
      to: accounts[1].address,
      type: 'legacy',
    })
  })

  test('minimal (w/ gasPrice)', () => {
    const args = {
      nonce: 0,
      gasPrice: parseGwei('2'),
    } satisfies TransactionSerializableLegacy
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual('0xca80847735940080808080')
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'legacy' })
  })

  test('minimal (w/ type)', () => {
    const args = {
      nonce: 0,
      type: 'legacy',
    } satisfies TransactionSerializableLegacy
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual('0xc6808080808080')
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'legacy' })
  })

  test('args: gas', () => {
    const args = {
      ...baseLegacy,
      gas: 21001n,
    }
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual(
      '0xea82031184773594008252099470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080',
    )
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'legacy' })
  })

  test('args: data', () => {
    const args = {
      ...baseLegacy,
      data: '0x1234',
    } satisfies TransactionSerializableLegacy
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual(
      '0xea8203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a7640000821234',
    )
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'legacy' })
  })

  test('args: chainId', () => {
    const args = {
      ...baseLegacy,
      chainId: 69,
    } satisfies TransactionSerializableLegacy
    const serialized = serializeTransaction(args)
    expect(serialized).toEqual(
      '0xeb8203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a764000080458080',
    )
    expect(parseTransaction(serialized)).toEqual({ ...args, type: 'legacy' })
  })

  test('signed', async () => {
    const signature = await sign({
      hash: keccak256(serializeTransaction(baseLegacy)),
      privateKey: accounts[0].privateKey,
    })
    const serialized = serializeTransaction(baseLegacy, signature)
    expect(serialized).toEqual(
      '0xf86b8203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a7640000801ca06cb0e8d21e5baf998fb9a05f47acd83692dc148f90b81b332a152f020da0ae98a0344e49bacb1ef7af7c2ffed9e88d3f0ae0aa4945c9da0a660a03717dd5621f98',
    )
    expect(parseTransaction(serialized)).toEqual({
      ...baseLegacy,
      ...signature,
      yParity: 1,
      type: 'legacy',
    })
    expect(serializeTransaction(parseTransaction(serialized))).toEqual(
      serialized,
    )
  })

  test('signature', () => {
    expect(
      serializeTransaction(
        baseLegacy,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          v: 28n,
        },
      ),
    ).toEqual(
      '0xf86b8203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a7640000801ca060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
    expect(
      serializeTransaction(
        baseLegacy,

        {
          r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
          v: 27n,
        },
      ),
    ).toEqual(
      '0xf86b8203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a7640000801ba060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fea060fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
    )
  })

  test('signed w/ chainId', async () => {
    const args = {
      ...baseLegacy,
      chainId: 69,
    }
    const signature = await sign({
      hash: keccak256(serializeTransaction(args)),
      privateKey: accounts[0].privateKey,
    })
    const serialized = serializeTransaction(args, signature)
    expect(serialized).toEqual(
      '0xf86c8203118477359400809470997970c51812dc3a010c7d01b50e0d17dc79c8880de0b6b3a76400008081ada02f43314322cf4c5dd645b028aa0b0dadff0fb73c41a6f0620ff1dfb11601ac30a066f37a65e139fa4b6df33a42ab5ccaeaa7a109382e7430caefd1deee63962626',
    )
    expect(parseTransaction(serialized)).toEqual({
      ...args,
      ...signature,
      yParity: 0,
      type: 'legacy',
      v: 173n,
    })
    expect(serializeTransaction(parseTransaction(serialized))).toEqual(
      serialized,
    )
  })

  describe('errors', () => {
    test('invalid v', () => {
      expect(() =>
        serializeTransaction(
          baseLegacy,

          {
            r: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
            s: '0x60fdd29ff912ce880cd3edaf9f932dc61d3dae823ea77e0323f94adb9f6a72fe',
            v: 29n,
          },
        ),
      ).toThrowErrorMatchingInlineSnapshot(`
        [InvalidLegacyVError: Invalid \`v\` value "29". Expected 27 or 28.

        Version: viem@x.y.z]
      `)
    })
  })
})

test('cannot infer type from transaction object', () => {
  expect(() =>
    serializeTransaction({ chainId: 1, data: '0x1234', nonce: 69 }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidSerializableTransactionError: Cannot infer a transaction type from provided transaction.

    Provided Transaction:
    {
      chainId:  1
      data:     0x1234
      nonce:    69
    }

    To infer the type, either provide:
    - a \`type\` to the Transaction, or
    - an EIP-1559 Transaction with \`maxFeePerGas\`, or
    - an EIP-2930 Transaction with \`gasPrice\` & \`accessList\`, or
    - an EIP-4844 Transaction with \`blobs\`, \`blobVersionedHashes\`, \`sidecars\`, or
    - an EIP-7702 Transaction with \`authorizationList\`, or
    - a Legacy Transaction with \`gasPrice\`

    Version: viem@x.y.z]
  `)
})

describe('github', () => {
  test('https://github.com/wevm/viem/issues/1433', () => {
    expect(
      serializeTransaction(
        {
          blockHash: null,
          blockNumber: null,
          from: '0xc702b9950e44f7d321fa16ee88bf8e1a561249ba',
          gas: 51627n,
          gasPrice: 3000000000n,
          hash: '0x3eaa88a766e82cbe53c95218ab4c3cf316325802b5f75d086b5121007b918e92',
          input:
            '0xa9059cbb00000000000000000000000082fc882199816bcec06baf848eaec51c2f96c85b000000000000000000000000000000000000000000000000eccae3078bacd15d',
          nonce: 117,
          to: '0x55d398326f99059ff775485246999027b3197955',
          transactionIndex: null,
          value: 0n,
          type: 'legacy',
          v: 84475n,
          r: '0x73b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bf',
          s: '0x354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23',
          chainId: undefined,
          typeHex: '0x0',
        },
        {
          v: 84475n,
          r: '0x73b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bf',
          s: '0x354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23',
        },
      ),
    ).toMatchInlineSnapshot(
      '"0xf8667584b2d05e0082c9ab9455d398326f99059ff775485246999027b31979558080830149fba073b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bfa0354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23"',
    )

    expect(
      serializeTransaction(
        {
          blockHash: null,
          blockNumber: null,
          from: '0xc702b9950e44f7d321fa16ee88bf8e1a561249ba',
          gas: 51627n,
          gasPrice: 3000000000n,
          hash: '0x3eaa88a766e82cbe53c95218ab4c3cf316325802b5f75d086b5121007b918e92',
          input:
            '0xa9059cbb00000000000000000000000082fc882199816bcec06baf848eaec51c2f96c85b000000000000000000000000000000000000000000000000eccae3078bacd15d',
          nonce: 117,
          to: '0x55d398326f99059ff775485246999027b3197955',
          transactionIndex: null,
          value: 0n,
          type: 'legacy',
          v: 84476n,
          r: '0x73b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bf',
          s: '0x354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23',
          chainId: undefined,
          typeHex: '0x0',
        },
        {
          v: 84476n,
          r: '0x73b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bf',
          s: '0x354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23',
        },
      ),
    ).toMatchInlineSnapshot(
      '"0xf8667584b2d05e0082c9ab9455d398326f99059ff775485246999027b31979558080830149fca073b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bfa0354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23"',
    )

    expect(
      serializeTransaction(
        {
          blockHash: null,
          blockNumber: null,
          from: '0xc702b9950e44f7d321fa16ee88bf8e1a561249ba',
          gas: 51627n,
          gasPrice: 3000000000n,
          hash: '0x3eaa88a766e82cbe53c95218ab4c3cf316325802b5f75d086b5121007b918e92',
          input:
            '0xa9059cbb00000000000000000000000082fc882199816bcec06baf848eaec51c2f96c85b000000000000000000000000000000000000000000000000eccae3078bacd15d',
          nonce: 117,
          to: '0x55d398326f99059ff775485246999027b3197955',
          transactionIndex: null,
          value: 0n,
          type: 'legacy',
          v: 35n,
          r: '0x73b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bf',
          s: '0x354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23',
          chainId: undefined,
          typeHex: '0x0',
        },
        {
          v: 35n,
          r: '0x73b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bf',
          s: '0x354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23',
        },
      ),
    ).toMatchInlineSnapshot(
      '"0xf8637584b2d05e0082c9ab9455d398326f99059ff775485246999027b319795580801ba073b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bfa0354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23"',
    )

    expect(
      serializeTransaction(
        {
          blockHash: null,
          blockNumber: null,
          from: '0xc702b9950e44f7d321fa16ee88bf8e1a561249ba',
          gas: 51627n,
          gasPrice: 3000000000n,
          hash: '0x3eaa88a766e82cbe53c95218ab4c3cf316325802b5f75d086b5121007b918e92',
          input:
            '0xa9059cbb00000000000000000000000082fc882199816bcec06baf848eaec51c2f96c85b000000000000000000000000000000000000000000000000eccae3078bacd15d',
          nonce: 117,
          to: '0x55d398326f99059ff775485246999027b3197955',
          transactionIndex: null,
          value: 0n,
          type: 'legacy',
          v: 36n,
          r: '0x73b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bf',
          s: '0x354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23',
          chainId: undefined,
          typeHex: '0x0',
        },
        {
          v: 36n,
          r: '0x73b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bf',
          s: '0x354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23',
        },
      ),
    ).toMatchInlineSnapshot(
      '"0xf8637584b2d05e0082c9ab9455d398326f99059ff775485246999027b319795580801ca073b39769ff4a36515c8fca546550a3fdafebbf37fa9e22be2d92b44653ade7bfa0354c756a1aa3346e9b3ea5423ac99acfc005e9cce2cd698e14d792f43fa15a23"',
    )
  })

  test('https://github.com/wevm/viem/issues/1849', async () => {
    const tx = {
      blockHash:
        '0xbfafd5da42c7e715149a1fbcc20c40bcf5f62e013f60af9cdf07c27142b6a0ff',
      blockNumber: 19295009n,
      gas: 421374n,
      gasPrice: 20701311233n,
      input:
        '0x3a2b7b980000000000000000000000000000000000000000000000000000000000000040000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000726000000000000000000000000000000000000000000000000000000000000006000000000000000000000000000000000000000000000000000000000000000a00000000000000000000000000000000000000000000000000000000065d96f1b00000000000000000000000000000000000000000000000000000000000000030b010c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003000000000000000000000000000000000000000000000000000000000000006000000000000000000000000000000000000000000000000000000000000000c000000000000000000000000000000000000000000000000000000000000001e00000000000000000000000000000000000000000000000000000000000000040000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000c23190af48df1c00000000000000000000000000000000000000000000000000000000000001000000000000000000000000002648f5592c09a260c601acde44e7f8f2944944fb0000000000000000000000000000000000000000000000000f43fc2c04ee000000000000000000000000000000000000000000000000000000c23190af48df1c00000000000000000000000000000000000000000000000000000000000000a00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000002bbe33f57f41a20b2f00dec91dcc1169597f36221f002710c02aaa39b223fe8d0a0e5c4f27ead9083c756cc2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000004000000000000000000000000023a03a3f85888a471f4effcafa03431511e388560000000000000000000000000000000000000000000000000000000000000000',
      nonce: 38,
      to: '0x2648f5592c09a260c601acde44e7f8f2944944fb',
      transactionIndex: 74,
      value: 57108134443873424n,
      type: 'legacy',
      chainId: 1,
      v: 38n,
      r: '0x5abc283bf902f90884f800b2f810febd5e90f8d5077d89e150631bbcc547b7d1',
      s: '0x5acc7718573bcd268256c996f2ae1bdd2bd97019992f44d5806b1cc843cde2e7',
      typeHex: '0x0',
    } as const

    const serialized = serializeTransaction({ ...tx, data: tx.input }, tx)

    expect(keccak256(serialized)).toEqual(
      '0x6ed21df69b02678dfb290ef2a43d490303562eb387f70795766b37bfa9d09bd2',
    )
  })

  test('https://github.com/wevm/viem/issues/2394', async () => {
    const serialized = serializeTransaction(
      {
        chainId: 17000,
        gas: BigInt('0x52080'),
        maxFeePerGas: BigInt('0x0'),
        maxPriorityFeePerGas: BigInt('0x0'),
        nonce: 0,
        to: '0xc000000000000000000000000000000000000000',
        value: BigInt('0x0'),
      },
      {
        r: '0x0',
        s: '0x0',
        yParity: 0,
      },
    )
    expect(serialized).toEqual(
      '0x02e58242688080808305208094c0000000000000000000000000000000000000008080c0808080',
    )
  })
})

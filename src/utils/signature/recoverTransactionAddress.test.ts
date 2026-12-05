import { recoverTransactionAddress } from 'viem'
import { describe, expect, test } from 'vitest'
import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'
import { kzg } from '~test/kzg.js'
import {
  privateKeyToAccount,
  serializeSignature,
  sign,
  signTransaction,
} from '../../accounts/index.js'
import { getTransaction } from '../../actions/index.js'
import { walletActions } from '../../clients/decorators/wallet.js'
import type {
  TransactionSerializable,
  TransactionSerializableEIP4844,
  TransactionSerializedLegacy,
} from '../../types/transaction.js'
import { sidecarsToVersionedHashes } from '../blob/sidecarsToVersionedHashes.js'
import { toBlobSidecars } from '../blob/toBlobSidecars.js'
import {
  getAddress,
  hexToBigInt,
  hexToBytes,
  keccak256,
  numberToHex,
  serializeTransaction,
  stringToHex,
} from '../index.js'

const client = anvilMainnet.getClient().extend(walletActions)

const transaction = {
  chainId: 1,
  maxFeePerGas: 2n,
  maxPriorityFeePerGas: 1n,
  to: '0x0000000000000000000000000000000000000000',
  value: 1n,
} as const satisfies TransactionSerializable

test('default', async () => {
  const address = await recoverTransactionAddress({
    serializedTransaction:
      '0x02f8f2018263a0830f4240850a2278a43483025e3d94be9a129909ebcb954bc065536d2bfafbd170d27a80b88455a2ba6800000000000000000000000049caf2309cbafdfa4ab28d11ae18c3ec9b1cdde0000000000000000000000000a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48000000000000000000000000000000000000000000000000000000004d882cd000000000000000000000000000000000000000000000000000000000825d6838c080a02cd166f0be193729bd1cb9e4fb378bc8d956c48abda93425520284c360ff5d43a01934de732de08ba0b890dd6a3f331b4f8dace1b5dccbf1de0118ee4f620fc64b',
  })
  expect(address).toMatchInlineSnapshot(
    `"0x01087f4e1dbc0c52690A9397677dD90983711c37"`,
  )
})

test('signature (hex)', async () => {
  const serializedTransaction = serializeTransaction(transaction)
  const signature = await sign({
    hash: keccak256(serializedTransaction),
    privateKey: accounts[0].privateKey,
  })
  const address = await recoverTransactionAddress({
    serializedTransaction,
    signature: serializeSignature(signature),
  })
  expect(address.toLowerCase()).toBe(accounts[0].address)
})

test('signature (bytes)', async () => {
  const serializedTransaction = serializeTransaction(transaction)
  const signature = await sign({
    hash: keccak256(serializedTransaction),
    privateKey: accounts[0].privateKey,
  })
  const address = await recoverTransactionAddress({
    serializedTransaction,
    signature: hexToBytes(serializeSignature(signature)),
  })
  expect(address.toLowerCase()).toBe(accounts[0].address)
})

test('4844 tx', async () => {
  const sidecars = toBlobSidecars({ data: stringToHex('abcd'), kzg })
  const blobVersionedHashes = sidecarsToVersionedHashes({ sidecars })
  const transaction4844 = {
    ...transaction,
    blobVersionedHashes,
    sidecars,
  } satisfies TransactionSerializableEIP4844

  const signableTransaction = serializeTransaction({
    ...transaction4844,
    sidecars: false,
  })
  const signature = await sign({
    hash: keccak256(signableTransaction),
    privateKey: accounts[0].privateKey,
  })
  const serializedTransaction = serializeTransaction(transaction4844, signature)

  const address = await recoverTransactionAddress({
    serializedTransaction,
    signature,
  })
  expect(address.toLowerCase()).toBe(accounts[0].address)
})

test('via `walletClient.signTransaction`', async () => {
  const serializedTransaction = await client.signTransaction({
    account: privateKeyToAccount(accounts[0].privateKey),
    to: '0x0000000000000000000000000000000000000000',
    value: 1n,
    type: 'eip1559',
  })
  const address = await recoverTransactionAddress({
    serializedTransaction,
  })
  expect(address.toLowerCase()).toBe(accounts[0].address)
})

test('via account `signTransaction`', async () => {
  const serializedTransaction = await signTransaction({
    transaction,
    privateKey: accounts[0].privateKey,
  })
  const address = await recoverTransactionAddress({
    serializedTransaction,
  })
  expect(address.toLowerCase()).toBe(accounts[0].address)
})

test('via `getTransaction`', async () => {
  const transaction = await getTransaction(client, {
    blockNumber: anvilMainnet.forkBlockNumber - 15n,
    index: 0,
  })
  if (transaction.type === 'eip8141')
    throw new Error('Expected a single-signature transaction.')
  const serializedTransaction = serializeTransaction({
    ...transaction,
    data: transaction.input,
  })
  const address = await recoverTransactionAddress({
    serializedTransaction,
  })
  expect(address).toBe(getAddress(transaction.from))
})

test('legacy', async () => {
  expect(
    await recoverTransactionAddress({
      serializedTransaction:
        '0xf8a90c8507558bdb0082d57a948813f5bcbe6c7071d8bd32d2a4f07599bb5797b080b844a9059cbb00000000000000000000000068674fb6a9ee3749d5d8f71eeed5f254a75ffeea0000000000000000000000000000000000000000000001894b59bd5cd2fc000026a00d39b9cb3369c546185f4ddd6ee6908052c39fe856642726fa93f9a2a83db755a06a8c3928a80275ecef8a0ff00486483f8db6274b5ffd44fbcb8765418e9bec26' as TransactionSerializedLegacy,
    }),
  ).toMatchInlineSnapshot(`"0xb03B8ffAB1f3Ac3CabE4A0B2ED441fDFd3C96C8E"`)
})

test('eip8141 has no single recoverable signer', async () => {
  const serializedTransaction =
    '0x06f8ea01c00794f39fd6e51aad88f6f4ce6ab8827279cfffb92266f8ccf8a003809400000000000000000000000000000000000081a1c4820c1c8080b881000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb9226600000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000ca010380c482c350808080de02809470997970c51812dc3a010c7d01b50e0d17dc79c8c482c350800180c21401c0'
  await expect(
    recoverTransactionAddress({ serializedTransaction }),
  ).rejects.toThrowError(
    expect.objectContaining({
      name: 'RecoverTransactionAddress.UnsupportedTransactionTypeError',
    }),
  )
  await expect(
    recoverTransactionAddress({ serializedTransaction, signature: '0x' }),
  ).rejects.toThrowError(
    expect.objectContaining({
      name: 'RecoverTransactionAddress.UnsupportedTransactionTypeError',
    }),
  )
})

describe('behavior: `s` above secp256k1n / 2', () => {
  const n = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n
  const highS = async (transaction: TransactionSerializable) => {
    const signature = await sign({
      hash: keccak256(serializeTransaction(transaction)),
      privateKey: accounts[0].privateKey,
    })
    return {
      r: signature.r,
      s: numberToHex(n - hexToBigInt(signature.s), { size: 32 }),
      yParity: 1 - signature.yParity!,
    }
  }

  test('eip1559', async () => {
    const signature = await highS(transaction)
    await expect(() =>
      recoverTransactionAddress({
        serializedTransaction: serializeTransaction(transaction, signature),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [InvalidSValueError: Invalid \`s\` value "58167631178791457333974715048484567096423832038832846451450579532215333775500". Expected a value of at most secp256k1n / 2.

      Version: viem@x.y.z]
    `)
    await expect(() =>
      recoverTransactionAddress({
        serializedTransaction: serializeTransaction(transaction),
        signature: serializeSignature(signature),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [InvalidSValueError: Invalid \`s\` value "58167631178791457333974715048484567096423832038832846451450579532215333775500". Expected a value of at most secp256k1n / 2.

      Version: viem@x.y.z]
    `)
  })

  test('legacy (EIP-155)', async () => {
    const legacy = {
      chainId: 1,
      gasPrice: 1n,
      to: '0x0000000000000000000000000000000000000000',
      type: 'legacy',
    } as const satisfies TransactionSerializable
    const { r, s, yParity } = await highS(legacy)
    await expect(() =>
      recoverTransactionAddress({
        serializedTransaction: serializeTransaction(legacy, {
          r,
          s,
          v: BigInt(yParity) + 37n,
        }),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [InvalidSValueError: Invalid \`s\` value "83702180852773577235805994484847973694942864556896725062167531083178205967776". Expected a value of at most secp256k1n / 2.

      Version: viem@x.y.z]
    `)
  })

  test('legacy without chain id is not checked', async () => {
    const legacy = {
      gasPrice: 1n,
      to: '0x0000000000000000000000000000000000000000',
      type: 'legacy',
    } as const satisfies TransactionSerializable
    const { r, s, yParity } = await highS(legacy)
    const address = await recoverTransactionAddress({
      serializedTransaction: serializeTransaction(legacy, {
        r,
        s,
        v: BigInt(yParity) + 27n,
      }),
    })
    expect(address).toMatchInlineSnapshot(
      `"0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"`,
    )
  })

  test('malformed signature keeps its error', async () => {
    const { r, s } = await highS(transaction)
    await expect(() =>
      recoverTransactionAddress({
        serializedTransaction: serializeTransaction(transaction),
        signature: `${r}${s.slice(2)}0101`,
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: invalid signature length]`,
    )
  })
})

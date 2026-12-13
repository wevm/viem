import { describe, expect, test } from 'vitest'
import { accounts } from '~test/constants.js'
import { parseEther, parseGwei, toHex, toRlp } from '../index.js'
import { parseTransaction } from './parsers.js'
import { serializeTransaction } from './serializers.js'
import type { TransactionSerializableDeposit } from './types/transaction.js'

describe('deposit', () => {
  const baseTransaction = {
    from: '0x977f82a600a1414e583f7f13623f1ac5d58b1c0b',
    sourceHash:
      '0x18040f35752170c3339ddcd850f185c9cc46bdef4d6e1f2ab323f4d3d7104319',
    type: 'deposit',
  } as const satisfies TransactionSerializableDeposit

  test('default', () => {
    const serialized = serializeTransaction(baseTransaction)
    const transaction = parseTransaction(serialized)
    expect(transaction).toEqual(baseTransaction)
  })

  test('args: data', () => {
    const tx = {
      ...baseTransaction,
      data: '0xdeadbeef',
    } as const satisfies TransactionSerializableDeposit
    const serialized = serializeTransaction(tx)
    const transaction = parseTransaction(serialized)
    expect(transaction).toEqual(tx)
  })

  test('args: gas', () => {
    const tx = {
      ...baseTransaction,
      gas: 69420n,
    } as const satisfies TransactionSerializableDeposit
    const serialized = serializeTransaction(tx)
    const transaction = parseTransaction(serialized)
    expect(transaction).toEqual(tx)
  })

  test('args: isSystemTx', () => {
    const tx = {
      ...baseTransaction,
      isSystemTx: true,
    } as const satisfies TransactionSerializableDeposit
    const serialized = serializeTransaction(tx)
    const transaction = parseTransaction(serialized)
    expect(transaction).toEqual(tx)
  })

  test('args: mint', () => {
    const tx = {
      ...baseTransaction,
      mint: 69420n,
    } as const satisfies TransactionSerializableDeposit
    const serialized = serializeTransaction(tx)
    const transaction = parseTransaction(serialized)
    expect(transaction).toEqual(tx)
  })

  test('args: to', () => {
    const tx = {
      ...baseTransaction,
      to: '0xaabbccddeeff00112233445566778899aabbccdd',
    } as const satisfies TransactionSerializableDeposit
    const serialized = serializeTransaction(tx)
    const transaction = parseTransaction(serialized)
    expect(transaction).toEqual(tx)
  })

  test('args: value', () => {
    const tx = {
      ...baseTransaction,
      value: 69420n,
    } as const satisfies TransactionSerializableDeposit
    const serialized = serializeTransaction(tx)
    const transaction = parseTransaction(serialized)
    expect(transaction).toEqual(tx)
  })

  test('error: invalid rlp', () => {
    expect(() =>
      parseTransaction(
        '0x7ef83aa018040f35752170c3339ddcd850f185c9cc46bdef4d6e1f2ab323f4d3d710431994977f82a600a1414e583f7f13623f1ac5d58b1c0b80808080',
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [InvalidSerializedTransactionError: Invalid serialized transaction of type "deposit" was provided.

      Serialized Transaction: "0x7ef83aa018040f35752170c3339ddcd850f185c9cc46bdef4d6e1f2ab323f4d3d710431994977f82a600a1414e583f7f13623f1ac5d58b1c0b80808080"
      Missing Attributes: isSystemTx, data

      Version: viem@x.y.z]
    `)
  })

  test('error: integer with a leading zero byte', () => {
    expect(() =>
      parseTransaction(
        `0x7e${toRlp([
          baseTransaction.sourceHash,
          baseTransaction.from,
          '0x', // to
          '0x0001', // mint
          '0x', // value
          toHex(21000), // gas
          '0x', // isSystemTx
          '0x', // data
        ]).slice(2)}`,
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [RlpNonCanonicalError: RLP payload is not canonically encoded: integer \`0x0001\` has a leading zero byte.

      Version: viem@x.y.z]
    `)
  })

  test('error: integer wider than 256 bits', () => {
    expect(() =>
      parseTransaction(
        `0x7e${toRlp([
          baseTransaction.sourceHash,
          baseTransaction.from,
          '0x', // to
          '0x', // mint
          toHex(2n ** 256n), // value
          toHex(21000), // gas
          '0x', // isSystemTx
          '0x', // data
        ]).slice(2)}`,
      ),
    ).toThrowErrorMatchingInlineSnapshot(`
      [IntegerOutOfRangeError: Number "115792089237316195423570985008687907853269984665640564039457584007913129639936" is not in safe 256-bit unsigned integer range (0 to 115792089237316195423570985008687907853269984665640564039457584007913129639935)

      Version: viem@x.y.z]
    `)
  })
})

describe('postExec', () => {
  test('default', () => {
    // The payload is `[1, 16, [[1, 42]]]`: a refund of 42 gas to the
    // transaction at index 1 of block 16.
    const serialized = serializeTransaction({
      data: '0xc60110c3c2012a',
      type: 'postExec',
    })

    expect(serialized).toMatchInlineSnapshot(`"0x7dc60110c3c2012a"`)
    expect(parseTransaction(serialized)).toMatchInlineSnapshot(`
      {
        "data": "0xc60110c3c2012a",
        "type": "postExec",
      }
    `)
  })

  test('error: empty payload', () => {
    expect(() => parseTransaction('0x7d')).toThrowErrorMatchingInlineSnapshot(`
      [InvalidSerializedTransactionError: Invalid serialized transaction of type "postExec" was provided.

      Serialized Transaction: "0x7d"
      Missing Attributes: data

      Version: viem@x.y.z]
    `)
  })
})

describe('eip1559', () => {
  test('default', async () => {
    const transaction = {
      to: accounts[0].address,
      chainId: 1,
      nonce: 69,
      maxFeePerGas: parseGwei('2'),
      maxPriorityFeePerGas: parseGwei('2'),
      type: 'eip1559',
      value: parseEther('1'),
    } as const

    const serialized = serializeTransaction(transaction)
    expect(parseTransaction(serialized)).toEqual(transaction)
  })
})

import { describe, expect, test } from 'vitest'

import { TxEnvelopePostExec } from 'viem/op-stack'

// The payload is `[1, 16, [[1, 42]]]`: a refund of 42 gas to the transaction
// at index 1 of block 16.
const envelope = {
  data: '0xc60110c3c2012a',
  type: 'postExec',
} as const satisfies TxEnvelopePostExec.TxEnvelopePostExec

test('serialize: appends the payload to the type byte', () => {
  expect(TxEnvelopePostExec.serialize(envelope)).toMatchInlineSnapshot(
    `"0x7dc60110c3c2012a"`,
  )
})

test('deserialize', () => {
  expect(TxEnvelopePostExec.deserialize(TxEnvelopePostExec.serialize(envelope)))
    .toMatchInlineSnapshot(`
    {
      "data": "0xc60110c3c2012a",
      "type": "postExec",
    }
  `)
})

test('is', () => {
  expect([
    TxEnvelopePostExec.is(null),
    TxEnvelopePostExec.is({ type: 'deposit' }),
    TxEnvelopePostExec.is({ data: envelope.data }),
    TxEnvelopePostExec.is(envelope),
  ]).toMatchInlineSnapshot(`
    [
      false,
      false,
      false,
      true,
    ]
  `)
})

describe('errors', () => {
  test('empty payload', () => {
    expect(() => TxEnvelopePostExec.serialize({ data: '0x', type: 'postExec' }))
      .toThrowErrorMatchingInlineSnapshot(`
      [TxEnvelopePostExec.EmptyDataError: Post-exec transaction payload must not be empty.

      Version: viem@x.x.x]
    `)
  })

  test('invalid payload', () => {
    expect(() => TxEnvelopePostExec.assert({ data: '0xzz', type: 'postExec' }))
      .toThrowErrorMatchingInlineSnapshot(`
      [Hex.InvalidHexValueError: Value \`0xzz\` is an invalid hex value.

      Hex values must start with \`"0x"\` and contain only hexadecimal characters (0-9, a-f, A-F).]
    `)
  })

  test('invalid serialized type', () => {
    expect(() =>
      TxEnvelopePostExec.deserialize('0x7ec0' as TxEnvelopePostExec.Serialized),
    ).toThrowErrorMatchingInlineSnapshot(`
      [TxEnvelopePostExec.InvalidSerializedError: Invalid serialized OP Stack post-exec transaction.

      Serialized Transaction: "0x7ec0"

      Version: viem@x.x.x]
    `)
  })

  test('empty serialized payload', () => {
    expect(() => TxEnvelopePostExec.deserialize('0x7d'))
      .toThrowErrorMatchingInlineSnapshot(`
      [TxEnvelopePostExec.InvalidSerializedError: Invalid serialized OP Stack post-exec transaction.

      Serialized Transaction: "0x7d"

      Version: viem@x.x.x]
    `)
  })
})

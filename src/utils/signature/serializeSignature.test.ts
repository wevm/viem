import { expect, test } from 'vitest'

import { toHex } from '../encoding/toHex.js'

import { serializeSignature } from './serializeSignature.js'

test('default', () => {
  expect(
    serializeSignature({
      r: toHex(
        49782753348462494199823712700004552394425719014458918871452329774910450607807n,
      ),
      s: toHex(
        33726695977844476214676913201140481102225469284307016937915595756355928419768n,
      ),
      yParity: 1,
    }),
  ).toMatchInlineSnapshot(
    '"0x6e100a352ec6ad1b70802290e18aeed190704973570f3b8ed42cb9808e2ea6bf4a90a229a244495b41890987806fcbd2d5d23fc0dbe5f5256c2613c039d76db81c"',
  )

  expect(
    serializeSignature({
      r: toHex(
        49782753348462494199823712700004552394425719014458918871452329774910450607807n,
      ),
      s: toHex(
        33726695977844476214676913201140481102225469284307016937915595756355928419768n,
      ),
      yParity: 0,
    }),
  ).toMatchInlineSnapshot(
    '"0x6e100a352ec6ad1b70802290e18aeed190704973570f3b8ed42cb9808e2ea6bf4a90a229a244495b41890987806fcbd2d5d23fc0dbe5f5256c2613c039d76db81b"',
  )

  expect(
    serializeSignature({
      r: toHex(
        49782753348462494199823712700004552394425719014458918871452329774910450607807n,
      ),
      s: toHex(
        33726695977844476214676913201140481102225469284307016937915595756355928419768n,
      ),
      v: 27n,
    }),
  ).toMatchInlineSnapshot(
    '"0x6e100a352ec6ad1b70802290e18aeed190704973570f3b8ed42cb9808e2ea6bf4a90a229a244495b41890987806fcbd2d5d23fc0dbe5f5256c2613c039d76db81b"',
  )

  expect(
    serializeSignature({
      r: toHex(
        49782753348462494199823712700004552394425719014458918871452329774910450607807n,
      ),
      s: toHex(
        33726695977844476214676913201140481102225469284307016937915595756355928419768n,
      ),
      v: 28n,
    }),
  ).toMatchInlineSnapshot(
    '"0x6e100a352ec6ad1b70802290e18aeed190704973570f3b8ed42cb9808e2ea6bf4a90a229a244495b41890987806fcbd2d5d23fc0dbe5f5256c2613c039d76db81c"',
  )

  expect(
    serializeSignature({
      r: toHex(
        49782753348462494199823712700004552394425719014458918871452329774910450607807n,
      ),
      s: toHex(
        33726695977844476214676913201140481102225469284307016937915595756355928419768n,
      ),
      v: 35n,
    }),
  ).toMatchInlineSnapshot(
    '"0x6e100a352ec6ad1b70802290e18aeed190704973570f3b8ed42cb9808e2ea6bf4a90a229a244495b41890987806fcbd2d5d23fc0dbe5f5256c2613c039d76db81b"',
  )
})

test('args: to (bytes)', () => {
  expect(
    serializeSignature({
      r: toHex(
        49782753348462494199823712700004552394425719014458918871452329774910450607807n,
      ),
      s: toHex(
        33726695977844476214676913201140481102225469284307016937915595756355928419768n,
      ),
      yParity: 1,
      to: 'bytes',
    }),
  ).toMatchInlineSnapshot(
    `
    Uint8Array [
      110,
      16,
      10,
      53,
      46,
      198,
      173,
      27,
      112,
      128,
      34,
      144,
      225,
      138,
      238,
      209,
      144,
      112,
      73,
      115,
      87,
      15,
      59,
      142,
      212,
      44,
      185,
      128,
      142,
      46,
      166,
      191,
      74,
      144,
      162,
      41,
      162,
      68,
      73,
      91,
      65,
      137,
      9,
      135,
      128,
      111,
      203,
      210,
      213,
      210,
      63,
      192,
      219,
      229,
      245,
      37,
      108,
      38,
      19,
      192,
      57,
      215,
      109,
      184,
      28,
    ]
  `,
  )
})

test('behavior: scalars at the edges of the valid range', () => {
  expect(
    serializeSignature({
      r: '0x0000000000000000000000000000000000000000000000000000000000000001',
      s: '0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364140',
      yParity: 0,
    }),
  ).toMatchInlineSnapshot(
    `"0x0000000000000000000000000000000000000000000000000000000000000001fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd03641401b"`,
  )
})

test('error: scalar out of range', () => {
  expect(() =>
    serializeSignature({
      r: '0x0000000000000000000000000000000000000000000000000000000000000000',
      s: '0x0000000000000000000000000000000000000000000000000000000000000001',
      yParity: 0,
    }),
  ).toThrowErrorMatchingInlineSnapshot(
    `[Error: expected valid r: 1 <= n < 115792089237316195423570985008687907852837564279074904382605163141518161494337, got 0]`,
  )
  expect(() =>
    serializeSignature({
      r: '0x0000000000000000000000000000000000000000000000000000000000000001',
      s: '0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141',
      yParity: 0,
    }),
  ).toThrowErrorMatchingInlineSnapshot(
    `[Error: expected valid s: 1 <= n < 115792089237316195423570985008687907852837564279074904382605163141518161494337, got 115792089237316195423570985008687907852837564279074904382605163141518161494337]`,
  )
})

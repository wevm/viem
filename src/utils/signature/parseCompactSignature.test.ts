import { expect, test } from 'vitest'

import { parseCompactSignature } from './parseCompactSignature.js'

test('default', () => {
  expect(
    parseCompactSignature(
      '0x68a020a209d3d56c46f38cc50a33f704f4a9a10a59377f8dd762ac66910e9b907e865ad05c4035ab5792787d4a0297a43617ae897930a6fe4d822b8faea52064',
    ),
  ).toMatchInlineSnapshot(
    `
    {
      "r": "0x68a020a209d3d56c46f38cc50a33f704f4a9a10a59377f8dd762ac66910e9b90",
      "yParityAndS": "0x7e865ad05c4035ab5792787d4a0297a43617ae897930a6fe4d822b8faea52064",
    }
  `,
  )

  expect(
    parseCompactSignature(
      '0x9328da16089fcba9bececa81663203989f2df5fe1faa6291a45381c81bd17f76939c6d6b623b42da56557e5e734a43dc83345ddfadec52cbe24d0cc64f550793',
    ),
  ).toMatchInlineSnapshot(
    `
    {
      "r": "0x9328da16089fcba9bececa81663203989f2df5fe1faa6291a45381c81bd17f76",
      "yParityAndS": "0x939c6d6b623b42da56557e5e734a43dc83345ddfadec52cbe24d0cc64f550793",
    }
  `,
  )
})

test('behavior: scalars at the edges of the valid range', () => {
  expect(
    parseCompactSignature(
      '0x0000000000000000000000000000000000000000000000000000000000000001fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364140',
    ),
  ).toMatchInlineSnapshot(`
    {
      "r": "0x0000000000000000000000000000000000000000000000000000000000000001",
      "yParityAndS": "0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364140",
    }
  `)
})

test('error: scalar out of range', () => {
  expect(() =>
    parseCompactSignature(
      '0x00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001',
    ),
  ).toThrowErrorMatchingInlineSnapshot(
    `[Error: expected valid r: 1 <= n < 115792089237316195423570985008687907852837564279074904382605163141518161494337, got 0]`,
  )
  expect(() =>
    parseCompactSignature(
      '0x0000000000000000000000000000000000000000000000000000000000000001fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141',
    ),
  ).toThrowErrorMatchingInlineSnapshot(
    `[Error: expected valid s: 1 <= n < 115792089237316195423570985008687907852837564279074904382605163141518161494337, got 115792089237316195423570985008687907852837564279074904382605163141518161494337]`,
  )
})

test('error: malformed signature', () => {
  expect(() =>
    parseCompactSignature('0x1234'),
  ).toThrowErrorMatchingInlineSnapshot(
    `[Error: compactSignature of length 64 expected, got 2]`,
  )
  expect(() =>
    parseCompactSignature('0x123'),
  ).toThrowErrorMatchingInlineSnapshot(
    `[Error: compactSignature must be hex string or Uint8Array, got "123"]`,
  )
  expect(() =>
    parseCompactSignature('0xzz'),
  ).toThrowErrorMatchingInlineSnapshot(
    `[Error: compactSignature must be hex string or Uint8Array, got "zz"]`,
  )
})

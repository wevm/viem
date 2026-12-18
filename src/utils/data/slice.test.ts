import { type Hex, SliceOffsetOutOfBoundsError } from 'viem'
import { expect, test } from 'vitest'

import { slice, sliceBytes, sliceHex } from './slice.js'

test('hex', () => {
  expect(sliceHex('0x')).toMatchInlineSnapshot('"0x"')
  expect(sliceHex('0x0123456789')).toMatchInlineSnapshot('"0x0123456789"')

  expect(sliceHex('0x', 0)).toMatchInlineSnapshot('"0x"')
  expect(sliceHex('0x0123456789', 0, 4)).toMatchInlineSnapshot('"0x01234567"')
  expect(sliceHex('0x0123456789', 1, 4)).toMatchInlineSnapshot('"0x234567"')
  expect(sliceHex('0x0123456789', 2, 5)).toMatchInlineSnapshot('"0x456789"')
  expect(sliceHex('0x0123456789', 2)).toMatchInlineSnapshot('"0x456789"')
  expect(slice('0x0123456789', 2)).toMatchInlineSnapshot('"0x456789"')
  expect(
    slice(
      '0x0000000000000000000000000000000000000000000000000000000000010f2c000000000000000000000000000000000000000000000000000000000000a45500000000000000000000000000000000000000000000000000000000190f1b44',
      33,
      65,
    ),
  ).toBe('0x0000000000000000000000000000000000000000000000000000000000a45500')

  expect(sliceHex('0x0123456789', -1)).toMatchInlineSnapshot('"0x89"')
  expect(sliceHex('0x0123456789', -3, -1)).toMatchInlineSnapshot('"0x4567"')
  expect(sliceHex('0x0123456789', -5)).toMatchInlineSnapshot('"0x0123456789"')
  expect(slice('0x0123456789', -5)).toMatchInlineSnapshot('"0x0123456789"')

  expect(sliceHex('0x0123456789', 0, 10)).toMatchInlineSnapshot(
    '"0x0123456789"',
  )
  expect(sliceHex('0x0123456789', -10)).toMatchInlineSnapshot('"0x0123456789"')

  expect(() => sliceHex('0x0123456789', 5)).toThrowErrorMatchingInlineSnapshot(
    `
    [SliceOffsetOutOfBoundsError: Slice starting at offset "5" is out-of-bounds (size: 5).

    Version: viem@x.y.z]
  `,
  )

  expect(() =>
    sliceHex('0x0123456789', 0, 6, { strict: true }),
  ).toThrowErrorMatchingInlineSnapshot(
    `
    [SliceOffsetOutOfBoundsError: Slice ending at offset "6" is out-of-bounds (size: 5).

    Version: viem@x.y.z]
  `,
  )
  expect(() =>
    sliceHex('0x0123456789', 0, 10, { strict: true }),
  ).toThrowErrorMatchingInlineSnapshot(
    `
    [SliceOffsetOutOfBoundsError: Slice ending at offset "10" is out-of-bounds (size: 5).

    Version: viem@x.y.z]
  `,
  )
})

test('bytes', () => {
  expect(sliceBytes(new Uint8Array([]))).toMatchInlineSnapshot('Uint8Array []')
  expect(
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])),
  ).toMatchInlineSnapshot(`
    Uint8Array [
      0,
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
    ]
  `)

  expect(sliceBytes(new Uint8Array([]), 0)).toMatchInlineSnapshot(
    'Uint8Array []',
  )
  expect(
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), 0, 4),
  ).toMatchInlineSnapshot(`
    Uint8Array [
      0,
      1,
      2,
      3,
    ]
  `)
  expect(
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), 2, 8),
  ).toMatchInlineSnapshot(`
      Uint8Array [
        2,
        3,
        4,
        5,
        6,
        7,
      ]
    `)
  expect(
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), 5, 9),
  ).toMatchInlineSnapshot(`
      Uint8Array [
        5,
        6,
        7,
        8,
      ]
    `)
  expect(
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), 2),
  ).toMatchInlineSnapshot(`
    Uint8Array [
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
    ]
  `)
  expect(
    slice(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), 2),
  ).toMatchInlineSnapshot(`
    Uint8Array [
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
    ]
  `)

  expect(
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), -1),
  ).toMatchInlineSnapshot(`
    Uint8Array [
      9,
    ]
  `)
  expect(
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), -3, -1),
  ).toMatchInlineSnapshot(`
    Uint8Array [
      7,
      8,
    ]
  `)
  expect(
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), -8),
  ).toMatchInlineSnapshot(`
      Uint8Array [
        2,
        3,
        4,
        5,
        6,
        7,
        8,
        9,
      ]
    `)
  expect(
    slice(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), -8),
  ).toMatchInlineSnapshot(`
      Uint8Array [
        2,
        3,
        4,
        5,
        6,
        7,
        8,
        9,
      ]
    `)

  expect(
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), 0, 10),
  ).toMatchInlineSnapshot(`
    Uint8Array [
      0,
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
    ]
  `)
  expect(
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), -10),
  ).toMatchInlineSnapshot(`
    Uint8Array [
      0,
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
    ]
  `)

  expect(() =>
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), 10),
  ).toThrowErrorMatchingInlineSnapshot(
    `
    [SliceOffsetOutOfBoundsError: Slice starting at offset "10" is out-of-bounds (size: 10).

    Version: viem@x.y.z]
  `,
  )

  expect(() =>
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), 0, 11, {
      strict: true,
    }),
  ).toThrowErrorMatchingInlineSnapshot(
    `
    [SliceOffsetOutOfBoundsError: Slice ending at offset "11" is out-of-bounds (size: 10).

    Version: viem@x.y.z]
  `,
  )
  expect(() =>
    sliceBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), 5, 15, {
      strict: true,
    }),
  ).toThrowErrorMatchingInlineSnapshot(
    `
    [SliceOffsetOutOfBoundsError: Slice ending at offset "15" is out-of-bounds (size: 5).

    Version: viem@x.y.z]
  `,
  )
})

test.each(['0x1234' as const, new Uint8Array([0x12, 0x34])])(
  'checks the strict end offset when start is omitted for %s',
  (value) => {
    expect(slice(value, undefined, 2, { strict: true })).toEqual(value)
    expect(slice(value, undefined, -1, { strict: true })).toEqual(
      slice(value, 0, 1),
    )
    expect(slice(value, undefined, 3)).toEqual(value)

    expect(() => slice(value, undefined, 3, { strict: true })).toThrow(
      SliceOffsetOutOfBoundsError,
    )
  },
)

test('hex: input without a 0x prefix', () => {
  expect([
    sliceHex('a4e12a45' as Hex, 1, 3),
    sliceHex('a40x12' as Hex, 1),
  ]).toMatchInlineSnapshot(`
    [
      "0xe12a",
      "0x12",
    ]
  `)
})

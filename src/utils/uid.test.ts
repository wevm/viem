import { expect, test } from 'vitest'

import { uid } from './uid.js'

test('default', () => {
  expect(/^[0-9a-f]{11}$/.test(uid())).toMatchInlineSnapshot('true')
})

test('behavior: returns a value of the requested length', () => {
  expect(
    [1, 3, 11, 64, 96, 512, 513, 1_000].map((length) => uid(length).length),
  ).toMatchInlineSnapshot(`
    [
      1,
      3,
      11,
      64,
      96,
      512,
      513,
      1000,
    ]
  `)
})

test('behavior: consecutive values do not overlap', () => {
  const ids = Array.from({ length: 2_000 }, () => uid(96))

  const overlapping = ids.filter(
    (id, i) => i > 0 && id.slice(0, 95) === ids[i - 1]!.slice(1),
  )

  expect(overlapping.length).toMatchInlineSnapshot(`0`)
})

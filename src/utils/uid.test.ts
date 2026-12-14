import { expect, test } from 'vitest'

import { uid } from './uid.js'

test('default', () => {
  expect(uid()).toHaveLength(11)
})

test('behavior: returns a value of the requested length', () => {
  for (const length of [1, 3, 11, 64, 96, 512, 1_000])
    expect(uid(length)).toHaveLength(length)
})

test('behavior: consecutive values do not overlap', () => {
  for (let i = 0; i < 2_000; i++) {
    const id = uid(96)
    const next = uid(96)
    expect(next).not.toBe(id)
    expect(next.slice(0, 95)).not.toBe(id.slice(1))
  }
})

test('behavior: values are distinct', () => {
  const ids = new Set<string>()
  for (let i = 0; i < 5_000; i++) ids.add(uid())
  expect(ids.size).toBe(5_000)
})

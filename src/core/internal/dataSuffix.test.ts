import { expect, test } from 'vitest'

import * as dataSuffix from './dataSuffix.js'

test('append', () => {
  expect([
    dataSuffix.append('0x1249c58b', '0x1234'),
    dataSuffix.append('0x1249c58b', '0xabc'),
    dataSuffix.append('0x1249c58b', { value: '0xabc' }),
    dataSuffix.append(undefined, '0xabc'),
    dataSuffix.append('0x1249c58b', undefined),
    dataSuffix.append(undefined, undefined),
  ]).toMatchInlineSnapshot(`
    [
      "0x1249c58b1234",
      "0x1249c58b0abc",
      "0x1249c58b0abc",
      "0x0abc",
      "0x1249c58b",
      undefined,
    ]
  `)
})

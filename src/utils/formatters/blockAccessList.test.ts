import { expect, test } from 'vitest'

import type { RpcBlockAccessList } from '../../types/rpc.js'
import { formatBlockAccessList } from './blockAccessList.js'

test('default', () => {
  expect(
    formatBlockAccessList([
      {
        address: '0x00000000000000000000000000000000deadbeef',
        storageChanges: [
          {
            key: '0x0000000000000000000000000000000000000000000000000000000000000001',
            changes: [
              {
                index: '0x0',
                value:
                  '0x0000000000000000000000000000000000000000000000000000000000000000',
              },
              {
                index: '0x1',
                value:
                  '0x0000000000000000000000000000000000000000000000000000000000000100',
              },
            ],
          },
        ],
        storageReads: [
          '0x0000000000000000000000000000000000000000000000000000000000000002',
        ],
        balanceChanges: [{ index: '0x1', value: '0x56bc75e2d63100000' }],
        nonceChanges: [{ index: '0x1', value: '0x1' }],
        codeChanges: [{ index: '0x2', code: '0x6001600155' }],
      },
    ]),
  ).toMatchInlineSnapshot(`
    [
      {
        "address": "0x00000000000000000000000000000000deadbeef",
        "balanceChanges": [
          {
            "index": 1,
            "value": 100000000000000000000n,
          },
        ],
        "codeChanges": [
          {
            "code": "0x6001600155",
            "index": 2,
          },
        ],
        "nonceChanges": [
          {
            "index": 1,
            "value": 1,
          },
        ],
        "storageChanges": [
          {
            "changes": [
              {
                "index": 0,
                "value": "0x0000000000000000000000000000000000000000000000000000000000000000",
              },
              {
                "index": 1,
                "value": "0x0000000000000000000000000000000000000000000000000000000000000100",
              },
            ],
            "key": "0x0000000000000000000000000000000000000000000000000000000000000001",
          },
        ],
        "storageReads": [
          "0x0000000000000000000000000000000000000000000000000000000000000002",
        ],
      },
    ]
  `)
})

test('behavior: storage values are not converted', () => {
  const [account] = formatBlockAccessList([
    {
      address: '0x00000000000000000000000000000000deadbeef',
      storageChanges: [
        {
          key: '0x0000000000000000000000000000000000000000000000000000000000000000',
          changes: [
            {
              index: '0x1',
              value:
                '0x00000000000000000000000000000000000000000000000000000000000000ff',
            },
          ],
        },
      ],
      storageReads: [],
      balanceChanges: [],
      nonceChanges: [],
      codeChanges: [],
    },
  ])
  expect(account!.storageChanges[0]!.changes[0]!.value).toBe(
    '0x00000000000000000000000000000000000000000000000000000000000000ff',
  )
})

test('behavior: null change lists are normalized to empty arrays', () => {
  expect(
    formatBlockAccessList([
      {
        address: '0x00000000000000000000000000000000deadbeef',
        storageChanges: null,
        storageReads: null,
        balanceChanges: null,
        nonceChanges: null,
        codeChanges: null,
      } as any,
    ]),
  ).toEqual([
    {
      address: '0x00000000000000000000000000000000deadbeef',
      storageChanges: [],
      storageReads: [],
      balanceChanges: [],
      nonceChanges: [],
      codeChanges: [],
    },
  ])
})

test('behavior: empty', () => {
  expect(formatBlockAccessList([])).toEqual([])
})

/**
 * Trimmed `eth_getBlockAccessList` response for Sepolia block
 * 12325690 (0xbc133a, 76 transactions).
 *
 * Covers block access index `0` (pre-execution system call), `1..n`
 * (transactions) and `n + 1` = `0x4d` (post-execution).
 */
const sepoliaBlockAccessList = [
  {
    address: '0x0000000000000000000000000000000000000001',
    storageChanges: [],
    storageReads: [],
    balanceChanges: [],
    nonceChanges: [],
    codeChanges: [],
  },
  {
    address: '0x00000961ef480eb55e80d19ad83579a64c007002',
    storageChanges: [],
    storageReads: [
      '0x0000000000000000000000000000000000000000000000000000000000000000',
      '0x0000000000000000000000000000000000000000000000000000000000000001',
    ],
    balanceChanges: [],
    nonceChanges: [],
    codeChanges: [],
  },
  {
    address: '0x0000f90827f1c53a10cb7a02335b175320002935',
    storageChanges: [
      {
        key: '0x0000000000000000000000000000000000000000000000000000000000001919',
        changes: [
          {
            index: '0x0',
            value:
              '0x4f6df5023996dd731df6e2b788e6daabedc31b129f5177f007def728a0456ba3',
          },
        ],
      },
    ],
    storageReads: [],
    balanceChanges: [],
    nonceChanges: [],
    codeChanges: [],
  },
  {
    address: '0x001c124488545022f32c963cafa2cef7fcb2796f',
    storageChanges: [],
    storageReads: [],
    balanceChanges: [
      {
        index: '0x12',
        value: '0x1ebaf74c802804ff0',
      },
    ],
    nonceChanges: [
      {
        index: '0x12',
        value: '0x61657',
      },
    ],
    codeChanges: [],
  },
  {
    address: '0x3826539cbd8d68dcf119e80b994557b4278cec9f',
    storageChanges: [],
    storageReads: [],
    balanceChanges: [
      {
        index: '0x1',
        value: '0x545cf6bc503994b6d28',
      },
      {
        index: '0x2',
        value: '0x545cf6be04c84a34d28',
      },
      {
        index: '0x4d',
        value: '0x545cf7aee169585e587',
      },
    ],
    nonceChanges: [],
    codeChanges: [],
  },
] as const satisfies RpcBlockAccessList

test('behavior: block access indices 0, 1..n and n + 1', () => {
  const blockAccessList = formatBlockAccessList(sepoliaBlockAccessList)
  const indices = new Set(
    blockAccessList.flatMap((account) => [
      ...account.storageChanges.flatMap((slot) =>
        slot.changes.map((change) => change.index),
      ),
      ...account.balanceChanges.map((change) => change.index),
      ...account.nonceChanges.map((change) => change.index),
      ...account.codeChanges.map((change) => change.index),
    ]),
  )
  expect([...indices].sort((a, b) => a - b)).toEqual([0, 1, 2, 18, 77])
})

import { expect, test } from 'vitest'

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

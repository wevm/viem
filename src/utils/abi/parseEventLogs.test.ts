import type { Abi } from 'abitype'
import {
  encodeAbiParameters,
  encodeEventTopics,
  keccak256,
  parseAbi,
} from 'viem'
import { describe, expect, test } from 'vitest'

import { anvilMainnet } from '~test/anvil.js'
import { getLogs } from '../../actions/public/getLogs.js'
import type { Log } from '../../types/log.js'
import type { Hex } from '../../types/misc.js'
import type { RpcLog } from '../../types/rpc.js'
import { parseEventLogs } from './parseEventLogs.js'

const client = anvilMainnet.getClient()

const abi = [
  {
    name: 'Transfer',
    type: 'event',
    inputs: [
      {
        indexed: true,
        name: 'from',
        type: 'address',
      },
      {
        indexed: true,
        name: 'to',
        type: 'address',
      },
      {
        indexed: false,
        name: 'value',
        type: 'uint256',
      },
    ],
  },
  {
    type: 'event',
    name: 'Approval',
    inputs: [
      {
        indexed: true,
        name: 'owner',
        type: 'address',
      },
      {
        indexed: true,
        name: 'spender',
        type: 'address',
      },
      {
        indexed: false,
        name: 'value',
        type: 'uint256',
      },
    ],
  },
  {
    inputs: [
      {
        indexed: true,
        name: 'message',
        type: 'string',
      },
    ],
    name: 'Foo',
    type: 'event',
  },
] as const

const abi_unnamed = [
  {
    name: 'Transfer',
    type: 'event',
    inputs: [
      {
        indexed: true,
        type: 'address',
      },
      {
        indexed: true,
        type: 'address',
      },
      {
        indexed: false,
        type: 'uint256',
      },
    ],
  },
  {
    type: 'event',
    name: 'Approval',
    inputs: [
      {
        indexed: true,
        type: 'address',
      },
      {
        indexed: true,
        type: 'address',
      },
      {
        indexed: false,
        type: 'uint256',
      },
    ],
  },
  {
    inputs: [
      {
        indexed: true,
        type: 'string',
      },
    ],
    name: 'Foo',
    type: 'event',
  },
] as const

test('default', async () => {
  const logs = await getLogs(client, {
    fromBlock: anvilMainnet.forkBlockNumber - 5n,
    toBlock: anvilMainnet.forkBlockNumber,
  })

  const parsedLogs = parseEventLogs({
    abi,
    logs,
  })
  expect(parsedLogs.length).toBe(1626)
  expect(parsedLogs[0]).toMatchInlineSnapshot(`
    {
      "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      "args": {
        "from": "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
        "to": "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
        "value": 120434120394n,
      },
      "blockHash": "0xcefce01338b9da7553647cf3912ae562abaa0139fc7360f1ca279a609473ef3f",
      "blockNumber": 22263618n,
      "blockTimestamp": 1744590239n,
      "data": "0x0000000000000000000000000000000000000000000000000000001c0a6ed6ca",
      "eventName": "Transfer",
      "logIndex": 0,
      "removed": false,
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16",
        "0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f",
      ],
      "transactionHash": "0x5a85da72e82150fc8272f4baa637f0bb9e5b7159912650f2c11f45e7a2b6d1a5",
      "transactionIndex": 0,
    }
  `)
})

describe('args: args', () => {
  const baseLog = {
    address: '0x00000000000000000000000000000000000000aa',
    blockHash:
      '0x0000000000000000000000000000000000000000000000000000000000000001',
    blockNumber: 1n,
    logIndex: 0,
    removed: false,
    transactionHash:
      '0x0000000000000000000000000000000000000000000000000000000000000002',
    transactionIndex: 0,
  } as const

  const logs: Log[] = [
    {
      address: '0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357',
        '0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9',
      ],
      data: '0x000000000000000000000000000000000000000000000000003feb1f97bb0c57',
      blockHash:
        '0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b',
      blockNumber: 1n,
      transactionHash:
        '0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a',
      transactionIndex: 0,
      logIndex: 1,
      removed: false,
    },
    {
      address: '0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8',
      topics: [
        '0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925',
        '0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357',
        '0x00000000000000000000000040aa958dd87fc8305b97f2ba922cddca374bcd7f',
      ],
      data: '0xffffffffffffffffffffffffffffffffffffffffffffffffffc014e06844f3a8',
      blockHash:
        '0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b',
      blockNumber: 2n,
      transactionHash:
        '0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a',
      transactionIndex: 0,
      logIndex: 2,
      removed: false,
    },
    {
      address: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9',
        '0x000000000000000000000000f3de3c0d654fda23dad170f0f320a92172509127',
      ],
      data: '0x000000000000000000000000000000000000000000000000018197f25ac80581',
      blockHash:
        '0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b',
      blockNumber: 3n,
      transactionHash:
        '0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a',
      transactionIndex: 0,
      logIndex: 3,
      removed: false,
    },
    {
      address: '0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357',
        '0x000000000000000000000000f3de3c0d654fda23dad170f0f320a92172509127',
      ],
      data: '0x000000000000000000000000000000000000000000000000003feb1f97bb0c59',
      blockHash:
        '0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b',
      blockNumber: 1n,
      transactionHash:
        '0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a',
      transactionIndex: 0,
      logIndex: 4,
      removed: false,
    },
    {
      address: '0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8',
      topics: [
        '0x9f0b7f1630bdb7d474466e2dfef0fb9dff65f7a50eec83935b68f77d0808f08a',
        '0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8',
      ],
      data: '0x',
      blockHash:
        '0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b',
      blockNumber: 1n,
      transactionHash:
        '0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a',
      transactionIndex: 0,
      logIndex: 5,
      removed: false,
    },
  ]

  test('named: single arg', async () => {
    const parsedLogs = parseEventLogs({
      abi,
      logs,
      args: {
        from: '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357',
      },
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": {
            "from": "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "to": "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            "value": 17991444454902871n,
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c57",
          "eventName": "Transfer",
          "logIndex": 1,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": {
            "from": "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "to": "0xF3dE3C0d654FDa23daD170f0f320a92172509127",
            "value": 17991444454902873n,
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c59",
          "eventName": "Transfer",
          "logIndex": 4,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x000000000000000000000000f3de3c0d654fda23dad170f0f320a92172509127",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: single arg (array)', async () => {
    const parsedLogs = parseEventLogs({
      abi,
      logs,
      args: {
        from: [
          '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357',
          '0x2aeee741fa1e21120a21e57db9ee545428e683c9',
        ],
      },
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": {
            "from": "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "to": "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            "value": 17991444454902871n,
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c57",
          "eventName": "Transfer",
          "logIndex": 1,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
        {
          "address": "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
          "args": {
            "from": "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            "to": "0xF3dE3C0d654FDa23daD170f0f320a92172509127",
            "value": 108534933194540417n,
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 3n,
          "data": "0x000000000000000000000000000000000000000000000000018197f25ac80581",
          "eventName": "Transfer",
          "logIndex": 3,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
            "0x000000000000000000000000f3de3c0d654fda23dad170f0f320a92172509127",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": {
            "from": "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "to": "0xF3dE3C0d654FDa23daD170f0f320a92172509127",
            "value": 17991444454902873n,
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c59",
          "eventName": "Transfer",
          "logIndex": 4,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x000000000000000000000000f3de3c0d654fda23dad170f0f320a92172509127",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: multiple args', async () => {
    const parsedLogs = parseEventLogs({
      abi,
      logs,
      args: {
        from: '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357',
        to: '0x2aEEe741fa1e21120a21E57Db9ee545428E683C9',
      },
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": {
            "from": "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "to": "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            "value": 17991444454902871n,
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c57",
          "eventName": "Transfer",
          "logIndex": 1,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: multiple args (array)', async () => {
    const parsedLogs = parseEventLogs({
      abi,
      logs,
      args: {
        from: [
          '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357',
          '0x2aeee741fa1e21120a21e57db9ee545428e683c9',
        ],
        to: [
          '0x2aeee741fa1e21120a21e57db9ee545428e683c9',
          '0xf3de3c0d654fda23dad170f0f320a92172509127',
        ],
      },
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": {
            "from": "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "to": "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            "value": 17991444454902871n,
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c57",
          "eventName": "Transfer",
          "logIndex": 1,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
        {
          "address": "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
          "args": {
            "from": "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            "to": "0xF3dE3C0d654FDa23daD170f0f320a92172509127",
            "value": 108534933194540417n,
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 3n,
          "data": "0x000000000000000000000000000000000000000000000000018197f25ac80581",
          "eventName": "Transfer",
          "logIndex": 3,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
            "0x000000000000000000000000f3de3c0d654fda23dad170f0f320a92172509127",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": {
            "from": "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "to": "0xF3dE3C0d654FDa23daD170f0f320a92172509127",
            "value": 17991444454902873n,
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c59",
          "eventName": "Transfer",
          "logIndex": 4,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x000000000000000000000000f3de3c0d654fda23dad170f0f320a92172509127",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: nullish args', async () => {
    const parsedLogs = parseEventLogs({
      abi,
      logs,
      args: {
        owner: null,
        spender: '0x40aA958dd87FC8305b97f2BA922CDdCa374bcD7f',
        value: undefined,
      },
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": {
            "owner": "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "spender": "0x40aA958dd87FC8305b97f2BA922CDdCa374bcD7f",
            "value": 115792089237316195423570985008687907853269984665640564039457566016468674737064n,
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 2n,
          "data": "0xffffffffffffffffffffffffffffffffffffffffffffffffffc014e06844f3a8",
          "eventName": "Approval",
          "logIndex": 2,
          "removed": false,
          "topics": [
            "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x00000000000000000000000040aa958dd87fc8305b97f2ba922cddca374bcd7f",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: string type', async () => {
    const parsedLogs = parseEventLogs({
      abi,
      logs,
      args: {
        message: 'hello',
      },
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": {
            "message": "0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8",
          },
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Foo",
          "logIndex": 5,
          "removed": false,
          "topics": [
            "0x9f0b7f1630bdb7d474466e2dfef0fb9dff65f7a50eec83935b68f77d0808f08a",
            "0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: string type (hex-like value)', () => {
    const log = {
      ...logs[4]!,
      topics: [
        '0x9f0b7f1630bdb7d474466e2dfef0fb9dff65f7a50eec83935b68f77d0808f08a',
        '0x1e1424ab9612aff0e8fd41ee0d78f525ad6963610bd017d18f96d2a37cdf402a',
      ],
    } as const satisfies Log

    const parsedLogs = parseEventLogs({
      abi,
      logs: [log],
      args: {
        message: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
      },
    })

    expect(parsedLogs).toHaveLength(1)
  })

  test('named: non-indexed string', () => {
    const abi = [
      {
        type: 'event',
        name: 'Message',
        inputs: [
          { indexed: true, name: 'from', type: 'address' },
          { indexed: false, name: 'text', type: 'string' },
        ],
      },
    ] as const
    const topics = encodeEventTopics({
      abi,
      eventName: 'Message',
      args: { from: '0x0000000000000000000000000000000000000001' },
    })
    const data = encodeAbiParameters([{ type: 'string' }], ['hello'])
    const log = { ...baseLog, data, topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { text: 'hello' },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { text: 'goodbye' },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "from": "0x0000000000000000000000000000000000000001",
            "text": "hello",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000568656c6c6f000000000000000000000000000000000000000000000000000000",
          "eventName": "Message",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x811f7cff0a3374ff67cccc3726035d34ba70410e0256818a891e4d6acc01d88e",
            "0x0000000000000000000000000000000000000000000000000000000000000001",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: non-indexed bytes', () => {
    const abi = [
      {
        type: 'event',
        name: 'Payload',
        inputs: [{ indexed: false, name: 'data', type: 'bytes' }],
      },
    ] as const
    const topics = encodeEventTopics({ abi, eventName: 'Payload' })
    const data = encodeAbiParameters([{ type: 'bytes' }], ['0x1234'])
    const log = { ...baseLog, data, topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: '0x1234' },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: '0x5678' },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "data": "0x1234",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000021234000000000000000000000000000000000000000000000000000000000000",
          "eventName": "Payload",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0xeb97ac09dbc44f303d5741cdaeaaadf5fd56853b06160c5e4efdea3afdb50cf1",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: odd-length hex filters for indexed bytesN', () => {
    const abi = parseAbi(['event Keyed(bytes2 indexed key)'])
    const topics = encodeEventTopics({ abi, args: { key: '0xabc' } })
    const log = { ...baseLog, data: '0x', topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { key: ['0xdef', '0xABC'] },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { key: '0xabc0' },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "key": "0x0abc",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Keyed",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0xdff2050733d846898db4679e693f60197c05d6bd648ebc473d7485efb0dfc31b",
            "0x0abc000000000000000000000000000000000000000000000000000000000000",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: odd-length hex filters for non-indexed bytes and bytesN', () => {
    const abi = parseAbi(['event Payload(bytes data, bytes2 tag)'])
    const topics = encodeEventTopics({ abi })
    const data = encodeAbiParameters(abi[0].inputs, ['0xa', '0xbcd'])
    const log = { ...baseLog, data, topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: '0xa', tag: '0xbcd' },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: '0x000a' },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "data": "0x0a",
            "tag": "0x0bcd",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x00000000000000000000000000000000000000000000000000000000000000400bcd00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000010a00000000000000000000000000000000000000000000000000000000000000",
          "eventName": "Payload",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0xd86733e27643a2323a629bba5a87342e1d25738be0366a91f48a32151a5bfe1f",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: non-indexed bytes (mixed case)', () => {
    const abi = [
      {
        type: 'event',
        name: 'Payload',
        inputs: [{ indexed: false, name: 'data', type: 'bytes' }],
      },
    ] as const
    const topics = encodeEventTopics({ abi, eventName: 'Payload' })
    const data = encodeAbiParameters([{ type: 'bytes' }], ['0xabcd'])
    const log = { ...baseLog, data, topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: '0xABCD' },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: '0xab' },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "data": "0xabcd",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000002abcd000000000000000000000000000000000000000000000000000000000000",
          "eventName": "Payload",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0xeb97ac09dbc44f303d5741cdaeaaadf5fd56853b06160c5e4efdea3afdb50cf1",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: non-indexed bytes32 (mixed case)', () => {
    const abi = [
      {
        type: 'event',
        name: 'Payload',
        inputs: [{ indexed: false, name: 'data', type: 'bytes32' }],
      },
    ] as const
    const value = `0x${'ab'.repeat(32)}` as const
    const topics = encodeEventTopics({ abi, eventName: 'Payload' })
    const data = encodeAbiParameters([{ type: 'bytes32' }], [value])
    const log = { ...baseLog, data, topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: `0x${'AB'.repeat(32)}` },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: `0x${'cd'.repeat(32)}` },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "data": "0xabababababababababababababababababababababababababababababababab",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0xabababababababababababababababababababababababababababababababab",
          "eventName": "Payload",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x00195b2b63724134ae63adbdb9e96ca893375208928704e8d0274ad573199f22",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: indexed uint256 number matches bigint', () => {
    const abi = [
      {
        type: 'event',
        name: 'Transfer',
        inputs: [
          { indexed: true, name: 'from', type: 'address' },
          { indexed: true, name: 'to', type: 'address' },
          { indexed: true, name: 'tokenId', type: 'uint256' },
        ],
      },
    ]
    const topics = encodeEventTopics({
      abi,
      eventName: 'Transfer',
      args: {
        from: '0x0000000000000000000000000000000000000001',
        to: '0x0000000000000000000000000000000000000002',
        tokenId: 1n,
      },
    })
    const log = {
      ...baseLog,
      data: '0x',
      topics: topics as Log['topics'],
    } as Log

    const matchedBigInt = parseEventLogs({
      abi,
      logs: [log],
      eventName: 'Transfer',
      args: { tokenId: 1n },
    })
    const matchedNumber = parseEventLogs({
      abi,
      logs: [log],
      eventName: 'Transfer',
      args: { tokenId: 1 },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      eventName: 'Transfer',
      args: { tokenId: 2 },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matchedBigInt).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "from": "0x0000000000000000000000000000000000000001",
            "to": "0x0000000000000000000000000000000000000002",
            "tokenId": 1n,
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Transfer",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000000000000000000000000000000000000000000001",
            "0x0000000000000000000000000000000000000000000000000000000000000002",
            "0x0000000000000000000000000000000000000000000000000000000000000001",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
    expect(matchedNumber).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "from": "0x0000000000000000000000000000000000000001",
            "to": "0x0000000000000000000000000000000000000002",
            "tokenId": 1n,
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Transfer",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000000000000000000000000000000000000000000001",
            "0x0000000000000000000000000000000000000000000000000000000000000002",
            "0x0000000000000000000000000000000000000000000000000000000000000001",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: non-indexed uint256 number matches bigint', () => {
    const abi = [
      {
        type: 'event',
        name: 'Value',
        inputs: [{ indexed: false, name: 'value', type: 'uint256' }],
      },
    ]
    const topics = encodeEventTopics({ abi, eventName: 'Value' })
    const data = encodeAbiParameters([{ type: 'uint256' }], [42n])
    const log = { ...baseLog, data, topics: topics as Log['topics'] } as Log

    const matchedBigInt = parseEventLogs({
      abi,
      logs: [log],
      eventName: 'Value',
      args: { value: 42n },
    })
    const matchedNumber = parseEventLogs({
      abi,
      logs: [log],
      eventName: 'Value',
      args: { value: 42 },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      eventName: 'Value',
      args: { value: 41 },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matchedBigInt).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "value": 42n,
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000000000000000002a",
          "eventName": "Value",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x2a27502c345a4cd966daa061d5537f54cd60d2d20b73680b3bf195c91e806a4b",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
    expect(matchedNumber).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "value": 42n,
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000000000000000002a",
          "eventName": "Value",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x2a27502c345a4cd966daa061d5537f54cd60d2d20b73680b3bf195c91e806a4b",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: non-indexed int8 bigint matches number', () => {
    const abi = [
      {
        type: 'event',
        name: 'Value',
        inputs: [{ indexed: false, name: 'value', type: 'int8' }],
      },
    ]
    const topics = encodeEventTopics({ abi, eventName: 'Value' })
    const data = encodeAbiParameters([{ type: 'int8' }], [-1])
    const log = { ...baseLog, data, topics: topics as Log['topics'] } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      eventName: 'Value',
      args: { value: -1n },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      eventName: 'Value',
      args: { value: -2n },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "value": -1,
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
          "eventName": "Value",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x113b26f4bc19fc026bcd5e57bfbd682edd28b5cf5177e1f6b4dcdc8ba8c52978",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('unnamed: non-indexed string', () => {
    const abi = [
      {
        type: 'event',
        name: 'Message',
        inputs: [
          { indexed: true, type: 'address' },
          { indexed: false, type: 'string' },
        ],
      },
    ] as const
    const topics = encodeEventTopics({
      abi,
      eventName: 'Message',
      args: ['0x0000000000000000000000000000000000000001'],
    })
    const data = encodeAbiParameters([{ type: 'string' }], ['hello'])
    const log = { ...baseLog, data, topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: ['0x0000000000000000000000000000000000000001', 'hello'],
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: [null, 'goodbye'],
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": [
            "0x0000000000000000000000000000000000000001",
            "hello",
          ],
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000568656c6c6f000000000000000000000000000000000000000000000000000000",
          "eventName": "Message",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x811f7cff0a3374ff67cccc3726035d34ba70410e0256818a891e4d6acc01d88e",
            "0x0000000000000000000000000000000000000000000000000000000000000001",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: empty non-indexed string', () => {
    const abi = [
      {
        type: 'event',
        name: 'Message',
        inputs: [{ indexed: false, name: 'text', type: 'string' }],
      },
    ] as const
    const topics = encodeEventTopics({ abi, eventName: 'Message' })
    const data = encodeAbiParameters([{ type: 'string' }], [''])
    const log = { ...baseLog, data, topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { text: '' },
    })

    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "text": "",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000000",
          "eventName": "Message",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x51a7f65c6325882f237d4aeb43228179cfad48b868511d508e24b4437a819137",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: indexed bytes', () => {
    const abi = [
      {
        type: 'event',
        name: 'Foo',
        inputs: [{ indexed: true, name: 'data', type: 'bytes' }],
      },
    ] as const
    const topics = encodeEventTopics({
      abi,
      eventName: 'Foo',
      args: { data: '0x1234' },
    })
    const log = { ...baseLog, data: '0x', topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: '0x1234' },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: '0x5678' },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "data": "0x56570de287d73cd1cb6092bb8fdee6173974955fdef345ae579ee9f475ea7432",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Foo",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0xefc9afd358f1472682cf8cc82e1d3ae36be2538ed858a4a604119399d6f22b48",
            "0x56570de287d73cd1cb6092bb8fdee6173974955fdef345ae579ee9f475ea7432",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: indexed bytes32 (mixed case)', () => {
    const abi = [
      {
        type: 'event',
        name: 'Key',
        inputs: [{ indexed: true, name: 'key', type: 'bytes32' }],
      },
    ] as const
    const topics = encodeEventTopics({
      abi,
      eventName: 'Key',
      args: { key: `0x${'ab'.repeat(32)}` },
    })
    const log = { ...baseLog, data: '0x', topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { key: `0x${'AB'.repeat(32)}` },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { key: `0x${'cd'.repeat(32)}` },
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "key": "0xabababababababababababababababababababababababababababababababab",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Key",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x63477955f5c506226aa570ac3165ddb5e760fe0c871d3890ef7708e146a16742",
            "0xabababababababababababababababababababababababababababababababab",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('named: indexed string (uppercase topic hash)', () => {
    const abi = [
      {
        type: 'event',
        name: 'Tag',
        inputs: [{ indexed: true, name: 'label', type: 'string' }],
      },
    ] as const
    const [signature, hash] = encodeEventTopics({
      abi,
      eventName: 'Tag',
      args: { label: 'hello' },
    })
    const log = {
      ...baseLog,
      data: '0x',
      topics: [signature, `0x${(hash as Hex).slice(2).toUpperCase()}`],
    } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { label: 'hello' },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { label: 'world' },
    })

    expect(mismatched).toEqual([])
    expect(matched).toHaveLength(1)
  })

  test('named: indexed bytes (uppercase topic hash)', () => {
    const abi = [
      {
        type: 'event',
        name: 'Foo',
        inputs: [{ indexed: true, name: 'data', type: 'bytes' }],
      },
    ] as const
    const [signature, hash] = encodeEventTopics({
      abi,
      eventName: 'Foo',
      args: { data: '0x1234' },
    })
    const log = {
      ...baseLog,
      data: '0x',
      topics: [signature, `0x${(hash as Hex).slice(2).toUpperCase()}`],
    } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: '0x1234' },
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { data: '0x5678' },
    })

    expect(mismatched).toEqual([])
    expect(matched).toHaveLength(1)
  })

  // The indexed topics below were emitted by a solc 0.8.24 contract on a local
  // anvil devnet, so they exercise Solidity's own indexed encoding.
  describe('tuple and array args', () => {
    const abi = [
      {
        type: 'event',
        name: 'WithTuple',
        inputs: [
          {
            indexed: true,
            name: 'p',
            type: 'tuple',
            components: [
              { name: 'x', type: 'uint256' },
              { name: 'y', type: 'uint256' },
            ],
          },
          { indexed: false, name: 'n', type: 'uint256' },
        ],
      },
      {
        type: 'event',
        name: 'WithFixedArray',
        inputs: [
          { indexed: true, name: 'a', type: 'uint256[3]' },
          { indexed: false, name: 'n', type: 'uint256' },
        ],
      },
      {
        type: 'event',
        name: 'WithDynArray',
        inputs: [
          { indexed: true, name: 'a', type: 'uint256[]' },
          { indexed: false, name: 'n', type: 'uint256' },
        ],
      },
      {
        type: 'event',
        name: 'WithStringArray',
        inputs: [
          { indexed: true, name: 'a', type: 'string[2]' },
          { indexed: false, name: 'n', type: 'uint256' },
        ],
      },
      {
        type: 'event',
        name: 'WithNested',
        inputs: [
          {
            indexed: true,
            name: 'v',
            type: 'tuple',
            components: [
              { name: 'name', type: 'string' },
              { name: 'values', type: 'uint256[]' },
            ],
          },
          { indexed: false, name: 'n', type: 'uint256' },
        ],
      },
    ] as const

    const tupleLog = {
      ...baseLog,
      data: '0x0000000000000000000000000000000000000000000000000000000000000003',
      topics: [
        '0x332c8ece5564b4edc78944e662abca592063cfa2fcd22a710c3799420a244ab6',
        '0xe90b7bceb6e7df5418fb78d8ee546e97c83a08bbccc01a0644d599ccd2a7c2e0',
      ],
    } as Log

    test('named: indexed tuple', () => {
      const parse = (p: unknown) =>
        parseEventLogs({ abi: abi as Abi, logs: [tupleLog], args: { p } })

      expect(parse({ x: 1n, y: 3n })).toMatchInlineSnapshot(`[]`)
      expect(
        parse([
          { x: 9n, y: 9n },
          { x: 8n, y: 8n },
        ]),
      ).toMatchInlineSnapshot(`[]`)
      expect(parse(`0x${'ab'.repeat(32)}`)).toMatchInlineSnapshot(`[]`)

      const matched = parse({ x: 1n, y: 2n })
      expect(matched).toHaveLength(1)
      expect(matched[0]!.args).toEqual({
        p: '0xe90b7bceb6e7df5418fb78d8ee546e97c83a08bbccc01a0644d599ccd2a7c2e0',
        n: 3n,
      })
      // List of alternatives, and the precomputed topic hash.
      expect(
        parse([
          { x: 9n, y: 9n },
          { x: 1n, y: 2n },
        ]),
      ).toHaveLength(1)
      expect(
        parse(
          '0xE90B7BCEB6E7DF5418FB78D8EE546E97C83A08BBCCC01A0644D599CCD2A7C2E0',
        ),
      ).toHaveLength(1)
      // Uppercase topic hash in the log.
      expect(
        parseEventLogs({
          abi,
          logs: [
            {
              ...tupleLog,
              topics: [
                tupleLog.topics[0],
                `0x${tupleLog.topics[1]!.slice(2).toUpperCase()}`,
              ],
            } as Log,
          ],
          args: { p: { x: 1n, y: 2n } },
        }),
      ).toHaveLength(1)
    })

    test('named: indexed arrays', () => {
      const logs = [
        {
          ...baseLog,
          data: '0x0000000000000000000000000000000000000000000000000000000000000004',
          topics: [
            '0xf5f5d9ab41f4d51c805a2f491ea7255c192aa415bf245c84d58f9c354aff40b9',
            '0x6e0c627900b24bd432fe7b1f713f1b0744091a646a9fe4a65a18dfed21f2949c',
          ],
        },
        {
          ...baseLog,
          data: '0x0000000000000000000000000000000000000000000000000000000000000005',
          topics: [
            '0xb5f9247b5d0b615289edf1d86f205cea32575169af6d66ce43a62f5c6dffdb51',
            '0x24cd397636bedc6cf9b490d0edd57c769c19b367fb7d5c2344ae1ddc7d21c144',
          ],
        },
        {
          ...baseLog,
          data: '0x0000000000000000000000000000000000000000000000000000000000000006',
          topics: [
            '0x64480121b2ebeb7eb5266bb9720ad282ffd7a247cf1a69f9831bd2669512c3f5',
            '0xec503acd2f5b8395d778ead6068e4dff0b21beb8f55fc559e660857d57f0c112',
          ],
        },
      ] as Log[]
      const parse = (eventName: string, a: unknown) =>
        parseEventLogs({ abi: abi as Abi, logs, eventName, args: { a } })

      expect(parse('WithFixedArray', [1n, 2n, 3n])).toHaveLength(1)
      expect(parse('WithFixedArray', [1n, 2n, 4n])).toMatchInlineSnapshot(`[]`)
      expect(parse('WithDynArray', [7n, 8n])).toHaveLength(1)
      expect(parse('WithDynArray', [7n])).toMatchInlineSnapshot(`[]`)
      expect(parse('WithDynArray', [[7n], [7n, 8n]])).toHaveLength(1)
      // One-element alternatives are not the logged array.
      expect(parse('WithDynArray', [[7n], [8n]])).toMatchInlineSnapshot(`[]`)
      expect(parse('WithStringArray', ['alpha', 'beta'])).toHaveLength(1)
      expect(
        parse('WithStringArray', ['alpha', 'gamma']),
      ).toMatchInlineSnapshot(`[]`)
    })

    test('named: indexed multidimensional array', () => {
      const abi_2d = [
        {
          type: 'event',
          name: 'WithGrid',
          inputs: [{ indexed: true, name: 'g', type: 'uint256[2][2]' }],
        },
      ] as const
      const topic = (values: bigint[]) =>
        keccak256(
          encodeAbiParameters(
            values.map(() => ({ type: 'uint256' })),
            values,
          ),
        )
      const log = {
        ...baseLog,
        data: '0x',
        topics: [
          encodeEventTopics({ abi: abi_2d, eventName: 'WithGrid' })[0]!,
          topic([1n, 2n, 3n, 4n]),
        ],
      } as Log
      const parse = (g: unknown) =>
        parseEventLogs({ abi: abi_2d as Abi, logs: [log], args: { g } })

      expect(
        parse([
          [1n, 2n],
          [3n, 4n],
        ]),
      ).toHaveLength(1)
      expect(
        parse([
          [
            [9n, 9n],
            [9n, 9n],
          ],
          [
            [1n, 2n],
            [3n, 4n],
          ],
        ]),
      ).toHaveLength(1)
      // Two alternatives, neither of which is the logged value.
      expect(
        parse([
          [
            [1n, 2n],
            [9n, 9n],
          ],
          [
            [3n, 4n],
            [9n, 9n],
          ],
        ]),
      ).toMatchInlineSnapshot(`[]`)
    })

    test('named: indexed tuple with dynamic members', () => {
      const log = {
        ...baseLog,
        data: '0x0000000000000000000000000000000000000000000000000000000000000007',
        topics: [
          '0x574ccd50b68990052f543fd5a7541602e199365b8c52dcbca85f264c3b18779c',
          '0x14ab30742d986d60c0441aa53466741fcf9cdce0a1f8c4d30ff12b171d10dec3',
        ],
      } as Log

      const matched = parseEventLogs({
        abi,
        logs: [log],
        args: { v: { name: 'gm', values: [1n, 2n] } },
      })
      const mismatched = parseEventLogs({
        abi,
        logs: [log],
        args: { v: { name: 'gm', values: [1n, 3n] } },
      })

      expect(mismatched).toMatchInlineSnapshot(`[]`)
      expect(matched).toHaveLength(1)
      expect(matched[0]!.args).toEqual({
        v: '0x14ab30742d986d60c0441aa53466741fcf9cdce0a1f8c4d30ff12b171d10dec3',
        n: 7n,
      })
    })

    test('unnamed: indexed tuple', () => {
      const abi_unnamed = [
        {
          type: 'event',
          name: 'WithTuple',
          inputs: [
            {
              indexed: true,
              type: 'tuple',
              components: [{ type: 'uint256' }, { type: 'uint256' }],
            },
            { indexed: false, type: 'uint256' },
          ],
        },
      ] as const

      const matched = parseEventLogs({
        abi: abi_unnamed,
        logs: [tupleLog],
        args: [[1n, 2n]],
      })
      const mismatched = parseEventLogs({
        abi: abi_unnamed,
        logs: [tupleLog],
        args: [[1n, 3n]],
      })

      expect(mismatched).toMatchInlineSnapshot(`[]`)
      expect(matched).toHaveLength(1)
    })

    const abi_nonIndexed = [
      {
        type: 'event',
        name: 'NonIndexedTuple',
        inputs: [
          {
            indexed: false,
            name: 'p',
            type: 'tuple',
            components: [
              { name: 'x', type: 'uint256' },
              { name: 'y', type: 'uint256' },
            ],
          },
          { indexed: false, name: 'n', type: 'uint256' },
        ],
      },
      {
        type: 'event',
        name: 'NonIndexedArray',
        inputs: [
          { indexed: false, name: 'a', type: 'uint256[]' },
          { indexed: false, name: 'n', type: 'uint256' },
        ],
      },
    ] as const

    const nonIndexedLogs = [
      {
        ...baseLog,
        data: encodeAbiParameters(
          [
            {
              type: 'tuple',
              components: [{ type: 'uint256' }, { type: 'uint256' }],
            },
            { type: 'uint256' },
          ],
          [[1n, 2n], 3n],
        ),
        topics: encodeEventTopics({
          abi: abi_nonIndexed,
          eventName: 'NonIndexedTuple',
        }),
      },
      {
        ...baseLog,
        data: encodeAbiParameters(
          [{ type: 'uint256[]' }, { type: 'uint256' }],
          [[7n, 8n], 5n],
        ),
        topics: encodeEventTopics({
          abi: abi_nonIndexed,
          eventName: 'NonIndexedArray',
        }),
      },
    ] as Log[]

    const parseNonIndexed = (
      eventName: string,
      args: Record<string, unknown>,
    ) =>
      parseEventLogs({
        abi: abi_nonIndexed as Abi,
        logs: nonIndexedLogs,
        eventName,
        args,
      })

    test('named: non-indexed tuple', () => {
      expect(
        parseNonIndexed('NonIndexedTuple', { p: { x: 1n, y: 3n } }),
      ).toMatchInlineSnapshot(`[]`)

      const matched = parseNonIndexed('NonIndexedTuple', {
        p: { x: 1n, y: 2n },
      })
      expect(matched).toHaveLength(1)
      expect(matched[0]!.args).toEqual({ p: { x: 1n, y: 2n }, n: 3n })
      // Positional members, and number for uint256.
      expect(parseNonIndexed('NonIndexedTuple', { p: [1n, 2n] })).toHaveLength(
        1,
      )
      expect(
        parseNonIndexed('NonIndexedTuple', { p: { x: 1, y: 2 } }),
      ).toHaveLength(1)
      // List of alternatives.
      expect(
        parseNonIndexed('NonIndexedTuple', {
          p: [
            { x: 9n, y: 9n },
            { x: 1n, y: 2n },
          ],
        }),
      ).toHaveLength(1)
    })

    test('named: non-indexed array', () => {
      expect(
        parseNonIndexed('NonIndexedArray', { a: [7n] }),
      ).toMatchInlineSnapshot(`[]`)

      const matched = parseNonIndexed('NonIndexedArray', { a: [7n, 8n] })
      expect(matched).toHaveLength(1)
      expect(matched[0]!.args).toEqual({ a: [7n, 8n], n: 5n })
      // List of alternatives, one of which is the logged array.
      expect(
        parseNonIndexed('NonIndexedArray', { a: [[1n], [7n, 8n]] }),
      ).toHaveLength(1)
      expect(
        parseNonIndexed('NonIndexedArray', { a: [[1n], [2n]] }),
      ).toMatchInlineSnapshot(`[]`)
      expect(
        parseNonIndexed('NonIndexedArray', { a: [[7n], [8n]] }),
      ).toMatchInlineSnapshot(`[]`)
    })

    test('behavior: alternatives of the wrong shape do not match', () => {
      expect(
        parseNonIndexed('NonIndexedTuple', { p: [[1n], [2n]] }),
      ).toMatchInlineSnapshot(`[]`)

      const abi_strings = [
        {
          type: 'event',
          name: 'WithStrings',
          inputs: [
            {
              indexed: true,
              name: 'p',
              type: 'tuple',
              components: [
                { name: 'a', type: 'string' },
                { name: 'b', type: 'string' },
              ],
            },
          ],
        },
      ] as const
      const log = {
        ...baseLog,
        data: '0x',
        topics: [
          encodeEventTopics({ abi: abi_strings })[0],
          // ('a,b', 'c,d') encoded in place.
          keccak256(`0x612c62${'0'.repeat(58)}632c64${'0'.repeat(58)}`),
        ],
      } as Log
      const parse = (p: unknown) =>
        parseEventLogs({ abi: abi_strings as Abi, logs: [log], args: { p } })

      expect(parse(['a,b', 'c,d'])).toHaveLength(1)
      expect(
        parse([
          ['a', 'b'],
          ['c', 'd'],
        ]),
      ).toMatchInlineSnapshot(`[]`)

      // A partial tuple is not read as one with empty members.
      const emptyMemberLog = {
        ...log,
        // ('a', '') encoded in place.
        topics: [log.topics[0], keccak256(`0x61${'0'.repeat(62)}`)],
      } as Log
      const parseEmptyMember = (p: unknown) =>
        parseEventLogs({
          abi: abi_strings as Abi,
          logs: [emptyMemberLog],
          args: { p },
        })
      expect(parseEmptyMember(['a', ''])).toHaveLength(1)
      expect(parseEmptyMember({ a: 'a' })).toMatchInlineSnapshot(`[]`)
    })

    test('behavior: odd-length indexed bytes elements are left-padded', () => {
      const abi_bytes = [
        {
          type: 'event',
          name: 'WithBytes',
          inputs: [{ indexed: true, name: 'b', type: 'bytes[]' }],
        },
      ] as const
      const log = {
        ...baseLog,
        data: '0x',
        topics: [
          encodeEventTopics({ abi: abi_bytes })[0],
          // ['0x0abc'] encoded in place.
          keccak256(`0x0abc${'0'.repeat(60)}`),
        ],
      } as Log
      const parse = (b: unknown) =>
        parseEventLogs({ abi: abi_bytes as Abi, logs: [log], args: { b } })

      expect(parse(['0xabc'])).toHaveLength(1)
      expect(parse(['0x0abc'])).toHaveLength(1)
      expect(parse(['0xabc0'])).toMatchInlineSnapshot(`[]`)
    })

    test('behavior: non-indexed hex members match either case', () => {
      const abi_hex = [
        {
          type: 'event',
          name: 'WithHashes',
          inputs: [{ indexed: false, name: 'h', type: 'bytes32[]' }],
        },
      ] as const
      const hash = `0x${'ab'.repeat(32)}` as const
      const log = {
        ...baseLog,
        data: encodeAbiParameters([{ type: 'bytes32[]' }], [[hash]]),
        topics: encodeEventTopics({ abi: abi_hex }),
      } as Log

      expect(
        parseEventLogs({
          abi: abi_hex as Abi,
          logs: [log],
          args: { h: [`0x${'AB'.repeat(32)}`] },
        }),
      ).toHaveLength(1)
    })
  })

  test('named: indexed string without topic (non-strict)', () => {
    const abi = [
      {
        type: 'event',
        name: 'Message',
        inputs: [{ indexed: true, name: 'text', type: 'string' }],
      },
    ] as const
    const topics = encodeEventTopics({ abi, eventName: 'Message' })
    const data = encodeAbiParameters([{ type: 'string' }], ['hello'])
    const log = { ...baseLog, data, topics } as Log

    const matched = parseEventLogs({
      abi,
      logs: [log],
      args: { text: 'hello' },
      strict: false,
    })
    const mismatched = parseEventLogs({
      abi,
      logs: [log],
      args: { text: 'goodbye' },
      strict: false,
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "text": "hello",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000568656c6c6f000000000000000000000000000000000000000000000000000000",
          "eventName": "Message",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x51a7f65c6325882f237d4aeb43228179cfad48b868511d508e24b4437a819137",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('behavior: partial log in non-strict mode does not match args', () => {
    const abi = [
      {
        type: 'event',
        name: 'Flag',
        inputs: [
          { indexed: true, name: 'flag', type: 'bool' },
          { indexed: false, name: 'text', type: 'string' },
        ],
      },
    ] as const
    // `2` is not a valid `bool` topic, so decoding fails.
    const [signature] = encodeEventTopics({ abi, eventName: 'Flag' })
    const topics: Log['topics'] = [
      signature,
      '0x0000000000000000000000000000000000000000000000000000000000000002',
    ]
    const data = encodeAbiParameters([{ type: 'string' }], ['goodbye'])
    const log = { ...baseLog, data, topics } as Log

    const unfiltered = parseEventLogs({ abi, logs: [log], strict: false })
    const filtered = parseEventLogs({
      abi,
      logs: [log],
      args: { text: 'hello' },
      strict: false,
    })

    expect(filtered).toMatchInlineSnapshot(`[]`)
    expect(unfiltered).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {},
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000007676f6f6462796500000000000000000000000000000000000000000000000000",
          "eventName": "Flag",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x4725e85d69d1ce0e1dc8542b7b8191f49f218a2d42aa95cbc69a21af2777ee04",
            "0x0000000000000000000000000000000000000000000000000000000000000002",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('unnamed: single arg', async () => {
    const parsedLogs = parseEventLogs({
      abi: abi_unnamed,
      logs,
      args: ['0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357'],
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": [
            "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            17991444454902871n,
          ],
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c57",
          "eventName": "Transfer",
          "logIndex": 1,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": [
            "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "0x40aA958dd87FC8305b97f2BA922CDdCa374bcD7f",
            115792089237316195423570985008687907853269984665640564039457566016468674737064n,
          ],
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 2n,
          "data": "0xffffffffffffffffffffffffffffffffffffffffffffffffffc014e06844f3a8",
          "eventName": "Approval",
          "logIndex": 2,
          "removed": false,
          "topics": [
            "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x00000000000000000000000040aa958dd87fc8305b97f2ba922cddca374bcd7f",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": [
            "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "0xF3dE3C0d654FDa23daD170f0f320a92172509127",
            17991444454902873n,
          ],
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c59",
          "eventName": "Transfer",
          "logIndex": 4,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x000000000000000000000000f3de3c0d654fda23dad170f0f320a92172509127",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('unnamed: single arg (array)', async () => {
    const parsedLogs = parseEventLogs({
      abi: abi_unnamed,
      logs,
      args: [
        [
          '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357',
          '0x2aEEe741fa1e21120a21E57Db9ee545428E683C9',
        ],
      ],
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": [
            "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            17991444454902871n,
          ],
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c57",
          "eventName": "Transfer",
          "logIndex": 1,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": [
            "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "0x40aA958dd87FC8305b97f2BA922CDdCa374bcD7f",
            115792089237316195423570985008687907853269984665640564039457566016468674737064n,
          ],
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 2n,
          "data": "0xffffffffffffffffffffffffffffffffffffffffffffffffffc014e06844f3a8",
          "eventName": "Approval",
          "logIndex": 2,
          "removed": false,
          "topics": [
            "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x00000000000000000000000040aa958dd87fc8305b97f2ba922cddca374bcd7f",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
        {
          "address": "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
          "args": [
            "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            "0xF3dE3C0d654FDa23daD170f0f320a92172509127",
            108534933194540417n,
          ],
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 3n,
          "data": "0x000000000000000000000000000000000000000000000000018197f25ac80581",
          "eventName": "Transfer",
          "logIndex": 3,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
            "0x000000000000000000000000f3de3c0d654fda23dad170f0f320a92172509127",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": [
            "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "0xF3dE3C0d654FDa23daD170f0f320a92172509127",
            17991444454902873n,
          ],
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c59",
          "eventName": "Transfer",
          "logIndex": 4,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x000000000000000000000000f3de3c0d654fda23dad170f0f320a92172509127",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('unnamed: multiple args', async () => {
    const parsedLogs = parseEventLogs({
      abi: abi_unnamed,
      logs,
      args: [
        '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357',
        '0x2aEEe741fa1e21120a21E57Db9ee545428E683C9',
      ],
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": [
            "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            17991444454902871n,
          ],
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000003feb1f97bb0c57",
          "eventName": "Transfer",
          "logIndex": 1,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('unnamed: nullish arg', async () => {
    const parsedLogs = parseEventLogs({
      abi: abi_unnamed,
      logs,
      args: [
        null,
        '0x40aA958dd87FC8305b97f2BA922CDdCa374bcD7f',
        115792089237316195423570985008687907853269984665640564039457566016468674737064n,
      ],
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": [
            "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
            "0x40aA958dd87FC8305b97f2BA922CDdCa374bcD7f",
            115792089237316195423570985008687907853269984665640564039457566016468674737064n,
          ],
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 2n,
          "data": "0xffffffffffffffffffffffffffffffffffffffffffffffffffc014e06844f3a8",
          "eventName": "Approval",
          "logIndex": 2,
          "removed": false,
          "topics": [
            "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925",
            "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
            "0x00000000000000000000000040aa958dd87fc8305b97f2ba922cddca374bcd7f",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('unnamed: string type', async () => {
    const parsedLogs = parseEventLogs({
      abi: abi_unnamed,
      logs,
      args: ['hello'],
    })
    expect(parsedLogs).toMatchInlineSnapshot(`
      [
        {
          "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
          "args": [
            "0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8",
          ],
          "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Foo",
          "logIndex": 5,
          "removed": false,
          "topics": [
            "0x9f0b7f1630bdb7d474466e2dfef0fb9dff65f7a50eec83935b68f77d0808f08a",
            "0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8",
          ],
          "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('behavior: incompatible args', async () => {
    const parsedLogs = parseEventLogs({
      abi: abi_unnamed,
      logs,
      args: {
        // @ts-expect-error
        to: '0x0000000000000000000000000000000000000000',
      },
    })
    expect(parsedLogs).toMatchInlineSnapshot('[]')
  })

  test('behavior: object args on an event with an unnamed input', () => {
    const [log] = logs
    const from = '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357'
    const to = '0x2aEEe741fa1e21120a21E57Db9ee545428E683C9'
    const other = '0x0000000000000000000000000000000000000001'
    const value = 17991444454902871n
    const abis = {
      'missing name': parseAbi([
        'event Transfer(address indexed from, address indexed to, uint256)',
      ]),
      'empty name': [
        {
          type: 'event',
          name: 'Transfer',
          inputs: [
            { indexed: true, name: 'from', type: 'address' },
            { indexed: true, name: 'to', type: 'address' },
            { indexed: false, name: '', type: 'uint256' },
          ],
        },
      ],
      unnamed: parseAbi([
        'event Transfer(address indexed, address indexed, uint256)',
      ]),
      named: parseAbi([
        'event Transfer(address indexed from, address indexed to, uint256 value)',
      ]),
    } as const
    const filters = {
      'no filter': undefined,
      '{ from, to }': { from, to },
      '{ from }': { from },
      '{ from: null, to }': { from: null, to },
      '{ from: undefined }': { from: undefined },
      '{ from: [other, from] }': { from: [other, from] },
      '{ from: other }': { from: other },
      '{ from, to: other }': { from, to: other },
      '{ from: other, to }': { from: other, to },
      '{ value }': { value },
      "{ '': value }": { '': value },
      '{ unknown: null }': { unknown: null },
      "{ '': undefined }": { '': undefined },
      '{ from, unknown: undefined }': { from, unknown: undefined },
      '{}': {},
      '[from, to]': [from, to],
    }

    // The filters that keep the log, for each ABI.
    const [kept, keptStrict] = [false, true].map((strict) =>
      Object.fromEntries(
        Object.entries(abis).map(([name, abi]) => [
          name,
          Object.entries(filters)
            .filter(
              ([, args]) =>
                parseEventLogs({
                  abi,
                  args: args as never,
                  logs: [log!],
                  strict,
                }).length > 0,
            )
            .map(([filter]) => filter),
        ]),
      ),
    )

    expect(keptStrict).toEqual(kept)
    expect(kept).toMatchInlineSnapshot(`
      {
        "empty name": [
          "no filter",
          "{ from, to }",
          "{ from }",
          "{ from: null, to }",
          "{ from: undefined }",
          "{ from: [other, from] }",
          "{ unknown: null }",
          "{ '': undefined }",
          "{ from, unknown: undefined }",
          "{}",
          "[from, to]",
        ],
        "missing name": [
          "no filter",
          "{ from, to }",
          "{ from }",
          "{ from: null, to }",
          "{ from: undefined }",
          "{ from: [other, from] }",
          "{ unknown: null }",
          "{ '': undefined }",
          "{ from, unknown: undefined }",
          "{}",
          "[from, to]",
        ],
        "named": [
          "no filter",
          "{ from, to }",
          "{ from }",
          "{ from: null, to }",
          "{ from: undefined }",
          "{ from: [other, from] }",
          "{ value }",
          "{ unknown: null }",
          "{ '': undefined }",
          "{ from, unknown: undefined }",
          "{}",
        ],
        "unnamed": [
          "no filter",
          "{ from: undefined }",
          "{ unknown: null }",
          "{ '': undefined }",
          "{}",
          "[from, to]",
        ],
      }
    `)
  })

  test('behavior: object args read ABI positions when an unnamed input precedes an indexed one', () => {
    const abi = parseAbi([
      'event Swap(address indexed sender, uint256, address indexed to, uint256 indexed id)',
    ])
    const sender = '0x0000000000000000000000000000000000000001'
    const to = '0x0000000000000000000000000000000000000002'
    const topics = encodeEventTopics({
      abi,
      eventName: 'Swap',
      args: { sender, to, id: 0n },
    })
    const data = encodeAbiParameters([{ type: 'uint256' }], [5n])
    const log = { ...baseLog, data, topics } as Log
    const filters = {
      '{ sender, to }': { sender, to },
      '{ to }': { to },
      '{ to: sender }': { to: sender },
      '{ sender: to }': { sender: to },
      // A zero is a value to compare.
      '{ id: 0n }': { id: 0n },
      '{ id: [1n, 0n] }': { id: [1n, 0n] },
    }

    const [parsed, parsedStrict] = [false, true].map((strict) =>
      Object.fromEntries(
        Object.entries(filters).map(([filter, args]) => [
          filter,
          parseEventLogs({
            abi,
            args: args as never,
            logs: [log],
            strict,
          }),
        ]),
      ),
    )

    expect(parsedStrict).toEqual(parsed)
    expect(parsed).toMatchInlineSnapshot(`
      {
        "{ id: 0n }": [
          {
            "address": "0x00000000000000000000000000000000000000aa",
            "args": [
              "0x0000000000000000000000000000000000000001",
              5n,
              "0x0000000000000000000000000000000000000002",
              0n,
            ],
            "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "blockNumber": 1n,
            "data": "0x0000000000000000000000000000000000000000000000000000000000000005",
            "eventName": "Swap",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xe5aa1cf5889c85b4317294c95f7f50feb57435a6defc7fa30823011ec18212a1",
              "0x0000000000000000000000000000000000000000000000000000000000000001",
              "0x0000000000000000000000000000000000000000000000000000000000000002",
              "0x0000000000000000000000000000000000000000000000000000000000000000",
            ],
            "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
            "transactionIndex": 0,
          },
        ],
        "{ id: [1n, 0n] }": [
          {
            "address": "0x00000000000000000000000000000000000000aa",
            "args": [
              "0x0000000000000000000000000000000000000001",
              5n,
              "0x0000000000000000000000000000000000000002",
              0n,
            ],
            "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "blockNumber": 1n,
            "data": "0x0000000000000000000000000000000000000000000000000000000000000005",
            "eventName": "Swap",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xe5aa1cf5889c85b4317294c95f7f50feb57435a6defc7fa30823011ec18212a1",
              "0x0000000000000000000000000000000000000000000000000000000000000001",
              "0x0000000000000000000000000000000000000000000000000000000000000002",
              "0x0000000000000000000000000000000000000000000000000000000000000000",
            ],
            "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
            "transactionIndex": 0,
          },
        ],
        "{ sender, to }": [
          {
            "address": "0x00000000000000000000000000000000000000aa",
            "args": [
              "0x0000000000000000000000000000000000000001",
              5n,
              "0x0000000000000000000000000000000000000002",
              0n,
            ],
            "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "blockNumber": 1n,
            "data": "0x0000000000000000000000000000000000000000000000000000000000000005",
            "eventName": "Swap",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xe5aa1cf5889c85b4317294c95f7f50feb57435a6defc7fa30823011ec18212a1",
              "0x0000000000000000000000000000000000000000000000000000000000000001",
              "0x0000000000000000000000000000000000000000000000000000000000000002",
              "0x0000000000000000000000000000000000000000000000000000000000000000",
            ],
            "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
            "transactionIndex": 0,
          },
        ],
        "{ sender: to }": [],
        "{ to }": [
          {
            "address": "0x00000000000000000000000000000000000000aa",
            "args": [
              "0x0000000000000000000000000000000000000001",
              5n,
              "0x0000000000000000000000000000000000000002",
              0n,
            ],
            "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "blockNumber": 1n,
            "data": "0x0000000000000000000000000000000000000000000000000000000000000005",
            "eventName": "Swap",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xe5aa1cf5889c85b4317294c95f7f50feb57435a6defc7fa30823011ec18212a1",
              "0x0000000000000000000000000000000000000000000000000000000000000001",
              "0x0000000000000000000000000000000000000000000000000000000000000002",
              "0x0000000000000000000000000000000000000000000000000000000000000000",
            ],
            "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
            "transactionIndex": 0,
          },
        ],
        "{ to: sender }": [],
      }
    `)
  })

  test('behavior: object args match a partial log in non-strict mode as positional args do', () => {
    const abi = parseAbi([
      'event Transfer(address indexed from, address indexed to, uint256)',
    ])
    const [log] = logs
    // Without data, the unnamed input cannot be decoded.
    const partial = { ...log!, data: '0x' } as Log
    const from = '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357'
    const to = '0x2aEEe741fa1e21120a21E57Db9ee545428E683C9'
    const other = '0x0000000000000000000000000000000000000001'
    const filters = {
      '{ from, to }': { from, to },
      '{ from: other }': { from: other },
      '[from, to]': [from, to],
      '[other]': [other],
    }

    const parsed = Object.fromEntries(
      Object.entries(filters).map(([filter, args]) => [
        filter,
        parseEventLogs({
          abi,
          args: args as never,
          logs: [partial],
          strict: false,
        }),
      ]),
    )

    expect(parsed).toMatchInlineSnapshot(`
      {
        "[from, to]": [
          {
            "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
            "args": [
              "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
              "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            ],
            "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
            "blockNumber": 1n,
            "data": "0x",
            "eventName": "Transfer",
            "logIndex": 1,
            "removed": false,
            "topics": [
              "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
              "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
              "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
            ],
            "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
            "transactionIndex": 0,
          },
        ],
        "[other]": [],
        "{ from, to }": [
          {
            "address": "0xc56c7a0eaa804f854b536a5f3d5f49d2ec4b12b8",
            "args": [
              "0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357",
              "0x2aEEe741fa1e21120a21E57Db9ee545428E683C9",
            ],
            "blockHash": "0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b",
            "blockNumber": 1n,
            "data": "0x",
            "eventName": "Transfer",
            "logIndex": 1,
            "removed": false,
            "topics": [
              "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
              "0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357",
              "0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9",
            ],
            "transactionHash": "0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a",
            "transactionIndex": 0,
          },
        ],
        "{ from: other }": [],
      }
    `)
  })
})

test('args: eventName', async () => {
  const logs = await getLogs(client, {
    fromBlock: anvilMainnet.forkBlockNumber - 5n,
    toBlock: anvilMainnet.forkBlockNumber,
  })

  const transferLogs = parseEventLogs({
    abi,
    eventName: 'Transfer',
    logs,
  })
  expect(transferLogs.length).toBe(1465)
  expect(transferLogs[0]).toMatchInlineSnapshot(`
    {
      "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      "args": {
        "from": "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
        "to": "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
        "value": 120434120394n,
      },
      "blockHash": "0xcefce01338b9da7553647cf3912ae562abaa0139fc7360f1ca279a609473ef3f",
      "blockNumber": 22263618n,
      "blockTimestamp": 1744590239n,
      "data": "0x0000000000000000000000000000000000000000000000000000001c0a6ed6ca",
      "eventName": "Transfer",
      "logIndex": 0,
      "removed": false,
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16",
        "0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f",
      ],
      "transactionHash": "0x5a85da72e82150fc8272f4baa637f0bb9e5b7159912650f2c11f45e7a2b6d1a5",
      "transactionIndex": 0,
    }
  `)

  const approvalLogs = parseEventLogs({
    abi,
    eventName: 'Approval',
    logs,
  })
  expect(approvalLogs.length).toBe(161)
  expect(approvalLogs[0]).toMatchInlineSnapshot(`
    {
      "address": "0x62b9c7356a2dc64a1969e19c23e4f579f9810aa7",
      "args": {
        "owner": "0xf081470f5C6FBCCF48cC4e5B82Dd926409DcdD67",
        "spender": "0x971add32Ea87f10bD192671630be3BE8A11b8623",
        "value": 115792089237316195423570985008687907853269984665640553065265497905716727142853n,
      },
      "blockHash": "0xcefce01338b9da7553647cf3912ae562abaa0139fc7360f1ca279a609473ef3f",
      "blockNumber": 22263618n,
      "blockTimestamp": 1744590239n,
      "data": "0xfffffffffffffffffffffffffffffffffffffffffff6ec1fdaddeba7574c59c5",
      "eventName": "Approval",
      "logIndex": 91,
      "removed": false,
      "topics": [
        "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925",
        "0x000000000000000000000000f081470f5c6fbccf48cc4e5b82dd926409dcdd67",
        "0x000000000000000000000000971add32ea87f10bd192671630be3be8a11b8623",
      ],
      "transactionHash": "0xd1426c3c24ca7eedd1cc53a09fed99c1e04796f15d8f6f8c09fd395d1af1b99c",
      "transactionIndex": 38,
    }
  `)

  const contractLogs = parseEventLogs({
    abi,
    eventName: ['Approval', 'Transfer'],
    logs,
  })
  expect(contractLogs.length).toBe(1626)
  expect(contractLogs[0]).toMatchInlineSnapshot(`
    {
      "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      "args": {
        "from": "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
        "to": "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
        "value": 120434120394n,
      },
      "blockHash": "0xcefce01338b9da7553647cf3912ae562abaa0139fc7360f1ca279a609473ef3f",
      "blockNumber": 22263618n,
      "blockTimestamp": 1744590239n,
      "data": "0x0000000000000000000000000000000000000000000000000000001c0a6ed6ca",
      "eventName": "Transfer",
      "logIndex": 0,
      "removed": false,
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16",
        "0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f",
      ],
      "transactionHash": "0x5a85da72e82150fc8272f4baa637f0bb9e5b7159912650f2c11f45e7a2b6d1a5",
      "transactionIndex": 0,
    }
  `)
})

describe('behavior: events with identical selectors', () => {
  const erc20TransferAbi = {
    name: 'Transfer',
    type: 'event',
    inputs: [
      { indexed: true, name: 'from', type: 'address' },
      { indexed: true, name: 'to', type: 'address' },
      { indexed: false, name: 'value', type: 'uint256' },
    ],
  } as const

  const erc721TransferAbi = {
    name: 'Transfer',
    type: 'event',
    inputs: [
      { indexed: true, name: 'from', type: 'address' },
      { indexed: true, name: 'to', type: 'address' },
      { indexed: true, name: 'tokenId', type: 'uint256' },
    ],
  } as const

  const erc20Log = {
    address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357',
      '0x0000000000000000000000002aeee741fa1e21120a21e57db9ee545428e683c9',
    ],
    data: '0x0000000000000000000000000000000000000000000000000de0b6b3a7640000',
    blockHash:
      '0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b',
    blockNumber: 1n,
    transactionHash:
      '0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a',
    transactionIndex: 0,
    logIndex: 1,
    removed: false,
  } as const satisfies Log

  const erc721Log = {
    address: '0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d',
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x000000000000000000000000bda319bc7cc8f0829df39ec0fff5d1e061ffadf7',
      '0x00000000000000000000000060bdee58d18dd68af4a2ee39fe4e67def7f51dc2',
      '0x0000000000000000000000000000000000000000000000000000000000000001',
    ],
    data: '0x',
    blockHash:
      '0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b',
    blockNumber: 2n,
    transactionHash:
      '0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a',
    transactionIndex: 1,
    logIndex: 2,
    removed: false,
  } as const satisfies Log

  test('behavior: decodes ERC20 and ERC721 Transfer events correctly', () => {
    const parsedLogs = parseEventLogs({
      abi: [erc20TransferAbi, erc721TransferAbi],
      logs: [erc20Log, erc721Log],
    })

    expect(parsedLogs).toHaveLength(2)

    expect(parsedLogs[0]).toMatchObject({
      eventName: 'Transfer',
      args: {
        from: '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357',
        to: '0x2aEEe741fa1e21120a21E57Db9ee545428E683C9',
        value: 1000000000000000000n,
      },
    })

    expect(parsedLogs[1]).toMatchObject({
      eventName: 'Transfer',
      args: {
        from: '0xBDA319Bc7Cc8F0829df39eC0FFF5D1E061FFadf7',
        to: '0x60BDEe58D18Dd68AF4A2eE39FE4E67DeF7F51Dc2',
        tokenId: 1n,
      },
    })
  })

  test('behavior: decodes correctly when ERC721 ABI is listed first', () => {
    const parsedLogs = parseEventLogs({
      abi: [erc721TransferAbi, erc20TransferAbi],
      logs: [erc20Log, erc721Log],
    })

    expect(parsedLogs).toHaveLength(2)

    expect(parsedLogs[0]).toMatchObject({
      eventName: 'Transfer',
      args: {
        from: '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357',
        to: '0x2aEEe741fa1e21120a21E57Db9ee545428E683C9',
        value: 1000000000000000000n,
      },
    })

    expect(parsedLogs[1]).toMatchObject({
      eventName: 'Transfer',
      args: {
        from: '0xBDA319Bc7Cc8F0829df39eC0FFF5D1E061FFadf7',
        to: '0x60BDEe58D18Dd68AF4A2eE39FE4E67DeF7F51Dc2',
        tokenId: 1n,
      },
    })
  })

  test('behavior: returns partial log when all decoding attempts fail in non-strict mode (named)', () => {
    const malformedLog: Log = {
      address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357',
      ],
      data: '0x',
      blockHash:
        '0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b',
      blockNumber: 1n,
      transactionHash:
        '0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a',
      transactionIndex: 0,
      logIndex: 1,
      removed: false,
    }

    const parsedLogs = parseEventLogs({
      abi: [erc20TransferAbi, erc721TransferAbi],
      logs: [malformedLog],
      strict: false,
    })

    expect(parsedLogs).toHaveLength(1)
    expect(parsedLogs[0]).toMatchObject({
      eventName: 'Transfer',
      args: {
        from: '0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357',
      },
    })
  })

  test('behavior: returns partial log when all decoding attempts fail in non-strict mode (unnamed)', () => {
    const unnamedAbi = [
      {
        name: 'Transfer',
        type: 'event',
        inputs: [
          { indexed: true, type: 'address' },
          { indexed: true, type: 'address' },
          { indexed: false, type: 'uint256' },
        ],
      },
    ] as const

    const malformedLog: Log = {
      address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x0000000000000000000000009f1fdab6458c5fc642fa0f4c5af7473c46837357',
      ],
      data: '0x',
      blockHash:
        '0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b',
      blockNumber: 1n,
      transactionHash:
        '0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a',
      transactionIndex: 0,
      logIndex: 1,
      removed: false,
    }

    const parsedLogs = parseEventLogs({
      abi: unnamedAbi,
      logs: [malformedLog],
      strict: false,
    })

    expect(parsedLogs).toHaveLength(1)
    expect(parsedLogs[0]).toMatchObject({
      eventName: 'Transfer',
      args: ['0x9F1fdAb6458c5fc642fa0F4C5af7473C46837357'],
    })
  })
})

test('args: strict', async () => {
  const logs = await getLogs(client, {
    fromBlock: anvilMainnet.forkBlockNumber - 5n,
    toBlock: anvilMainnet.forkBlockNumber,
  })

  const parsedLogs = parseEventLogs({
    abi,
    logs,
    strict: false,
  })
  expect(parsedLogs.length).toBe(1650)
  expect(parsedLogs[0]).toMatchInlineSnapshot(`
    {
      "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      "args": {
        "from": "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
        "to": "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
        "value": 120434120394n,
      },
      "blockHash": "0xcefce01338b9da7553647cf3912ae562abaa0139fc7360f1ca279a609473ef3f",
      "blockNumber": 22263618n,
      "blockTimestamp": 1744590239n,
      "data": "0x0000000000000000000000000000000000000000000000000000001c0a6ed6ca",
      "eventName": "Transfer",
      "logIndex": 0,
      "removed": false,
      "topics": [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16",
        "0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f",
      ],
      "transactionHash": "0x5a85da72e82150fc8272f4baa637f0bb9e5b7159912650f2c11f45e7a2b6d1a5",
      "transactionIndex": 0,
    }
  `)
})

test('uppercase signature topic', () => {
  expect(
    parseEventLogs({
      abi,
      logs: [
        {
          address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
          blockHash: null,
          blockNumber: null,
          data: '0x0000000000000000000000000000000000000000000000000000001c0a6ed6ca',
          logIndex: null,
          removed: false,
          topics: [
            '0xDDF252AD1BE2C89B69C2B068FC378DAA952BA7F163C4A11628F55A4DF523B3EF',
            '0x0000000000000000000000009A772018FBD77FCD2D25657E5C547BAFF3FD7D16',
            '0x00000000000000000000000051C72848C68A965F66FA7A88855F9F7784502A7F',
          ],
          transactionHash: null,
          transactionIndex: null,
        },
      ],
    }),
  ).toMatchInlineSnapshot(`
    [
      {
        "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        "args": {
          "from": "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
          "to": "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
          "value": 120434120394n,
        },
        "blockHash": null,
        "blockNumber": null,
        "data": "0x0000000000000000000000000000000000000000000000000000001c0a6ed6ca",
        "eventName": "Transfer",
        "logIndex": null,
        "removed": false,
        "topics": [
          "0xDDF252AD1BE2C89B69C2B068FC378DAA952BA7F163C4A11628F55A4DF523B3EF",
          "0x0000000000000000000000009A772018FBD77FCD2D25657E5C547BAFF3FD7D16",
          "0x00000000000000000000000051C72848C68A965F66FA7A88855F9F7784502A7F",
        ],
        "transactionHash": null,
        "transactionIndex": null,
      },
    ]
  `)
})

describe('RpcLog inputs', () => {
  test('formats hex-encoded RpcLog fields to native types', () => {
    const rpcLog = {
      address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16',
        '0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f',
      ],
      data: '0x0000000000000000000000000000000000000000000000000000001c0a6ed6ca',
      blockHash:
        '0xcefce01338b9da7553647cf3912ae562abaa0139fc7360f1ca279a609473ef3f',
      blockNumber: '0xa' as const,
      blockTimestamp: '0x64' as const,
      transactionHash:
        '0x5a85da72e82150fc8272f4baa637f0bb9e5b7159912650f2c11f45e7a2b6d1a5',
      transactionIndex: '0x5' as const,
      logIndex: '0x3' as const,
      removed: false,
    } as const satisfies RpcLog

    const [log] = parseEventLogs({
      abi,
      logs: [rpcLog],
    })

    // blockNumber should be bigint, not hex string
    expect(log.blockNumber).toBe(10n)
    expect(typeof log.blockNumber).toBe('bigint')

    // blockTimestamp should be bigint, not hex string
    expect(log.blockTimestamp).toBe(100n)
    expect(typeof log.blockTimestamp).toBe('bigint')

    // logIndex should be number, not hex string
    expect(log.logIndex).toBe(3)
    expect(typeof log.logIndex).toBe('number')

    // transactionIndex should be number, not hex string
    expect(log.transactionIndex).toBe(5)
    expect(typeof log.transactionIndex).toBe('number')

    // decoded event data should still work
    expect(log.eventName).toBe('Transfer')
    expect(log.args).toEqual({
      from: '0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16',
      to: '0x51C72848c68a965f66FA7a88855F9f7784502a7F',
      value: 120434120394n,
    })
  })

  test('malformed RpcLog throws even when no event matches it', () => {
    expect(() =>
      parseEventLogs({
        abi,
        logs: [
          {
            address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
            topics: [`0x${'ab'.repeat(32)}`],
            data: '0x',
            blockHash: null,
            blockNumber: '0xzz' as Hex,
            transactionHash: null,
            transactionIndex: null,
            logIndex: null,
            removed: false,
          } as RpcLog,
        ],
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[SyntaxError: Cannot convert 0xzz to a BigInt]`,
    )
  })

  test('already-formatted Log inputs are passed through unchanged', () => {
    const formattedLog: Log = {
      address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16',
        '0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f',
      ],
      data: '0x0000000000000000000000000000000000000000000000000000001c0a6ed6ca',
      blockHash:
        '0xcefce01338b9da7553647cf3912ae562abaa0139fc7360f1ca279a609473ef3f',
      blockNumber: 22263618n,
      blockTimestamp: 1744590239n,
      transactionHash:
        '0x5a85da72e82150fc8272f4baa637f0bb9e5b7159912650f2c11f45e7a2b6d1a5',
      transactionIndex: 0,
      logIndex: 0,
      removed: false,
    }

    const [log] = parseEventLogs({
      abi,
      logs: [formattedLog],
    })

    expect(log.blockNumber).toBe(22263618n)
    expect(log.logIndex).toBe(0)
    expect(log.transactionIndex).toBe(0)
    expect(log.eventName).toBe('Transfer')
  })

  test('handles mixed RpcLog and Log inputs', () => {
    const rpcLog = {
      address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16',
        '0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f',
      ],
      data: '0x0000000000000000000000000000000000000000000000000000001c0a6ed6ca',
      blockHash:
        '0xcefce01338b9da7553647cf3912ae562abaa0139fc7360f1ca279a609473ef3f',
      blockNumber: '0x1' as const,
      transactionHash:
        '0x5a85da72e82150fc8272f4baa637f0bb9e5b7159912650f2c11f45e7a2b6d1a5',
      transactionIndex: '0x0' as const,
      logIndex: '0x0' as const,
      removed: false,
    } as const satisfies RpcLog

    const formattedLog: Log = {
      address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
      topics: [
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
        '0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16',
        '0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f',
      ],
      data: '0x0000000000000000000000000000000000000000000000000000001c0a6ed6ca',
      blockHash:
        '0xcefce01338b9da7553647cf3912ae562abaa0139fc7360f1ca279a609473ef3f',
      blockNumber: 2n,
      transactionHash:
        '0xcdd096880f66c302c214338b8f860f39757aa10bc5f14561b21a42be88ef3f6a',
      transactionIndex: 0,
      logIndex: 1,
      removed: false,
    }

    const parsedLogs = parseEventLogs({
      abi,
      logs: [rpcLog, formattedLog],
    })

    expect(parsedLogs).toHaveLength(2)
    expect(typeof parsedLogs[0].blockNumber).toBe('bigint')
    expect(typeof parsedLogs[1].blockNumber).toBe('bigint')
    expect(parsedLogs[0].blockNumber).toBe(1n)
    expect(parsedLogs[1].blockNumber).toBe(2n)
  })
})

describe('anonymous events', () => {
  const from = '0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC'
  const baseLog = {
    address: '0x00000000000000000000000000000000000000aa',
    blockHash:
      '0x0000000000000000000000000000000000000000000000000000000000000001',
    blockNumber: 1n,
    logIndex: 0,
    removed: false,
    transactionHash:
      '0x0000000000000000000000000000000000000000000000000000000000000002',
    transactionIndex: 0,
  } as const

  function logTopics(
    topics: readonly (Hex | readonly Hex[] | null)[],
  ): Log['topics'] {
    const hex: Hex[] = []
    for (const topic of topics) if (typeof topic === 'string') hex.push(topic)
    if (hex.length === 0) return []
    const first = hex[0]
    if (!first) return []
    return [first, ...hex.slice(1)]
  }

  test('indexed address and non-indexed string', () => {
    const abi = [
      {
        anonymous: true,
        inputs: [
          { indexed: true, name: 'from', type: 'address' },
          { indexed: false, name: 'note', type: 'string' },
        ],
        name: 'Message',
        type: 'event',
      },
    ] as const
    const topics = logTopics(
      encodeEventTopics({
        abi,
        args: { from },
        eventName: 'Message',
      }),
    )
    const data = encodeAbiParameters([{ type: 'string' }], ['hello'])
    const log = { ...baseLog, data, topics } as Log

    expect(parseEventLogs({ abi, logs: [log] })).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "from": "0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC",
            "note": "hello",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000568656c6c6f000000000000000000000000000000000000000000000000000000",
          "eventName": "Message",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('indexed string filter uses the only topic', () => {
    const abi = [
      {
        anonymous: true,
        inputs: [
          { indexed: false, name: 'title', type: 'string' },
          { indexed: true, name: 'message', type: 'string' },
        ],
        name: 'Bar',
        type: 'event',
      },
    ] as const
    const topics = logTopics(
      encodeEventTopics({
        abi,
        args: { message: 'hello' },
        eventName: 'Bar',
      }),
    )
    const data = encodeAbiParameters([{ type: 'string' }], ['title'])
    const log = { ...baseLog, data, topics } as Log

    const matched = parseEventLogs({
      abi,
      args: { message: 'hello' },
      logs: [log],
    })
    const mismatched = parseEventLogs({
      abi,
      args: { message: 'goodbye' },
      logs: [log],
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "message": "0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8",
            "title": "title",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000057469746c65000000000000000000000000000000000000000000000000000000",
          "eventName": "Bar",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('indexed bytes filter ignores hex case', () => {
    const abi = [
      {
        anonymous: true,
        inputs: [{ indexed: true, name: 'data', type: 'bytes' }],
        name: 'Payload',
        type: 'event',
      },
    ] as const
    const topics = logTopics(
      encodeEventTopics({
        abi,
        args: { data: '0xabcd' },
        eventName: 'Payload',
      }),
    )
    const log = { ...baseLog, data: '0x', topics } as Log

    const matched = parseEventLogs({
      abi,
      args: { data: '0xABCD' },
      logs: [log],
    })
    const mismatched = parseEventLogs({
      abi,
      args: { data: '0xab' },
      logs: [log],
    })

    expect(mismatched).toMatchInlineSnapshot(`[]`)
    expect(matched).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "data": "0xdbe576b4818846aa77e82f4ed5fa78f92766b141f282d36703886d196df39322",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Payload",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0xdbe576b4818846aa77e82f4ed5fa78f92766b141f282d36703886d196df39322",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('non-indexed bytes filter ignores hex case', () => {
    const abi = [
      {
        anonymous: true,
        inputs: [{ indexed: false, name: 'data', type: 'bytes' }],
        name: 'Payload',
        type: 'event',
      },
    ] as const
    const data = encodeAbiParameters([{ type: 'bytes' }], ['0xabcd'])
    const log = { ...baseLog, data, topics: [] } as Log

    expect(
      parseEventLogs({
        abi,
        args: { data: '0xABCD' },
        logs: [log],
      }),
    ).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "data": "0xabcd",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000002abcd000000000000000000000000000000000000000000000000000000000000",
          "eventName": "Payload",
          "logIndex": 0,
          "removed": false,
          "topics": [],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
    expect(
      parseEventLogs({
        abi,
        args: { data: '0xab' },
        logs: [log],
      }),
    ).toMatchInlineSnapshot(`[]`)
  })

  test('unnamed arguments', () => {
    const abi = [
      {
        anonymous: true,
        inputs: [
          { indexed: true, type: 'address' },
          { indexed: false, type: 'uint256' },
        ],
        name: 'Transfer',
        type: 'event',
      },
    ] as const
    const topics = logTopics(
      encodeEventTopics({
        abi,
        args: [from],
        eventName: 'Transfer',
      }),
    )
    const data = encodeAbiParameters([{ type: 'uint256' }], [1n])
    const log = { ...baseLog, data, topics } as Log

    expect(parseEventLogs({ abi, logs: [log] })).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": [
            "0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC",
            1n,
          ],
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "eventName": "Transfer",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('signature match wins when an anonymous event is also in the ABI', () => {
    const abi = [
      {
        anonymous: true,
        inputs: [
          { indexed: true, name: 'a', type: 'bytes32' },
          { indexed: true, name: 'b', type: 'bytes32' },
          { indexed: true, name: 'c', type: 'bytes32' },
        ],
        name: 'Anon',
        type: 'event',
      },
      {
        inputs: [
          { indexed: true, name: 'from', type: 'address' },
          { indexed: false, name: 'value', type: 'uint256' },
        ],
        name: 'Transfer',
        type: 'event',
      },
    ] as const
    const transfer = {
      ...baseLog,
      data: '0x0000000000000000000000000000000000000000000000000000000000000001',
      topics: logTopics(
        encodeEventTopics({
          abi,
          args: { from },
          eventName: 'Transfer',
        }),
      ),
    } as Log
    const anonTopics: [Hex, Hex, Hex] = [
      '0x0000000000000000000000000000000000000000000000000000000000000001',
      '0x0000000000000000000000000000000000000000000000000000000000000002',
      '0x0000000000000000000000000000000000000000000000000000000000000003',
    ]
    const anon = {
      ...baseLog,
      data: '0x',
      logIndex: 1,
      topics: anonTopics,
    } as Log
    const unrelated = {
      ...baseLog,
      data: '0x1234',
      logIndex: 2,
      topics: [
        '0x0000000000000000000000000000000000000000000000000000000000000004',
      ],
    } as Log

    // Without `eventName`, the anonymous event is not requested, so a log with
    // an unknown signature is not decoded as `Anon`.
    expect(
      parseEventLogs({ abi, logs: [transfer, anon, unrelated] }).map(
        (log) => log.eventName,
      ),
    ).toMatchInlineSnapshot(`
      [
        "Transfer",
      ]
    `)
    expect(
      parseEventLogs({
        abi,
        eventName: ['Anon', 'Transfer'],
        logs: [transfer, anon, unrelated],
      }),
    ).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "from": "0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC",
            "value": 1n,
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "eventName": "Transfer",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x69ca02dd4edd7bf0a4abb9ed3b7af3f14778db5d61921c7dc7cd545266326de2",
            "0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "a": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "b": "0x0000000000000000000000000000000000000000000000000000000000000002",
            "c": "0x0000000000000000000000000000000000000000000000000000000000000003",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Anon",
          "logIndex": 1,
          "removed": false,
          "topics": [
            "0x0000000000000000000000000000000000000000000000000000000000000001",
            "0x0000000000000000000000000000000000000000000000000000000000000002",
            "0x0000000000000000000000000000000000000000000000000000000000000003",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
    expect(
      parseEventLogs({
        abi,
        logs: [unrelated],
        strict: false,
      }),
    ).toMatchInlineSnapshot(`[]`)
    // `eventName` is applied after the signature check, so the Transfer log
    // is not claimed by the three-indexed anonymous event.
    expect(
      parseEventLogs({ abi, eventName: 'Anon', logs: [transfer] }),
    ).toMatchInlineSnapshot(`[]`)
  })

  test('eventName does not let an anonymous event claim a signature log', () => {
    const abi = [
      {
        anonymous: true,
        inputs: [{ indexed: true, name: 'from', type: 'address' }],
        name: 'Anon',
        type: 'event',
      },
      {
        inputs: [],
        name: 'Empty',
        type: 'event',
      },
      {
        anonymous: true,
        inputs: [
          { indexed: true, name: 'a', type: 'bytes32' },
          { indexed: true, name: 'b', type: 'bytes32' },
          { indexed: true, name: 'c', type: 'bytes32' },
        ],
        name: 'Wide',
        type: 'event',
      },
      {
        inputs: [
          { indexed: true, name: 'owner', type: 'address' },
          { indexed: true, name: 'spender', type: 'address' },
          { indexed: false, name: 'value', type: 'uint256' },
        ],
        name: 'Approval',
        type: 'event',
      },
    ] as const
    const empty = {
      ...baseLog,
      data: '0x',
      topics: logTopics(encodeEventTopics({ abi, eventName: 'Empty' })),
    } as Log
    const approval = {
      ...baseLog,
      data: encodeAbiParameters([{ type: 'uint256' }], [1n]),
      logIndex: 1,
      topics: logTopics(
        encodeEventTopics({
          abi,
          args: { owner: from, spender: from },
          eventName: 'Approval',
        }),
      ),
    } as Log

    expect(
      parseEventLogs({ abi, eventName: 'Anon', logs: [empty] }),
    ).toMatchInlineSnapshot(`[]`)
    expect(
      parseEventLogs({ abi, eventName: 'Wide', logs: [approval] }),
    ).toMatchInlineSnapshot(`[]`)
    expect(
      parseEventLogs({ abi, eventName: 'Approval', logs: [approval] }),
    ).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "owner": "0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC",
            "spender": "0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC",
            "value": 1n,
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "eventName": "Approval",
          "logIndex": 1,
          "removed": false,
          "topics": [
            "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925",
            "0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac",
            "0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('eventName keeps the overload whose indexed arity matches', () => {
    const abi = [
      {
        anonymous: true,
        inputs: [{ indexed: true, name: 'a', type: 'address' }],
        name: 'Foo',
        type: 'event',
      },
      {
        anonymous: true,
        inputs: [
          { indexed: true, name: 'a', type: 'address' },
          { indexed: true, name: 'b', type: 'address' },
        ],
        name: 'Foo',
        type: 'event',
      },
    ] as const
    const topics: [Hex, Hex] = [
      '0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac',
      '0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    ]
    const log = { ...baseLog, data: '0x', topics } as Log

    expect(
      parseEventLogs({ abi, eventName: 'Foo', logs: [log] }),
    ).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "a": "0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC",
            "b": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Foo",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac",
            "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
    expect(
      parseEventLogs({
        abi,
        eventName: 'Foo',
        logs: [{ ...log, topics: [topics[0]] }],
      }),
    ).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "a": "0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC",
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x",
          "eventName": "Foo",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })

  test('eventName selects an anonymous event with the same shape', () => {
    const abi = [
      {
        anonymous: true,
        inputs: [
          { indexed: true, name: 'from', type: 'address' },
          { indexed: false, name: 'value', type: 'uint256' },
        ],
        name: 'First',
        type: 'event',
      },
      {
        anonymous: true,
        inputs: [
          { indexed: true, name: 'from', type: 'address' },
          { indexed: false, name: 'value', type: 'uint256' },
        ],
        name: 'Second',
        type: 'event',
      },
    ] as const
    const topics = logTopics(
      encodeEventTopics({
        abi,
        args: { from },
        eventName: 'First',
      }),
    )
    const data = encodeAbiParameters([{ type: 'uint256' }], [1n])
    const log = { ...baseLog, data, topics } as Log

    expect(parseEventLogs({ abi, logs: [log] })).toMatchInlineSnapshot(`[]`)
    expect(
      parseEventLogs({ abi, eventName: 'Second', logs: [log] }),
    ).toMatchInlineSnapshot(`
      [
        {
          "address": "0x00000000000000000000000000000000000000aa",
          "args": {
            "from": "0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC",
            "value": 1n,
          },
          "blockHash": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "blockNumber": 1n,
          "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "eventName": "Second",
          "logIndex": 0,
          "removed": false,
          "topics": [
            "0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac",
          ],
          "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
          "transactionIndex": 0,
        },
      ]
    `)
  })
})

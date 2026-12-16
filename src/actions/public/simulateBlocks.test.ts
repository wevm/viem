import { describe, expect, test } from 'vitest'
import { usdcContractConfig, wagmiContractConfig } from '~test/abis.js'
import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'
import { createPublicClient } from '../../clients/createPublicClient.js'
import { custom } from '../../clients/transports/custom.js'
import { maxUint256 } from '../../constants/number.js'
import type { Hex } from '../../types/misc.js'
import { parseEther, parseGwei } from '../../utils/index.js'
import { simulateBlocks } from './simulateBlocks.js'

const client = anvilMainnet.getClient()

test('default', async () => {
  const result = await simulateBlocks(client, {
    blocks: [
      {
        calls: [
          {
            account: accounts[0].address,
            to: accounts[1].address,
            value: parseEther('1'),
          },
          {
            account: accounts[0].address,
            to: accounts[2].address,
            value: parseEther('1'),
          },
          {
            abi: wagmiContractConfig.abi,
            functionName: 'name',
            to: wagmiContractConfig.address,
          },
        ],
        stateOverrides: [
          {
            address: accounts[0].address,
            balance: parseEther('10000'),
          },
        ],
      },
    ],
  })

  expect(result[0].calls).toMatchInlineSnapshot(`
    [
      {
        "data": "0x",
        "gasUsed": 21000n,
        "logs": [],
        "maxUsedGas": 21000n,
        "result": null,
        "status": "success",
      },
      {
        "data": "0x",
        "gasUsed": 21000n,
        "logs": [],
        "maxUsedGas": 21000n,
        "result": null,
        "status": "success",
      },
      {
        "data": "0x000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000057761676d69000000000000000000000000000000000000000000000000000000",
        "gasUsed": 24371n,
        "logs": [],
        "maxUsedGas": 24371n,
        "result": "wagmi",
        "status": "success",
      },
    ]
  `)
})

test('args: blockOverrides', async () => {
  const result = await simulateBlocks(client, {
    blocks: [
      {
        calls: [
          {
            account: accounts[0].address,
            to: accounts[1].address,
            value: parseEther('1'),
          },
        ],
        blockOverrides: {
          baseFeePerGas: parseGwei('100'),
          gasLimit: 60_000_000n,
        },
        stateOverrides: [
          {
            address: accounts[0].address,
            balance: parseEther('10000'),
          },
        ],
      },
    ],
  })

  expect(result[0].baseFeePerGas).toBe(parseGwei('100'))
  expect(result[0].gasLimit).toBe(60_000_000n)
})

test('behavior: fee cap too high', async () => {
  await expect(() =>
    simulateBlocks(client, {
      blocks: [
        {
          calls: [
            {
              account: accounts[0].address,
              to: accounts[1].address,
              value: parseEther('1'),
              maxFeePerGas: maxUint256 + 1n,
            },
          ],
        },
      ],
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [FeeCapTooHighError: The fee cap (\`maxFeePerGas\` = 115792089237316195423570985008687907853269984665640564039457584007913.129639936 gwei) cannot be higher than the maximum allowed value (2^256-1).

    Version: viem@x.y.z]
  `)
})

test('behavior: tip higher than fee cap', async () => {
  await expect(() =>
    simulateBlocks(client, {
      blocks: [
        {
          calls: [
            {
              account: accounts[0].address,
              to: accounts[1].address,
              value: parseEther('1'),
              maxPriorityFeePerGas: parseGwei('11'),
              maxFeePerGas: parseGwei('10'),
            },
          ],
        },
      ],
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(
    `
    [TipAboveFeeCapError: The provided tip (\`maxPriorityFeePerGas\` = 11 gwei) cannot be higher than the fee cap (\`maxFeePerGas\` = 10 gwei).

    Version: viem@x.y.z]
  `,
  )
})

test('behavior: gas too low', async () => {
  await expect(() =>
    simulateBlocks(client, {
      blocks: [
        {
          calls: [
            {
              account: accounts[0].address,
              to: accounts[1].address,
              value: parseEther('1'),
              gas: 100n,
            },
          ],
          stateOverrides: [
            {
              address: accounts[0].address,
              balance: parseEther('10000'),
            },
          ],
        },
      ],
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(
    `
    [IntrinsicGasTooHighError: The amount of gas provided for the transaction exceeds the limit allowed for the block.

    Details: err: intrinsic gas too high -- CallGasCostMoreThanGasLimit
    Version: viem@x.y.z]
  `,
  )
})

test('behavior: insufficient funds', async () => {
  await expect(() =>
    simulateBlocks(client, {
      blocks: [
        {
          calls: [
            {
              account: '0x0000000000000000000000000000000000696969',
              to: accounts[1].address,
              value: parseEther('1'),
            },
          ],
        },
      ],
    }),
  ).rejects.toThrowError('Insufficient funds for gas * price + value')
})

test('behavior: contract function does not exist', async () => {
  const result = await simulateBlocks(client, {
    blocks: [
      {
        calls: [
          {
            abi: wagmiContractConfig.abi,
            functionName: 'mint',
            to: usdcContractConfig.address,
          },
        ],
        stateOverrides: [
          {
            address: accounts[0].address,
            balance: parseEther('10000'),
          },
        ],
      },
    ],
  })
  expect(result[0].calls).toMatchInlineSnapshot(
    `
    [
      {
        "data": "0x",
        "error": [ContractFunctionExecutionError: The contract function "mint" returned no data ("0x").

    This could be due to any of the following:
      - The contract does not have the function "mint",
      - The parameters passed to the contract function may be invalid, or
      - The address is not a contract.
     
    Contract Call:
      address:   0x0000000000000000000000000000000000000000
      function:  mint()

    Version: viem@x.y.z],
        "gasUsed": 28585n,
        "logs": [],
        "maxUsedGas": 28585n,
        "status": "failure",
      },
    ]
  `,
  )
})

test('behavior: contract function does not exist', async () => {
  const result = await simulateBlocks(client, {
    blocks: [
      {
        calls: [
          {
            data: '0xdeadbeef',
            to: wagmiContractConfig.address,
          },
        ],
        stateOverrides: [
          {
            address: accounts[0].address,
            balance: parseEther('10000'),
          },
        ],
      },
    ],
  })
  expect(result[0].calls).toMatchInlineSnapshot(
    `
    [
      {
        "data": "0x",
        "error": [ContractFunctionExecutionError: The contract function "<unknown>" returned no data ("0x").

    This could be due to any of the following:
      - The contract does not have the function "<unknown>",
      - The parameters passed to the contract function may be invalid, or
      - The address is not a contract.
     
    Contract Call:
      address:  0x0000000000000000000000000000000000000000

    Version: viem@x.y.z],
        "gasUsed": 21277n,
        "logs": [],
        "maxUsedGas": 21277n,
        "status": "failure",
      },
    ]
  `,
  )
})

test('behavior: vm error', async () => {
  const result = await simulateBlocks(client, {
    blocks: [
      {
        calls: [
          {
            account: accounts[0].address,
            to: '0x0000000000000000000000000000000000000fe0',
            gas: 100_000n,
          },
          {
            account: accounts[0].address,
            to: '0x0000000000000000000000000000000000000fe1',
            gas: 100_000n,
          },
        ],
        stateOverrides: [
          {
            address: accounts[0].address,
            balance: parseEther('10000'),
          },
          // INVALID (0xfe)
          {
            address: '0x0000000000000000000000000000000000000fe0',
            code: '0xfe',
          },
          // infinite loop: JUMPDEST PUSH1 0 JUMP
          {
            address: '0x0000000000000000000000000000000000000fe1',
            code: '0x5b600056',
          },
        ],
      },
    ],
  })
  expect(result[0].calls).toMatchInlineSnapshot(`
    [
      {
        "data": "0x",
        "error": [ContractFunctionExecutionError: vm execution error: invalid 0xFE opcode

    Contract Call:
      address:  0x0000000000000000000000000000000000000000

    Details: vm execution error: invalid 0xFE opcode
    Version: viem@x.y.z],
        "gasUsed": 100000n,
        "logs": [],
        "maxUsedGas": 100000n,
        "status": "failure",
      },
      {
        "data": "0x",
        "error": [ContractFunctionExecutionError: out of gas

    Contract Call:
      address:  0x0000000000000000000000000000000000000000

    Details: out of gas
    Version: viem@x.y.z],
        "gasUsed": 100000n,
        "logs": [],
        "maxUsedGas": 100000n,
        "status": "failure",
      },
    ]
  `)
})

test('behavior: contract revert', async () => {
  const result = await simulateBlocks(client, {
    blocks: [
      {
        calls: [
          {
            abi: wagmiContractConfig.abi,
            functionName: 'mint',
            to: wagmiContractConfig.address,
            args: [1n],
          },
        ],
        stateOverrides: [
          {
            address: accounts[0].address,
            balance: parseEther('10000'),
          },
        ],
      },
    ],
  })
  expect(result[0].calls).toMatchInlineSnapshot(
    `
    [
      {
        "data": "0x08c379a000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000011546f6b656e2049442069732074616b656e000000000000000000000000000000",
        "error": [ContractFunctionExecutionError: The contract function "mint" reverted with the following reason:
    Token ID is taken

    Contract Call:
      address:   0x0000000000000000000000000000000000000000
      function:  mint(uint256 tokenId)
      args:          (1)

    Version: viem@x.y.z],
        "gasUsed": 23813n,
        "logs": [],
        "maxUsedGas": 23813n,
        "status": "failure",
      },
    ]
  `,
  )
})

test('behavior: overloaded function', async () => {
  const abi = [
    {
      inputs: [],
      name: 'ownerOf',
      outputs: [{ type: 'uint256' }],
      stateMutability: 'view',
      type: 'function',
    },
    {
      inputs: [{ name: 'tokenId', type: 'uint256' }],
      name: 'ownerOf',
      outputs: [{ type: 'address' }],
      stateMutability: 'view',
      type: 'function',
    },
  ] as const

  const result = await simulateBlocks(client, {
    blocks: [
      {
        calls: [
          {
            abi,
            args: [420n],
            functionName: 'ownerOf',
            to: wagmiContractConfig.address,
          },
        ],
      },
    ],
  })

  expect(result[0].calls).toMatchInlineSnapshot(`
    [
      {
        "data": "0x000000000000000000000000a5cc3c03994db5b0d9a5eedd10cabab0813678ac",
        "gasUsed": 23728n,
        "logs": [],
        "maxUsedGas": 23728n,
        "result": "0xa5cc3c03994DB5b0d9A5eEdD10CabaB0813678AC",
        "status": "success",
      },
    ]
  `)
})

test('behavior: decodes error from returnData when error field is absent', async () => {
  const mockClient = createPublicClient({
    chain: client.chain,
    transport: custom({
      async request({ method }) {
        if (method === 'eth_simulateV1') {
          return [
            {
              baseFeePerGas: '0x1',
              blobGasUsed: '0x0',
              difficulty: '0x0',
              excessBlobGas: '0x0',
              extraData: '0x',
              gasLimit: '0x1c9c380',
              gasUsed: '0x5208',
              hash: '0x0000000000000000000000000000000000000000000000000000000000000000',
              logsBloom: '0x00',
              miner: '0x0000000000000000000000000000000000000000',
              mixHash:
                '0x0000000000000000000000000000000000000000000000000000000000000000',
              nonce: '0x0000000000000000',
              number: '0x1',
              parentHash:
                '0x0000000000000000000000000000000000000000000000000000000000000000',
              receiptsRoot:
                '0x0000000000000000000000000000000000000000000000000000000000000000',
              sha3Uncles:
                '0x0000000000000000000000000000000000000000000000000000000000000000',
              size: '0x0',
              stateRoot:
                '0x0000000000000000000000000000000000000000000000000000000000000000',
              timestamp: '0x0',
              totalDifficulty: '0x0',
              transactions: [],
              transactionsRoot:
                '0x0000000000000000000000000000000000000000000000000000000000000000',
              uncles: [],
              withdrawals: [],
              withdrawalsRoot:
                '0x0000000000000000000000000000000000000000000000000000000000000000',
              calls: [
                {
                  status: '0x0',
                  returnData:
                    '0x08c379a000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000011546f6b656e2049442069732074616b656e000000000000000000000000000000',
                  gasUsed: '0x5208',
                  logs: [],
                },
              ],
            },
          ]
        }
        return client.request({ method } as any)
      },
    }),
  })

  const result = await simulateBlocks(mockClient, {
    blocks: [
      {
        calls: [
          {
            abi: wagmiContractConfig.abi,
            functionName: 'mint',
            to: wagmiContractConfig.address,
            args: [1n],
          },
        ],
      },
    ],
  })

  expect(result[0].calls[0].status).toBe('failure')
  expect(result[0].calls[0].error).toBeDefined()
  expect(result[0].calls[0].error?.message).toContain('Token ID is taken')
})

test('behavior: dataSuffix', async () => {
  const requests: unknown[] = []

  const client = anvilMainnet.getClient()

  const proxyClient = createPublicClient({
    chain: client.chain,
    transport: custom({
      async request({ method, params }) {
        requests.push(params)
        return client.request({ method, params })
      },
    }),
  })

  const result = await simulateBlocks(proxyClient, {
    blocks: [
      {
        calls: [
          {
            abi: wagmiContractConfig.abi,
            functionName: 'name',
            to: wagmiContractConfig.address,
            dataSuffix: '0x1234',
          },
          {
            abi: wagmiContractConfig.abi,
            functionName: 'symbol',
            to: wagmiContractConfig.address,
            dataSuffix: '0x123',
          },
        ],
      },
    ],
  })

  // validate that the dataSuffix is appended to the data in the request
  expect(requests[0]).toMatchInlineSnapshot(`
  [
  {
    "blockStateCalls": [
      {
        "blockOverrides": undefined,
        "calls": [
          {
            "data": "0x06fdde031234",
            "to": "0xFBA3912Ca04dd458c843e2EE08967fC04f3579c2",
          },
          {
            "data": "0x95d89b410123",
            "to": "0xFBA3912Ca04dd458c843e2EE08967fC04f3579c2",
          },
        ],
        "stateOverrides": undefined,
      },
    ],
    "returnFullTransactions": undefined,
    "traceTransfers": undefined,
    "validation": undefined,
  },
  "latest",
]
  `)

  // confirm that the result is still as expected
  expect(result[0].calls[0].result).toEqual('wagmi')
})

describe('maxUsedGas', () => {
  type MockCallResult = {
    error?: { code: number; data?: Hex | undefined; message: string }
    gasUsed: Hex
    logs?: readonly unknown[] | undefined
    maxUsedGas?: Hex | undefined
    returnData: Hex
    status: Hex
  }

  function getMockClient(calls: readonly MockCallResult[]) {
    return createPublicClient({
      transport: custom({
        async request({ method }) {
          if (method !== 'eth_simulateV1')
            throw new Error(`unexpected method: ${method}`)
          return [{ number: '0x1', calls }]
        },
      }),
    })
  }

  const call = {
    account: accounts[0].address,
    to: accounts[1].address,
    value: parseEther('1'),
  } as const

  test('default', async () => {
    const client = getMockClient([
      {
        gasUsed: '0x5208',
        logs: [],
        maxUsedGas: '0x7530',
        returnData: '0x',
        status: '0x1',
      },
    ])

    const result = await simulateBlocks(client, {
      blocks: [{ calls: [call] }],
    })

    expect(result[0].calls[0].maxUsedGas).toBe(30000n)
    expect(result[0].calls[0]).toMatchInlineSnapshot(`
      {
        "data": "0x",
        "gasUsed": 21000n,
        "logs": [],
        "maxUsedGas": 30000n,
        "result": null,
        "status": "success",
      }
    `)
  })

  test('behavior: not reported by node', async () => {
    const client = getMockClient([
      {
        gasUsed: '0x5208',
        logs: [],
        returnData: '0x',
        status: '0x1',
      },
    ])

    const result = await simulateBlocks(client, {
      blocks: [{ calls: [call] }],
    })

    expect(result[0].calls[0].maxUsedGas).toBeUndefined()
    expect(result[0].calls[0].gasUsed).toBe(21000n)
  })

  test('behavior: zero', async () => {
    const client = getMockClient([
      {
        gasUsed: '0x0',
        logs: [],
        maxUsedGas: '0x0',
        returnData: '0x',
        status: '0x1',
      },
    ])

    const result = await simulateBlocks(client, {
      blocks: [{ calls: [call] }],
    })

    expect(result[0].calls[0].maxUsedGas).toBe(0n)
  })

  test('behavior: multiple calls', async () => {
    const client = getMockClient([
      {
        gasUsed: '0x5208',
        logs: [],
        maxUsedGas: '0x7530',
        returnData: '0x',
        status: '0x1',
      },
      {
        gasUsed: '0x5209',
        logs: [],
        maxUsedGas: '0xea60',
        returnData: '0x',
        status: '0x1',
      },
      {
        gasUsed: '0x520a',
        logs: [],
        returnData: '0x',
        status: '0x1',
      },
    ])

    const result = await simulateBlocks(client, {
      blocks: [{ calls: [call, call, call] }],
    })

    expect(result[0].calls.map((call) => call.maxUsedGas)).toEqual([
      30000n,
      60000n,
      undefined,
    ])
    expect(result[0].calls.map((call) => call.gasUsed)).toEqual([
      21000n,
      21001n,
      21002n,
    ])
  })

  test('behavior: failure', async () => {
    const client = getMockClient([
      {
        gasUsed: '0x5208',
        logs: [],
        maxUsedGas: '0x7530',
        returnData: '0x',
        status: '0x1',
      },
      {
        error: {
          code: 3,
          data: '0x08c379a0000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000116578656375746564207265766572746564000000000000000000000000000000',
          message: 'execution reverted',
        },
        gasUsed: '0x5d0d',
        logs: [],
        maxUsedGas: '0x8ca0',
        returnData: '0x',
        status: '0x0',
      },
    ])

    const result = await simulateBlocks(client, {
      blocks: [{ calls: [call, call] }],
    })

    expect(result[0].calls[0].status).toBe('success')
    expect(result[0].calls[0].maxUsedGas).toBe(30000n)

    expect(result[0].calls[1].status).toBe('failure')
    expect(result[0].calls[1].maxUsedGas).toBe(36000n)
    expect(result[0].calls[1].gasUsed).toBe(23821n)
    expect(result[0].calls[1].error).toBeInstanceOf(Error)
    expect(result[0].calls[1].data).toBe(
      '0x08c379a0000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000116578656375746564207265766572746564000000000000000000000000000000',
    )
  })
})

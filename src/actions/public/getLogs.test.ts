import {
  createClient,
  encodeEventTopics,
  type Hex,
  hexToBigInt,
  http,
  numberToHex,
  parseAbiItem,
} from 'viem'
import {
  assertType,
  beforeAll,
  describe,
  expect,
  expectTypeOf,
  test,
} from 'vitest'

import { ERC20InvalidTransferEvent } from '~contracts/generated.js'
import { usdcContractConfig } from '~test/abis.js'
import { anvilMainnet } from '~test/anvil.js'
import { accounts, address } from '~test/constants.js'
import type { NormalizeType } from '~test/typeUtils.js'
import { createRpcProxy, deployErc20InvalidTransferEvent } from '~test/utils.js'
import type { Log } from '../../types/log.js'
import { getAddress } from '../../utils/address/getAddress.js'
import { impersonateAccount } from '../test/impersonateAccount.js'
import { mine } from '../test/mine.js'
import { setBalance } from '../test/setBalance.js'
import { writeContract } from '../wallet/writeContract.js'

import { getBlock } from './getBlock.js'
import { getLogs } from './getLogs.js'

const client = anvilMainnet.getClient()

const event = {
  default: {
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
    name: 'Transfer',
    type: 'event',
  },
  approve: {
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
  invalid: {
    inputs: [
      {
        indexed: true,
        name: 'from',
        type: 'address',
      },
      {
        indexed: false,
        name: 'to',
        type: 'address',
      },
      {
        indexed: false,
        name: 'value',
        type: 'uint256',
      },
    ],
    name: 'Transfer',
    type: 'event',
  },
  unnamed: {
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
    name: 'Transfer',
    type: 'event',
  },
} as const

beforeAll(async () => {
  await impersonateAccount(client, {
    address: address.vitalik,
  })
  await impersonateAccount(client, {
    address: address.usdcHolder,
  })
  await setBalance(client, {
    address: address.usdcHolder,
    value: 10000000000000000000000n,
  })
})

test('default', async () => {
  await mine(client, { blocks: 1 })
  const logs = await getLogs(client)
  expect(logs).toMatchInlineSnapshot('[]')
})

describe('events', () => {
  test('no args', async () => {
    await writeContract(client, {
      ...usdcContractConfig,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
      account: address.vitalik,
    })
    await writeContract(client, {
      ...usdcContractConfig,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
      account: address.vitalik,
    })
    await mine(client, { blocks: 1 })

    const logs = await getLogs(client)
    assertType<Log[]>(logs)
    expect(logs.length).toBe(2)
  })

  test('args: event', async () => {
    await writeContract(client, {
      ...usdcContractConfig,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
      account: address.vitalik,
    })
    await writeContract(client, {
      ...usdcContractConfig,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
      account: address.vitalik,
    })
    await mine(client, { blocks: 1 })

    const logs = await getLogs(client, {
      event: event.default,
    })

    expectTypeOf(logs).toEqualTypeOf<
      Log<bigint, number, false, typeof event.default>[]
    >()
    expectTypeOf(logs[0].eventName).toEqualTypeOf<'Transfer'>()
    expectTypeOf(logs[0].args).toEqualTypeOf<{
      from?: `0x${string}` | undefined
      to?: `0x${string}` | undefined
      value?: bigint | undefined
    }>()

    expect(logs.length).toBe(2)
    expect(logs[0].eventName).toEqual('Transfer')
    expect(logs[0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[0].address),
      value: 1n,
    })
    expect(logs[1].eventName).toEqual('Transfer')
    expect(logs[1].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[1].address),
      value: 1n,
    })
  })

  test('args: events', async () => {
    await writeContract(client, {
      ...usdcContractConfig,
      functionName: 'approve',
      args: [accounts[1].address, 1n],
      account: address.vitalik,
    })
    await writeContract(client, {
      ...usdcContractConfig,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
      account: address.vitalik,
    })
    await mine(client, { blocks: 1 })

    const logs = await getLogs(client, {
      events: [event.default, event.approve] as const,
    })

    expect(logs.length).toBe(2)
    expect(logs[0].eventName).toEqual('Approval')
    expect(logs[0].args).toEqual({
      owner: getAddress(address.vitalik),
      spender: getAddress(accounts[1].address),
      value: 1n,
    })
    expect(logs[1].eventName).toEqual('Transfer')
    expect(logs[1].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[0].address),
      value: 1n,
    })
  })

  test('args: fromBlock/toBlock', async () => {
    const logs = await getLogs(client, {
      event: event.default,
      fromBlock: anvilMainnet.forkBlockNumber - 5n,
      toBlock: anvilMainnet.forkBlockNumber,
    })
    assertType<Log<bigint, number, boolean, typeof event.default>[]>(logs)
    expect(logs.length).toBe(1482)
    expect(logs[0].eventName).toEqual('Transfer')
    expect(logs[0].args).toMatchInlineSnapshot(`
      {
        "from": "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
        "to": "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
        "value": 120434120394n,
      }
    `)
  })

  test('args: blockRange', async () => {
    const url = await createRpcProxy(
      anvilMainnet.rpcUrl.http,
      ({ method, params }) => {
        if (method !== 'eth_getLogs') return undefined
        const [{ fromBlock, toBlock }] = params as [
          { fromBlock: Hex; toBlock: Hex },
        ]
        if (hexToBigInt(toBlock) - hexToBigInt(fromBlock) + 1n > 2n)
          return {
            error: { code: -32602, message: 'block range exceeds 2 blocks' },
          }
        return undefined
      },
    )
    const client_ = createClient({
      ...anvilMainnet.clientConfig,
      transport: http(url, { retryCount: 0 }),
    })

    const logs = await getLogs(client_, {
      blockRange: 4n,
      event: event.default,
      fromBlock: anvilMainnet.forkBlockNumber - 5n,
      toBlock: anvilMainnet.forkBlockNumber,
    })

    assertType<Log<bigint, number, false, typeof event.default>[]>(logs)
    expect(logs.length).toMatchInlineSnapshot(`1482`)
    expect(logs).toEqual(
      await getLogs(client, {
        event: event.default,
        fromBlock: anvilMainnet.forkBlockNumber - 5n,
        toBlock: anvilMainnet.forkBlockNumber,
      }),
    )
  })

  test('args: blockHash', async () => {
    const block = await getBlock(client, {
      blockNumber: anvilMainnet.forkBlockNumber - 1n,
    })
    const logs = await getLogs(client, {
      event: event.default,
      blockHash: block.hash!,
    })
    assertType<Log<bigint, number, boolean, typeof event.default>[]>(logs)
    expect(logs.length).toBe(249)
    expect(logs[0].eventName).toEqual('Transfer')
    expect(logs[0].args).toMatchInlineSnapshot(`
      {
        "from": "0xc7bBeC68d12a0d1830360F8Ec58fA599bA1b0e9b",
        "to": "0x1f2F10D1C40777AE1Da742455c65828FF36Df387",
        "value": 10234627073n,
      }
    `)
  })

  test('args: strict = true (named)', async () => {
    const logs = await getLogs(client, {
      event: event.default,
      fromBlock: anvilMainnet.forkBlockNumber - 5n,
      toBlock: anvilMainnet.forkBlockNumber,
      strict: true,
    })

    assertType<Log<bigint, number, boolean, typeof event.default, true>[]>(logs)
    expect(logs.length).toBe(1465)

    expectTypeOf(logs[0].args).toEqualTypeOf<{
      from: `0x${string}`
      to: `0x${string}`
      value: bigint
    }>()
    expect(logs[0].args).toMatchInlineSnapshot(`
      {
        "from": "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
        "to": "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
        "value": 120434120394n,
      }
    `)

    expectTypeOf(logs[0].eventName).toEqualTypeOf<'Transfer'>()
    expect(logs[0].eventName).toEqual('Transfer')
  })

  test('args: strict = false (named)', async () => {
    const logs = await getLogs(client, {
      event: event.default,
      fromBlock: anvilMainnet.forkBlockNumber - 5n,
      toBlock: anvilMainnet.forkBlockNumber,
    })

    assertType<Log<bigint, number, boolean, typeof event.default, false>[]>(
      logs,
    )
    expect(logs.length).toBe(1482)

    expectTypeOf<NormalizeType<(typeof logs)[number]['args']>>().toEqualTypeOf<{
      from?: `0x${string}`
      to?: `0x${string}`
      value?: bigint
    }>()
    expect(logs[0].args).toMatchInlineSnapshot(`
      {
        "from": "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
        "to": "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
        "value": 120434120394n,
      }
    `)

    expectTypeOf(logs[0].eventName).toEqualTypeOf<'Transfer'>()
    expect(logs[0].eventName).toEqual('Transfer')
  })

  test('args: strict = true (unnamed)', async () => {
    const logs = await getLogs(client, {
      event: event.unnamed,
      fromBlock: anvilMainnet.forkBlockNumber - 5n,
      toBlock: anvilMainnet.forkBlockNumber,
      strict: true,
    })

    assertType<Log<bigint, number, boolean, typeof event.unnamed, true>[]>(logs)
    expect(logs.length).toBe(1465)

    expectTypeOf(logs[0].args).toEqualTypeOf<
      readonly [`0x${string}`, `0x${string}`, bigint]
    >()
    expect(logs[0].args).toMatchInlineSnapshot(`
      [
        "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
        "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
        120434120394n,
      ]
    `)

    expectTypeOf(logs[0].eventName).toEqualTypeOf<'Transfer'>()
    expect(logs[0].eventName).toEqual('Transfer')
  })

  test('args: strict = false (unnamed)', async () => {
    const logs = await getLogs(client, {
      event: event.unnamed,
      fromBlock: anvilMainnet.forkBlockNumber - 5n,
      toBlock: anvilMainnet.forkBlockNumber,
    })

    assertType<Log<bigint, number, boolean, typeof event.unnamed, false>[]>(
      logs,
    )
    expect(logs.length).toBe(1482)

    expectTypeOf(logs[0].args).toEqualTypeOf<
      | readonly []
      | readonly [`0x${string}`, `0x${string}`, bigint]
      | readonly [`0x${string}`, `0x${string}`]
      | readonly [`0x${string}`]
    >()
    expect(logs[0].args).toMatchInlineSnapshot(`
      [
        "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
        "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
        120434120394n,
      ]
    `)

    expectTypeOf(logs[0].eventName).toEqualTypeOf<'Transfer'>()
    expect(logs[0].eventName).toEqual('Transfer')
  })

  test('args: singular `from`', async () => {
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.usdcHolder,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })

    const namedLogs = await getLogs(client, {
      event: event.default,
      args: {
        from: address.vitalik,
      },
    })
    expect(namedLogs.length).toBe(2)
    expect(namedLogs[0].eventName).toEqual('Transfer')
    expect(namedLogs[0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[1].address),
      value: 1n,
    })
    expect(namedLogs[1].eventName).toEqual('Transfer')
    expect(namedLogs[1].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[1].address),
      value: 1n,
    })

    const unnamedLogs = await getLogs(client, {
      event: event.unnamed,
      args: [address.vitalik],
    })
    expect(unnamedLogs.length).toBe(2)
    expect(unnamedLogs[0].eventName).toEqual('Transfer')
    expect(unnamedLogs[0].args).toEqual([
      getAddress(address.vitalik),
      getAddress(accounts[1].address),
      1n,
    ])
    expect(unnamedLogs[1].eventName).toEqual('Transfer')
    expect(unnamedLogs[1].args).toEqual([
      getAddress(address.vitalik),
      getAddress(accounts[1].address),
      1n,
    ])
  })

  test('args: multiple `from`', async () => {
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.usdcHolder,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })

    const logs = await getLogs(client, {
      event: event.default,
      args: {
        from: [address.usdcHolder, address.vitalik],
      },
    })
    expect(logs.length).toBe(3)
    expect(logs[0].eventName).toEqual('Transfer')
    expect(logs[0].args).toEqual({
      from: getAddress(address.usdcHolder),
      to: getAddress(accounts[0].address),
      value: 1n,
    })
    expect(logs[1].eventName).toEqual('Transfer')
    expect(logs[1].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[1].address),
      value: 1n,
    })
    expect(logs[2].eventName).toEqual('Transfer')
    expect(logs[2].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[1].address),
      value: 1n,
    })
  })

  test('args: singular `to`', async () => {
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.usdcHolder,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })

    const namedLogs = await getLogs(client, {
      event: event.default,
      args: {
        to: accounts[0].address,
      },
    })
    expect(namedLogs.length).toBe(1)
    expect(namedLogs[0].eventName).toEqual('Transfer')
    expect(namedLogs[0].args).toEqual({
      from: getAddress(address.usdcHolder),
      to: getAddress(accounts[0].address),
      value: 1n,
    })

    const unnamedLogs = await getLogs(client, {
      event: event.unnamed,
      args: [null, accounts[0].address],
    })
    expect(unnamedLogs.length).toBe(1)
    expect(unnamedLogs[0].eventName).toEqual('Transfer')
    expect(unnamedLogs[0].args).toEqual([
      getAddress(address.usdcHolder),
      getAddress(accounts[0].address),
      1n,
    ])
  })

  test('args: multiple `to`', async () => {
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.usdcHolder,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })

    const namedLogs = await getLogs(client, {
      event: event.default,
      args: {
        to: [accounts[0].address, accounts[1].address],
      },
    })
    expect(namedLogs.length).toBe(3)
    expect(namedLogs[0].eventName).toEqual('Transfer')
    expect(namedLogs[0].args).toEqual({
      from: getAddress(address.usdcHolder),
      to: getAddress(accounts[0].address),
      value: 1n,
    })
    expect(namedLogs[1].eventName).toEqual('Transfer')
    expect(namedLogs[1].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[1].address),
      value: 1n,
    })
    expect(namedLogs[2].eventName).toEqual('Transfer')
    expect(namedLogs[2].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[1].address),
      value: 1n,
    })

    const unnamedLogs = await getLogs(client, {
      event: event.unnamed,
      args: [null, [accounts[0].address, accounts[1].address]],
    })
    expect(unnamedLogs.length).toBe(3)
    expect(unnamedLogs[0].eventName).toEqual('Transfer')
    expect(unnamedLogs[0].args).toEqual([
      getAddress(address.usdcHolder),
      getAddress(accounts[0].address),
      1n,
    ])
    expect(unnamedLogs[1].eventName).toEqual('Transfer')
    expect(unnamedLogs[1].args).toEqual([
      getAddress(address.vitalik),
      getAddress(accounts[1].address),
      1n,
    ])
    expect(unnamedLogs[2].eventName).toEqual('Transfer')
    expect(unnamedLogs[2].args).toEqual([
      getAddress(address.vitalik),
      getAddress(accounts[1].address),
      1n,
    ])
  })

  test('args: positional filters with non-indexed inputs between topics', async () => {
    const sender = '0x3328F7f4A1D1C57c35df56bBf0c9dCAFCA309C49'
    const recipient = '0xA22628041f003E0c38A1995fFF36DacEeA5902aa'
    const parameters = {
      address: '0x3a7552d8519e53d459485488b7d6804e6acc205e',
      event: parseAbiItem(
        'event Swap(address indexed, uint256, uint256, uint256, uint256, address indexed)',
      ),
      fromBlock: 22263623n,
      toBlock: 22263623n,
    } as const

    const logs = await getLogs(client, {
      ...parameters,
      args: [null, recipient],
    })
    const strictLogs = await getLogs(client, {
      ...parameters,
      args: [sender, [accounts[0].address, recipient]],
      strict: true,
    })

    expect(strictLogs).toEqual(logs)
    // `blockTimestamp` depends on the fork's upstream node.
    expect(
      logs.map(({ blockTimestamp: _blockTimestamp, ...log }) => log),
    ).toMatchInlineSnapshot(`
      [
        {
          "address": "0x3a7552d8519e53d459485488b7d6804e6acc205e",
          "args": [
            "0x3328F7f4A1D1C57c35df56bBf0c9dCAFCA309C49",
            12080000000000000n,
            0n,
            0n,
            910147784892n,
            "0xA22628041f003E0c38A1995fFF36DacEeA5902aa",
          ],
          "blockHash": "0xd028bdc00aff985bdf872d6b961110d41a6fe4df5e93aeb6dffe2f38ae0a4f7d",
          "blockNumber": 22263623n,
          "data": "0x000000000000000000000000000000000000000000000000002aeab22ce3000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000d3e90910bc",
          "eventName": "Swap",
          "logIndex": 50,
          "removed": false,
          "topics": [
            "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822",
            "0x0000000000000000000000003328f7f4a1d1c57c35df56bbf0c9dcafca309c49",
            "0x000000000000000000000000a22628041f003e0c38a1995fff36daceea5902aa",
          ],
          "transactionHash": "0x03037c03f30232ed8b486ee3e43212f40d7e48317c733fad92034850420a29c6",
          "transactionIndex": 30,
        },
      ]
    `)
  })

  test('args: event with an unnamed input', async () => {
    const parameters = {
      address: usdcContractConfig.address,
      args: {
        from: '0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16',
        to: '0x51C72848c68a965f66FA7a88855F9f7784502a7F',
      },
      event: parseAbiItem(
        'event Transfer(address indexed from, address indexed to, uint256)',
      ),
      fromBlock: anvilMainnet.forkBlockNumber - 5n,
      toBlock: anvilMainnet.forkBlockNumber,
    } as const

    const rpcLogs = await client.request({
      method: 'eth_getLogs',
      params: [
        {
          address: parameters.address,
          topics: encodeEventTopics({
            abi: [parameters.event],
            args: parameters.args,
          }),
          fromBlock: numberToHex(parameters.fromBlock),
          toBlock: numberToHex(parameters.toBlock),
        },
      ],
    })
    const logs = await getLogs(client, parameters)
    const strictLogs = await getLogs(client, { ...parameters, strict: true })

    expect(strictLogs).toEqual(logs)
    expect(logs.map(({ transactionHash }) => transactionHash)).toEqual(
      rpcLogs.map(({ transactionHash }) => transactionHash),
    )
    // `blockTimestamp` depends on the fork's upstream node.
    expect(
      logs.map(({ blockTimestamp: _blockTimestamp, ...log }) => log),
    ).toMatchInlineSnapshot(`
      [
        {
          "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          "args": [
            "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
            "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
            120434120394n,
          ],
          "blockHash": "0xcefce01338b9da7553647cf3912ae562abaa0139fc7360f1ca279a609473ef3f",
          "blockNumber": 22263618n,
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
        },
        {
          "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          "args": [
            "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
            "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
            77156439589n,
          ],
          "blockHash": "0xbdcf8d6c1b3f3da147a760db3a13747580369054ab84d65fef01da26b992a678",
          "blockNumber": 22263621n,
          "data": "0x00000000000000000000000000000000000000000000000000000011f6e1d625",
          "eventName": "Transfer",
          "logIndex": 163,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16",
            "0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f",
          ],
          "transactionHash": "0xd00e67119adae06e9f6d14bc1d110f0c0b5e06736006fa3f59cf403d66c1130c",
          "transactionIndex": 52,
        },
        {
          "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          "args": [
            "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
            "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
            23171780299n,
          ],
          "blockHash": "0x019d374731477005b8d3e3236aca44d11ef53fc9eb0ab0c9e11f942636b04b1b",
          "blockNumber": 22263622n,
          "data": "0x0000000000000000000000000000000000000000000000000000000565254ecb",
          "eventName": "Transfer",
          "logIndex": 48,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16",
            "0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f",
          ],
          "transactionHash": "0xb029e949184740b5e259c2119d60cf83f9d1b1aeb39ce0d185e305a7af38a5fd",
          "transactionIndex": 7,
        },
        {
          "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          "args": [
            "0x9a772018FbD77fcD2d25657e5C547BAfF3Fd7D16",
            "0x51C72848c68a965f66FA7a88855F9f7784502a7F",
            73959530078n,
          ],
          "blockHash": "0xd028bdc00aff985bdf872d6b961110d41a6fe4df5e93aeb6dffe2f38ae0a4f7d",
          "blockNumber": 22263623n,
          "data": "0x000000000000000000000000000000000000000000000000000000113854de5e",
          "eventName": "Transfer",
          "logIndex": 37,
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000009a772018fbd77fcd2d25657e5c547baff3fd7d16",
            "0x00000000000000000000000051c72848c68a965f66fa7a88855f9f7784502a7f",
          ],
          "transactionHash": "0x7dd2137fdb2f69d3714bbd8cdc1be5ad0a4503ddfe19ffb8e752ee3537a6baab",
          "transactionIndex": 28,
        },
      ]
    `)
  })

  describe('args: strict', () => {
    test('indexed params mismatch', async () => {
      const { contractAddress } = await deployErc20InvalidTransferEvent()

      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await writeContract(client, {
        abi: ERC20InvalidTransferEvent.abi,
        address: contractAddress!,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await writeContract(client, {
        abi: ERC20InvalidTransferEvent.abi,
        address: contractAddress!,
        functionName: 'transfer',
        args: [accounts[1].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 1 })

      const strictLogs = await getLogs(client, {
        event: event.default,
        strict: true,
      })
      const looseLogs = await getLogs(client, {
        event: event.default,
      })
      expect(strictLogs.length).toBe(1)
      expect(looseLogs.length).toBe(3)
    })

    test('non-indexed params mismatch', async () => {
      const { contractAddress } = await deployErc20InvalidTransferEvent()

      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await writeContract(client, {
        abi: ERC20InvalidTransferEvent.abi,
        address: contractAddress!,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await writeContract(client, {
        abi: ERC20InvalidTransferEvent.abi,
        address: contractAddress!,
        functionName: 'transfer',
        args: [accounts[1].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 1 })

      const strictLogs = await getLogs(client, {
        event: event.invalid,
        strict: true,
      })
      const looseLogs = await getLogs(client, {
        event: event.invalid,
      })
      expect(strictLogs.length).toBe(2)
      expect(looseLogs.length).toBe(3)
    })
  })
})

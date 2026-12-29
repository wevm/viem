import { Hex } from 'ox'
import { type Log, parseAbi } from 'viem'
import { assertType, beforeAll, describe, expect, test, vi } from 'vitest'

import { ERC20InvalidTransferEvent } from '~contracts/generated.js'
import { usdcContractConfig } from '~test/abis.js'
import { anvilMainnet } from '~test/anvil.js'
import { accounts, address } from '~test/constants.js'
import { createRpcProxy, deployErc20InvalidTransferEvent } from '~test/utils.js'
import {
  type BaseError,
  type Client,
  createClient,
  fallback,
  http,
  webSocket,
} from '../../index.js'
import { getAddress } from '../../utils/address/getAddress.js'
import { wait } from '../../utils/wait.js'
import { impersonateAccount } from '../test/impersonateAccount.js'
import { mine } from '../test/mine.js'
import { setBalance } from '../test/setBalance.js'
import { writeContract } from '../wallet/writeContract.js'
import * as createContractEventFilter from './createContractEventFilter.js'
import * as getBlockNumber from './getBlockNumber.js'
import * as getFilterChanges from './getFilterChanges.js'
import * as getLogs from './getLogs.js'
import {
  type WatchContractEventOnLogsParameter,
  watchContractEvent,
} from './watchContractEvent.js'

const client = anvilMainnet.getClient()
const httpClient = createClient({
  ...anvilMainnet.clientConfig,
  transport: http(),
})
const webSocketClient = createClient({
  ...anvilMainnet.clientConfig,
  transport: webSocket(),
})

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

/** Watches USDC with two ABIs and returns the first log each watcher received. */
async function watchUsdcAbis(watcher: Client, options: { poll?: true } = {}) {
  const abis = [
    usdcContractConfig.abi.filter(
      (x) => x.type === 'event' && x.name === 'Transfer',
    ),
    usdcContractConfig.abi.filter(
      (x) => x.type === 'event' && x.name === 'Approval',
    ),
  ]
  const received: { args: unknown; eventName: string }[][] = [[], []]
  const unwatch = abis.map((abi, index) =>
    watchContractEvent(watcher, {
      ...options,
      abi,
      address: usdcContractConfig.address,
      onLogs: (logs) => {
        for (const { args, eventName } of logs)
          received[index]!.push({ args, eventName })
      },
      pollingInterval: 100,
      strict: true,
    }),
  )

  // A watcher can start after the first block, so emit until both receive a
  // log, then compare the first one each received.
  for (let i = 0; i < 20 && received.some((logs) => logs.length === 0); i++) {
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.usdcHolder, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.usdcHolder, 2n],
    })
    await mine(client, { blocks: 1 })
    await wait(250)
  }
  for (const fn of unwatch) fn()

  return received.map((logs) => logs[0])
}

describe('poll', () => {
  test('default', async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const unwatch = watchContractEvent(client, {
      abi: usdcContractConfig.abi,
      onLogs: (logs_) => {
        assertType<(typeof logs_)[0]['args']>({
          owner: '0x',
          spender: '0x',
          value: 0n,
        })
        assertType<(typeof logs_)[0]['args']>({
          from: '0x',
          to: '0x',
          value: 0n,
        })
        logs.push(logs_)
      },
      poll: true,
    })

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(2)
    expect(logs[0].length).toBe(2)
    expect(logs[1].length).toBe(1)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')
    expect(logs[0][1].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[0][1].eventName).toEqual('Transfer')
    expect(logs[1][0].args).toEqual({
      owner: getAddress(address.vitalik),
      spender: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[1][0].eventName).toEqual('Approval')
  })

  test('args: batch', async () => {
    const logs: WatchContractEventOnLogsParameter[] = []

    const unwatch = watchContractEvent(client, {
      ...usdcContractConfig,
      batch: false,
      onLogs: (logs_) => logs.push(logs_),
      poll: true,
    })

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(3)
    expect(logs[0].length).toBe(1)
    expect(logs[1].length).toBe(1)
    expect(logs[2].length).toBe(1)
  })

  test('args: eventName', async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const unwatch = watchContractEvent(client, {
      ...usdcContractConfig,
      eventName: 'Transfer',
      onLogs: (logs_) => {
        assertType<(typeof logs_)[0]['args']>({
          from: '0x',
          to: '0x',
          value: 0n,
        })
        logs.push(logs_)
      },
      poll: true,
    })

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(1)
    expect(logs[0].length).toBe(2)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')
    expect(logs[0][1].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[0][1].eventName).toEqual('Transfer')
  })

  test('args: args', async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const unwatch = watchContractEvent(client, {
      ...usdcContractConfig,
      eventName: 'Transfer',
      args: {
        to: accounts[0].address,
      },
      onLogs: (logs_) => logs.push(logs_),
      poll: true,
    })

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(1)
    expect(logs[0].length).toBe(1)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[0].address),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')
  })

  test('args: args', async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const unwatch = watchContractEvent(client, {
      ...usdcContractConfig,
      eventName: 'Transfer',
      args: {
        to: [accounts[0].address, accounts[1].address],
      },
      onLogs: (logs_) => logs.push(logs_),
      poll: true,
    })

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(1)
    expect(logs[0].length).toBe(2)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[0].address),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')
    expect(logs[0][1].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[1].address),
      value: 1n,
    })
    expect(logs[0][1].eventName).toEqual('Transfer')
  })

  test('args: args', async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const unwatch = watchContractEvent(client, {
      ...usdcContractConfig,
      eventName: 'Transfer',
      args: {
        from: address.usdcHolder,
      },
      onLogs: (logs_) => logs.push(logs_),
      poll: true,
    })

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
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(1)
    expect(logs[0].length).toBe(1)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.usdcHolder),
      to: getAddress(accounts[0].address),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')
  })

  test('args: args unnamed', async () => {
    const unnamedAbi = [
      {
        type: 'event',
        name: 'Transfer',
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
    ] as const
    const logs: WatchContractEventOnLogsParameter<typeof unnamedAbi>[] = []

    const unwatch = watchContractEvent(client, {
      ...usdcContractConfig,
      abi: unnamedAbi,
      eventName: 'Transfer',
      onLogs: (logs_) => logs.push(logs_),
      poll: true,
    })

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(1)
    expect(logs[0].length).toBe(2)

    expect(logs[0][0].args).toEqual([
      getAddress(address.vitalik),
      getAddress(accounts[0].address),
      1n,
    ])
    expect(logs[0][0].eventName).toEqual('Transfer')
    expect(logs[0][1].args).toEqual([
      getAddress(address.vitalik),
      getAddress(accounts[1].address),
      1n,
    ])
    expect(logs[0][1].eventName).toEqual('Transfer')
  })

  test('args: fromBlock', async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })

    await mine(client, { blocks: 1 })
    await wait(200)
    const startBlock = await getBlockNumber.getBlockNumber(client)

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    const unwatch = watchContractEvent(client, {
      abi: usdcContractConfig.abi,
      onLogs: (logs_) => {
        logs.push(logs_)
      },
      poll: true,
      fromBlock: startBlock + 1n,
    })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(2)
    expect(logs[0].length).toBe(1)
    expect(logs[1].length).toBe(1)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')
    expect(logs[1][0].args).toEqual({
      owner: getAddress(address.vitalik),
      spender: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[1][0].eventName).toEqual('Approval')
  })

  describe('`getLogs` fallback', () => {
    /** Watches USDC transfers from `fromBlock` until `count` logs arrive. */
    function collectTransfers(
      client: Client,
      fromBlock: bigint,
      count: number,
    ) {
      return new Promise<
        WatchContractEventOnLogsParameter<
          typeof usdcContractConfig.abi,
          'Transfer'
        >
      >((resolve, reject) => {
        const logs: WatchContractEventOnLogsParameter<
          typeof usdcContractConfig.abi,
          'Transfer'
        > = []
        const unwatch = watchContractEvent(client, {
          ...usdcContractConfig,
          eventName: 'Transfer',
          fromBlock,
          onError(error) {
            unwatch()
            reject(error)
          },
          onLogs(logs_) {
            logs.push(...logs_)
            if (logs.length < count) return
            unwatch()
            resolve(logs)
          },
        })
      })
    }

    test('falls back to `getLogs` if `createContractEventFilter` throws', async () => {
      // TODO: Something weird going on where the `getFilterChanges` spy is taking
      // results of the previous test. This `wait` fixes it. ¯\_(ツ)_/¯
      await wait(1)
      const getFilterChangesSpy = vi.spyOn(getFilterChanges, 'getFilterChanges')
      const getLogsSpy = vi.spyOn(getLogs, 'getLogs')
      vi.spyOn(
        createContractEventFilter,
        'createContractEventFilter',
      ).mockRejectedValueOnce(new Error('foo'))

      const logs: WatchContractEventOnLogsParameter[] = []

      const unwatch = watchContractEvent(client, {
        abi: usdcContractConfig.abi,
        onLogs: (logs_) => logs.push(logs_),
        poll: true,
      })

      await wait(100)
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 1 })
      await wait(200)
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[1].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 1 })
      await wait(200)
      unwatch()

      expect(logs.length).toBe(2)
      expect(logs[0].length).toBe(2)
      expect(logs[1].length).toBe(1)
      expect(getFilterChangesSpy).toBeCalledTimes(0)
      expect(getLogsSpy).toBeCalled()
    })

    test('missed blocks', async () => {
      // TODO: Something weird going on where the `getFilterChanges` spy is taking
      // results of the previous test. This `wait` fixes it. ¯\_(ツ)_/¯
      await wait(1)
      const getFilterChangesSpy = vi.spyOn(getFilterChanges, 'getFilterChanges')
      const getLogsSpy = vi.spyOn(getLogs, 'getLogs')
      vi.spyOn(
        createContractEventFilter,
        'createContractEventFilter',
      ).mockRejectedValueOnce(new Error('foo'))

      const logs: WatchContractEventOnLogsParameter[] = []

      const unwatch = watchContractEvent(client, {
        abi: usdcContractConfig.abi,
        onLogs: (logs_) => logs.push(logs_),
        poll: true,
      })

      await wait(100)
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
        account: address.usdcHolder,
      })
      await mine(client, { blocks: 1 })
      await wait(200)
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[2].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 2 })
      await wait(200)
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[2].address, 1n],
        account: address.vitalik,
      })
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[2].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 5 })
      await wait(200)
      unwatch()

      expect(logs.length).toBe(3)
      expect(logs[0].length).toBe(2)
      expect(logs[1].length).toBe(1)
      expect(logs[2].length).toBe(2)
      expect(getFilterChangesSpy).toBeCalledTimes(0)
      expect(getLogsSpy).toBeCalled()
    })

    test('args: fromBlock', async () => {
      vi.spyOn(
        createContractEventFilter,
        'createContractEventFilter',
      ).mockRejectedValueOnce(new Error('foo'))

      const logs: WatchContractEventOnLogsParameter<
        typeof usdcContractConfig.abi
      >[] = []

      await writeContract(client, {
        ...usdcContractConfig,
        account: address.vitalik,
        functionName: 'transfer',
        args: [address.vitalik, 1n],
      })

      await mine(client, { blocks: 1 })
      await wait(200)
      const startBlock = await getBlockNumber.getBlockNumber(client)

      await writeContract(client, {
        ...usdcContractConfig,
        account: address.vitalik,
        functionName: 'transfer',
        args: [address.vitalik, 1n],
      })
      await mine(client, { blocks: 1 })
      await wait(200)
      const unwatch = watchContractEvent(client, {
        abi: usdcContractConfig.abi,
        onLogs: (logs_) => {
          logs.push(logs_)
        },
        poll: true,
        fromBlock: startBlock + 1n,
      })
      await wait(200)
      await writeContract(client, {
        ...usdcContractConfig,
        account: address.vitalik,
        functionName: 'approve',
        args: [address.vitalik, 1n],
      })
      await mine(client, { blocks: 1 })
      await wait(200)
      unwatch()

      expect(logs.length).toBe(2)
      expect(logs[0].length).toBe(1)
      expect(logs[1].length).toBe(1)

      expect(logs[0][0].args).toEqual({
        from: getAddress(address.vitalik),
        to: getAddress(address.vitalik),
        value: 1n,
      })
      expect(logs[0][0].eventName).toEqual('Transfer')
      expect(logs[1][0].args).toEqual({
        owner: getAddress(address.vitalik),
        spender: getAddress(address.vitalik),
        value: 1n,
      })
      expect(logs[1][0].eventName).toEqual('Approval')
    })

    test('splits block ranges the RPC Provider rejects', async () => {
      const url = await createRpcProxy(
        anvilMainnet.rpcUrl.http,
        ({ method, params }) => {
          if (method === 'eth_newFilter')
            return { error: { code: -32601, message: 'Method not found' } }
          if (method !== 'eth_getLogs') return undefined
          const [{ fromBlock: from, toBlock: to }] = params as [
            { fromBlock: Hex.Hex; toBlock: Hex.Hex },
          ]
          if (Hex.toBigInt(to) - Hex.toBigInt(from) + 1n > 5n)
            return { error: { code: -32602, message: 'block range too large' } }
          return undefined
        },
      )
      const client_ = createClient({
        ...anvilMainnet.clientConfig,
        transport: http(url),
      })

      const fromBlock =
        (await getBlockNumber.getBlockNumber(client, { cacheTime: 0 })) + 1n
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 10 })
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[1].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 10 })

      // The first poll covers 20 blocks, more than the server allows.
      const logs = await collectTransfers(client_, fromBlock, 2)

      expect(
        logs.map(
          ({
            blockHash,
            blockNumber,
            blockTimestamp,
            transactionHash,
            ...log
          }) => log,
        ),
      ).toMatchInlineSnapshot(`
        [
          {
            "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
            "args": {
              "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
              "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
              "value": 1n,
            },
            "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "eventName": "Transfer",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
              "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
              "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
            ],
            "transactionIndex": 0,
          },
          {
            "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
            "args": {
              "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
              "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
              "value": 1n,
            },
            "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "eventName": "Transfer",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
              "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
              "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
            ],
            "transactionIndex": 0,
          },
        ]
      `)
    })

    test('reports one error when a single block fails, then resumes from it', async () => {
      // Reject every `eth_getLogs` request until the watcher reports an error.
      let failing = true
      const url = await createRpcProxy(
        anvilMainnet.rpcUrl.http,
        ({ method }) => {
          if (method === 'eth_newFilter')
            return { error: { code: -32601, message: 'Method not found' } }
          if (method === 'eth_getLogs' && failing)
            return { error: { code: -32602, message: 'block range too large' } }
          return undefined
        },
      )
      const client_ = createClient({
        ...anvilMainnet.clientConfig,
        transport: http(url),
      })

      const fromBlock =
        (await getBlockNumber.getBlockNumber(client, { cacheTime: 0 })) + 1n
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 2 })

      const errors: Error[] = []
      const logs = await new Promise<
        WatchContractEventOnLogsParameter<
          typeof usdcContractConfig.abi,
          'Transfer'
        >
      >((resolve) => {
        const unwatch = watchContractEvent(client_, {
          ...usdcContractConfig,
          eventName: 'Transfer',
          fromBlock,
          onError(error) {
            errors.push(error)
            failing = false
          },
          onLogs(logs) {
            unwatch()
            resolve(logs)
          },
        })
      })

      expect(errors.map((error) => error.name)).toMatchInlineSnapshot(`
        [
          "InvalidParamsRpcError",
        ]
      `)
      expect(
        logs.map(
          ({
            blockHash,
            blockNumber,
            blockTimestamp,
            transactionHash,
            ...log
          }) => log,
        ),
      ).toMatchInlineSnapshot(`
        [
          {
            "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
            "args": {
              "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
              "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
              "value": 1n,
            },
            "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "eventName": "Transfer",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
              "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
              "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
            ],
            "transactionIndex": 0,
          },
        ]
      `)
    })

    test('does not split block ranges when rate limited', async () => {
      const url = await createRpcProxy(
        anvilMainnet.rpcUrl.http,
        ({ method, params }) => {
          if (method === 'eth_newFilter')
            return { error: { code: -32601, message: 'Method not found' } }
          if (method !== 'eth_getLogs') return undefined
          const [{ fromBlock: from, toBlock: to }] = params as [
            { fromBlock: Hex.Hex; toBlock: Hex.Hex },
          ]
          // Only a split range would succeed.
          if (from !== to)
            return { error: { code: 429, message: 'Too Many Requests' } }
          return undefined
        },
      )
      const client_ = createClient({
        ...anvilMainnet.clientConfig,
        transport: http(url, { retryCount: 0 }),
      })

      const fromBlock =
        (await getBlockNumber.getBlockNumber(client, { cacheTime: 0 })) + 1n
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 2 })

      const error = await new Promise<Error>((resolve, reject) => {
        const unwatch = watchContractEvent(client_, {
          ...usdcContractConfig,
          eventName: 'Transfer',
          fromBlock,
          onError(error) {
            unwatch()
            resolve(error)
          },
          onLogs() {
            unwatch()
            reject(new Error('Expected an error.'))
          },
        })
      })

      expect(error.name).toMatchInlineSnapshot(`"RpcRequestError"`)
    })

    test('does not repeat logs when the RPC Provider reports a lower block number', async () => {
      const fromBlock =
        (await getBlockNumber.getBlockNumber(client, { cacheTime: 0 })) + 1n
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 1 })
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[1].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 1 })

      // The first poll sees only the first transfer's block, the second a lower one.
      const blockNumbers = [fromBlock, fromBlock - 1n]
      const url = await createRpcProxy(
        anvilMainnet.rpcUrl.http,
        ({ method }) => {
          if (method === 'eth_newFilter')
            return { error: { code: -32601, message: 'Method not found' } }
          if (method === 'eth_blockNumber' && blockNumbers.length > 0)
            return { result: Hex.fromNumber(blockNumbers.shift()!) }
          return undefined
        },
      )
      const client_ = createClient({
        ...anvilMainnet.clientConfig,
        transport: http(url),
      })

      const logs = await collectTransfers(client_, fromBlock, 2)

      expect(
        logs.map(
          ({
            blockHash,
            blockNumber,
            blockTimestamp,
            transactionHash,
            ...log
          }) => log,
        ),
      ).toMatchInlineSnapshot(`
        [
          {
            "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
            "args": {
              "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
              "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
              "value": 1n,
            },
            "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "eventName": "Transfer",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
              "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
              "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
            ],
            "transactionIndex": 0,
          },
          {
            "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
            "args": {
              "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
              "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
              "value": 1n,
            },
            "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "eventName": "Transfer",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
              "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
              "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
            ],
            "transactionIndex": 0,
          },
        ]
      `)
    })

    test('does not emit logs before a `fromBlock` past the latest block', async () => {
      const blockNumber = await getBlockNumber.getBlockNumber(client, {
        cacheTime: 0,
      })
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[0].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 1 })
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[1].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 1 })

      // The first poll sees a latest block before `fromBlock`.
      const blockNumbers = [blockNumber]
      const url = await createRpcProxy(
        anvilMainnet.rpcUrl.http,
        ({ method }) => {
          if (method === 'eth_newFilter')
            return { error: { code: -32601, message: 'Method not found' } }
          if (method === 'eth_blockNumber' && blockNumbers.length > 0)
            return { result: Hex.fromNumber(blockNumbers.shift()!) }
          return undefined
        },
      )
      const client_ = createClient({
        ...anvilMainnet.clientConfig,
        transport: http(url),
      })

      const logs = await collectTransfers(client_, blockNumber + 2n, 1)

      expect(
        logs.map(
          ({
            blockHash,
            blockNumber,
            blockTimestamp,
            transactionHash,
            ...log
          }) => log,
        ),
      ).toMatchInlineSnapshot(`
        [
          {
            "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
            "args": {
              "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
              "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
              "value": 1n,
            },
            "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
            "eventName": "Transfer",
            "logIndex": 0,
            "removed": false,
            "topics": [
              "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
              "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
              "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
            ],
            "transactionIndex": 0,
          },
        ]
      `)
    })

    test('reads blocks from a `fromBlock` of 1 when filters are unavailable', async () => {
      const results: Record<string, unknown> = {}
      for (const fromBlock of [0n, 1n, 2n]) {
        const ranges: { fromBlock: Hex.Hex; toBlock: Hex.Hex }[] = []
        const url = await createRpcProxy(
          anvilMainnet.rpcUrl.http,
          ({ method, params }) => {
            if (method === 'eth_newFilter')
              return { error: { code: -32601, message: 'Method not found' } }
            if (method === 'eth_blockNumber') return { result: '0x5' }
            if (method === 'eth_getLogs') {
              const [{ fromBlock, toBlock }] = params as [
                { fromBlock: Hex.Hex; toBlock: Hex.Hex },
              ]
              ranges.push({ fromBlock, toBlock })
              return {
                result: [
                  {
                    address: usdcContractConfig.address,
                    blockHash: `0x${'11'.repeat(32)}`,
                    blockNumber: '0x3',
                    data: Hex.fromNumber(1n, { size: 32 }),
                    logIndex: '0x0',
                    removed: false,
                    topics: [
                      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
                      '0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045',
                      '0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8',
                    ],
                    transactionHash: `0x${'22'.repeat(32)}`,
                    transactionIndex: '0x0',
                  },
                ],
              }
            }
            return undefined
          },
        )
        const client_ = createClient({
          ...anvilMainnet.clientConfig,
          pollingInterval: 50,
          transport: http(url),
        })

        const logs = await collectTransfers(client_, fromBlock, 1)

        results[`fromBlock: ${fromBlock}`] = {
          ranges,
          blockNumbers: logs.map((log) => log.blockNumber),
        }
      }

      expect(results).toMatchInlineSnapshot(`
        {
          "fromBlock: 0": {
            "blockNumbers": [
              3n,
            ],
            "ranges": [
              {
                "fromBlock": "0x0",
                "toBlock": "0x5",
              },
            ],
          },
          "fromBlock: 1": {
            "blockNumbers": [
              3n,
            ],
            "ranges": [
              {
                "fromBlock": "0x1",
                "toBlock": "0x5",
              },
            ],
          },
          "fromBlock: 2": {
            "blockNumbers": [
              3n,
            ],
            "ranges": [
              {
                "fromBlock": "0x2",
                "toBlock": "0x5",
              },
            ],
          },
        }
      `)
    })

    test('args: eventName shared with a function and an error', async () => {
      const url = await createRpcProxy(
        anvilMainnet.rpcUrl.http,
        ({ method }) => {
          if (method === 'eth_newFilter')
            return { error: { code: -32601, message: 'Method not found' } }
          if (method === 'eth_blockNumber')
            return { result: Hex.fromNumber(22263268) }
          return undefined
        },
      )
      const client_ = createClient({
        ...anvilMainnet.clientConfig,
        pollingInterval: 50,
        transport: http(url),
      })

      let unwatch = () => {}
      const logs = await new Promise<Log[]>((resolve, reject) => {
        unwatch = watchContractEvent(client_, {
          abi: parseAbi([
            'function PairCreated(address token0) view returns (address)',
            'error PairCreated(address token0)',
            'event PairCreated(address indexed token0, address indexed token1, address pair, uint256 length)',
          ]),
          address: '0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f',
          eventName: 'PairCreated',
          fromBlock: 22263268n,
          onError: reject,
          onLogs: resolve,
        })
      }).finally(() => unwatch())

      // `blockTimestamp` depends on the fork's upstream node.
      expect(
        logs.map(({ blockTimestamp: _blockTimestamp, ...log }) => log),
      ).toMatchInlineSnapshot(`
        [
          {
            "address": "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f",
            "args": {
              "length": 414120n,
              "pair": "0x080829576b82B1De8De7F6c65b85345E696E0bE2",
              "token0": "0x288a7A1dc88b6f993B574e0Dee12A412153e48A1",
              "token1": "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
            },
            "blockHash": "0x2b34cbe4011d5a1b60dc97095b6925e0ff896303c98adc4967b663565c8d4c47",
            "blockNumber": 22263268n,
            "data": "0x000000000000000000000000080829576b82b1de8de7f6c65b85345e696e0be200000000000000000000000000000000000000000000000000000000000651a8",
            "eventName": "PairCreated",
            "logIndex": 390,
            "removed": false,
            "topics": [
              "0x0d3648bd0f6ba80134a33ba9275ac585d9d315f0ad8355cddefde31afa28d0e9",
              "0x000000000000000000000000288a7a1dc88b6f993b574e0dee12a412153e48a1",
              "0x000000000000000000000000c02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
            ],
            "transactionHash": "0x4a9f65b894edd201aa568eeed3316605a4f673b25ea544e587cc2357b58d4c20",
            "transactionIndex": 49,
          },
        ]
      `)
    })
  })

  describe('transports', () => {
    test('http', async () => {
      const logs: WatchContractEventOnLogsParameter<
        typeof usdcContractConfig.abi
      >[] = []

      const unwatch = watchContractEvent(httpClient, {
        abi: usdcContractConfig.abi,
        onLogs: (logs_) => {
          assertType<(typeof logs_)[0]['args']>({
            owner: '0x',
            spender: '0x',
            value: 0n,
          })
          assertType<(typeof logs_)[0]['args']>({
            from: '0x',
            to: '0x',
            value: 0n,
          })
          logs.push(logs_)
        },
      })

      await writeContract(client, {
        ...usdcContractConfig,
        account: address.vitalik,
        functionName: 'transfer',
        args: [address.vitalik, 1n],
      })
      await writeContract(client, {
        ...usdcContractConfig,
        account: address.vitalik,
        functionName: 'transfer',
        args: [address.vitalik, 1n],
      })
      await mine(client, { blocks: 1 })
      await wait(200)
      await writeContract(client, {
        ...usdcContractConfig,
        account: address.vitalik,
        functionName: 'approve',
        args: [address.vitalik, 1n],
      })
      await mine(client, { blocks: 1 })
      await wait(200)
      unwatch()

      expect(logs.length).toBe(2)
      expect(logs[0].length).toBe(2)
      expect(logs[1].length).toBe(1)

      expect(logs[0][0].args).toEqual({
        from: getAddress(address.vitalik),
        to: getAddress(address.vitalik),
        value: 1n,
      })
      expect(logs[0][0].eventName).toEqual('Transfer')
      expect(logs[0][1].args).toEqual({
        from: getAddress(address.vitalik),
        to: getAddress(address.vitalik),
        value: 1n,
      })
      expect(logs[0][1].eventName).toEqual('Transfer')
      expect(logs[1][0].args).toEqual({
        owner: getAddress(address.vitalik),
        spender: getAddress(address.vitalik),
        value: 1n,
      })
      expect(logs[1][0].eventName).toEqual('Approval')
    })

    test('fallback', { retry: 3 }, async () => {
      const logs: WatchContractEventOnLogsParameter<
        typeof usdcContractConfig.abi
      >[] = []

      const client_2 = createClient({
        chain: anvilMainnet.chain,
        transport: fallback([http(), webSocket()]),
        pollingInterval: 200,
      }).extend(() => ({ mode: 'anvil' }))

      const unwatch = watchContractEvent(client_2, {
        abi: usdcContractConfig.abi,
        onLogs: (logs_) => {
          assertType<(typeof logs_)[0]['args']>({
            owner: '0x',
            spender: '0x',
            value: 0n,
          })
          assertType<(typeof logs_)[0]['args']>({
            from: '0x',
            to: '0x',
            value: 0n,
          })
          logs.push(logs_)
        },
      })

      await writeContract(client_2, {
        ...usdcContractConfig,
        account: address.vitalik,
        functionName: 'transfer',
        args: [address.vitalik, 1n],
      })
      await writeContract(client_2, {
        ...usdcContractConfig,
        account: address.vitalik,
        functionName: 'transfer',
        args: [address.vitalik, 1n],
      })
      await mine(client_2, { blocks: 1 })
      await wait(200)
      await writeContract(client_2, {
        ...usdcContractConfig,
        account: address.vitalik,
        functionName: 'approve',
        args: [address.vitalik, 1n],
      })
      await mine(client_2, { blocks: 1 })
      await wait(200)
      unwatch()

      expect(logs.length).toBe(2)
      expect(logs[0].length).toBe(2)
      expect(logs[1].length).toBe(1)

      expect(logs[0][0].args).toEqual({
        from: getAddress(address.vitalik),
        to: getAddress(address.vitalik),
        value: 1n,
      })
      expect(logs[0][0].eventName).toEqual('Transfer')
      expect(logs[0][1].args).toEqual({
        from: getAddress(address.vitalik),
        to: getAddress(address.vitalik),
        value: 1n,
      })
      expect(logs[0][1].eventName).toEqual('Transfer')
      expect(logs[1][0].args).toEqual({
        owner: getAddress(address.vitalik),
        spender: getAddress(address.vitalik),
        value: 1n,
      })
      expect(logs[1][0].eventName).toEqual('Approval')
    })
  })

  describe('errors', () => {
    test('handles error thrown from creating filter', async () => {
      // The node rejects `eth_newFilter`, and the `eth_getLogs` fall back fails.
      const url = await createRpcProxy(
        anvilMainnet.rpcUrl.http,
        ({ method }) => {
          if (method === 'eth_newFilter')
            return { error: { code: -32601, message: 'foo' } }
          if (method === 'eth_getLogs')
            return { error: { code: -32603, message: 'bar' } }
          return undefined
        },
      )
      const client_ = createClient({
        ...anvilMainnet.clientConfig,
        transport: http(url),
      })

      // The fall back reads the logs of this block on its first poll.
      const fromBlock = await getBlockNumber.getBlockNumber(client)
      let unwatch: () => void = () => null
      const error = new Promise((resolve) => {
        unwatch = watchContractEvent(client_, {
          ...usdcContractConfig,
          onLogs: () => null,
          onError: resolve,
          poll: true,
          fromBlock,
        })
      })
      expect(((await error) as BaseError).details).toMatchInlineSnapshot(
        `"bar"`,
      )
      unwatch()
    })

    test('handles error thrown from filter changes', async () => {
      vi.spyOn(getFilterChanges, 'getFilterChanges').mockRejectedValueOnce(
        new Error('bar'),
      )

      let unwatch: () => void = () => null
      const error = await new Promise((resolve) => {
        unwatch = watchContractEvent(client, {
          ...usdcContractConfig,
          onLogs: () => null,
          onError: resolve,
          poll: true,
        })
      })
      expect(error).toMatchInlineSnapshot('[Error: bar]')
      unwatch()
    })

    test('re-initializes the filter if the active filter uninstalls', async () => {
      // `fromBlock` holds two logs.
      for (const account of [accounts[0], accounts[1]])
        await writeContract(client, {
          ...usdcContractConfig,
          functionName: 'transfer',
          args: [account.address, 1n],
          account: address.vitalik,
        })
      await mine(client, { blocks: 1 })
      const fromBlock = await getBlockNumber.getBlockNumber(client, {
        cacheTime: 0,
      })

      // The node uninstalls the filter (e.g. it expired) before the second poll.
      const recreated = Promise.withResolvers<void>()
      let polls = 0
      let filters = 0
      const url = await createRpcProxy(
        anvilMainnet.rpcUrl.http,
        async ({ method, params }) => {
          if (method === 'eth_getFilterChanges' && ++polls === 2)
            await client.request({
              method: 'eth_uninstallFilter',
              params: [params[0] as Hex.Hex],
            })
          if (method === 'eth_newFilter' && ++filters === 2) recreated.resolve()
          return undefined
        },
      )
      const client_ = createClient({
        ...anvilMainnet.clientConfig,
        transport: http(url),
      })

      const logs: WatchContractEventOnLogsParameter<
        typeof usdcContractConfig.abi
      >[] = []
      const done = Promise.withResolvers<void>()
      const unwatch = watchContractEvent(client_, {
        ...usdcContractConfig,
        eventName: 'Transfer',
        fromBlock,
        onLogs: (logs_) => {
          logs.push(logs_)
          if (logs_.some(({ blockNumber }) => blockNumber === fromBlock + 1n))
            done.resolve()
        },
        poll: true,
        pollingInterval: 100,
      })
      await recreated.promise
      await writeContract(client, {
        ...usdcContractConfig,
        functionName: 'transfer',
        args: [accounts[2].address, 1n],
        account: address.vitalik,
      })
      await mine(client, { blocks: 1 })
      await done.promise
      unwatch()

      // The re-created filter emits the new log, but not the logs from `fromBlock` again.
      expect(
        logs.map((logs) =>
          logs.map(
            ({
              blockHash,
              blockNumber,
              blockTimestamp,
              transactionHash,
              ...log
            }) => ({
              ...log,
              blockOffset: blockNumber! - fromBlock,
            }),
          ),
        ),
      ).toMatchInlineSnapshot(`
        [
          [
            {
              "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
              "args": {
                "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
                "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
                "value": 1n,
              },
              "blockOffset": 0n,
              "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
              "eventName": "Transfer",
              "logIndex": 0,
              "removed": false,
              "topics": [
                "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
                "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
                "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
              ],
              "transactionIndex": 0,
            },
            {
              "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
              "args": {
                "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
                "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
                "value": 1n,
              },
              "blockOffset": 0n,
              "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
              "eventName": "Transfer",
              "logIndex": 1,
              "removed": false,
              "topics": [
                "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
                "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
                "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
              ],
              "transactionIndex": 1,
            },
          ],
          [
            {
              "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
              "args": {
                "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
                "to": "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
                "value": 1n,
              },
              "blockOffset": 1n,
              "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
              "eventName": "Transfer",
              "logIndex": 0,
              "removed": false,
              "topics": [
                "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
                "0x000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa96045",
                "0x0000000000000000000000003c44cdddb6a900fa2b585dd299e03d12fa4293bc",
              ],
              "transactionIndex": 0,
            },
          ],
        ]
      `)
    })

    test('falls back to `eth_getLogs` from the filter block if the filter is lost before any log', async () => {
      const transfer = async (to: Hex.Hex) => {
        await writeContract(client, {
          ...usdcContractConfig,
          functionName: 'transfer',
          args: [to, 1n],
          account: address.vitalik,
        })
        await mine(client, { blocks: 1 })
      }

      // The node uninstalls the filter before it matched any log, a log is
      // mined while the filter is gone, and every later `eth_newFilter` is
      // rejected.
      const recreated = Promise.withResolvers<void>()
      let lost = false
      const url = await createRpcProxy(
        anvilMainnet.rpcUrl.http,
        async ({ method, params }) => {
          if (method === 'eth_newFilter' && lost) {
            recreated.resolve()
            return {
              error: { code: -32601, message: 'Method not found' },
            }
          }
          if (method === 'eth_getFilterChanges' && !lost) {
            lost = true
            await client.request({
              method: 'eth_uninstallFilter',
              params: [params[0] as Hex.Hex],
            })
            await transfer(accounts[0].address)
          }
          return undefined
        },
      )
      const client_ = createClient({
        ...anvilMainnet.clientConfig,
        transport: http(url),
      })

      const logs: WatchContractEventOnLogsParameter<
        typeof usdcContractConfig.abi,
        'Transfer'
      >[] = []
      const done = Promise.withResolvers<void>()
      const unwatch = watchContractEvent(client_, {
        ...usdcContractConfig,
        eventName: 'Transfer',
        onLogs: (logs_) => {
          logs.push(logs_)
          if (logs_.some(({ args }) => args.to === accounts[1].address))
            done.resolve()
        },
        poll: true,
        pollingInterval: 100,
      })
      await recreated.promise
      await transfer(accounts[1].address)
      await Promise.race([done.promise, wait(5_000)])
      unwatch()

      expect(logs.flat().map(({ args }) => args.to)).toMatchInlineSnapshot(`
        [
          "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
        ]
      `)
    })
  })

  test('uninstalls a filter created after unwatch', async () => {
    const started = Promise.withResolvers<void>()
    const hold = Promise.withResolvers<void>()
    let filterId: Hex.Hex | undefined

    const url = await createRpcProxy(
      anvilMainnet.rpcUrl.http,
      async ({ method, params }) => {
        if (method !== 'eth_newFilter' && method !== 'eth_uninstallFilter')
          return undefined
        const response = await fetch(anvilMainnet.rpcUrl.http, {
          body: JSON.stringify({
            id: 0,
            jsonrpc: '2.0',
            method,
            params,
          }),
          headers: { 'Content-Type': 'application/json' },
          method: 'POST',
        })
        const json = (await response.json()) as { result: Hex.Hex }
        // The node uninstalls the filter, but the reply fails. The watcher must
        // not turn that error into an unhandled rejection.
        if (method === 'eth_uninstallFilter')
          return { error: { code: -32603, message: 'Internal error' } }
        filterId = json.result
        started.resolve()
        await hold.promise
        return { result: json.result }
      },
    )
    const client_ = createClient({
      ...anvilMainnet.clientConfig,
      transport: http(url, { retryCount: 0 }),
    })

    const unwatch = watchContractEvent(client_, {
      ...usdcContractConfig,
      eventName: 'Transfer',
      onLogs: () => {},
      poll: true,
      pollingInterval: 100,
    })
    await started.promise
    unwatch()
    hold.resolve()

    const status = await (async () => {
      const deadline = Date.now() + 2_000
      while (Date.now() < deadline) {
        try {
          await client.request({
            method: 'eth_getFilterChanges',
            params: [filterId!],
          })
        } catch {
          return 'uninstalled'
        }
        await wait(50)
      }
      return 'alive'
    })()
    expect(status).toMatchInlineSnapshot(`"uninstalled"`)
  })

  test('behavior: watchers with different ABIs decode their own events', async () => {
    expect(
      await watchUsdcAbis(httpClient, { poll: true }),
    ).toMatchInlineSnapshot(`
      [
        {
          "args": {
            "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
            "to": "0x5414d89a8bF7E99d732BC52f3e6A3Ef461c0C078",
            "value": 1n,
          },
          "eventName": "Transfer",
        },
        {
          "args": {
            "owner": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
            "spender": "0x5414d89a8bF7E99d732BC52f3e6A3Ef461c0C078",
            "value": 2n,
          },
          "eventName": "Approval",
        },
      ]
    `)
  })
})

describe('subscribe', () => {
  test('default', { timeout: 10_000 }, async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const unwatch = watchContractEvent(webSocketClient, {
      ...usdcContractConfig,
      onLogs: (logs_) => {
        assertType<(typeof logs_)[0]['args']>({
          owner: '0x',
          spender: '0x',
          value: 0n,
        })
        assertType<(typeof logs_)[0]['args']>({
          from: '0x',
          to: '0x',
          value: 0n,
        })
        logs.push(logs_)
      },
    })

    await wait(100)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)

    unwatch()

    expect(logs.length).toBe(2)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')

    expect(logs[1][0].args).toEqual({
      owner: getAddress(address.vitalik),
      spender: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[1][0].eventName).toEqual('Approval')
  })

  test('args: eventName', async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const unwatch = watchContractEvent(webSocketClient, {
      ...usdcContractConfig,
      eventName: 'Transfer',
      onLogs: (logs_) => {
        assertType<(typeof logs_)[0]['args']>({
          from: '0x',
          to: '0x',
          value: 0n,
        })
        logs.push(logs_)
      },
    })

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(2)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')
    expect(logs[1][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[1][0].eventName).toEqual('Transfer')
  })

  test('args: args', async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const unwatch = watchContractEvent(webSocketClient, {
      ...usdcContractConfig,
      eventName: 'Transfer',
      args: {
        to: accounts[0].address,
      },
      onLogs: (logs_) => logs.push(logs_),
    })

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(1)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[0].address),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')
  })

  test('args: args', async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const unwatch = watchContractEvent(webSocketClient, {
      ...usdcContractConfig,
      eventName: 'Transfer',
      args: {
        to: [accounts[0].address, accounts[1].address],
      },
      onLogs: (logs_) => logs.push(logs_),
    })

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(2)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[0].address),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')
    expect(logs[1][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(accounts[1].address),
      value: 1n,
    })
    expect(logs[1][0].eventName).toEqual('Transfer')
  })

  test('args: args', async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const unwatch = watchContractEvent(webSocketClient, {
      ...usdcContractConfig,
      eventName: 'Transfer',
      args: {
        from: address.usdcHolder,
      },
      onLogs: (logs_) => logs.push(logs_),
    })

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
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(1)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.usdcHolder),
      to: getAddress(accounts[0].address),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')
  })

  test('args: args unnamed', async () => {
    const unnamedAbi = [
      {
        type: 'event',
        name: 'Transfer',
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
    ] as const
    const logs: WatchContractEventOnLogsParameter<typeof unnamedAbi>[] = []

    const unwatch = watchContractEvent(webSocketClient, {
      ...usdcContractConfig,
      abi: unnamedAbi,
      eventName: 'Transfer',
      onLogs: (logs_) => logs.push(logs_),
    })

    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
    })
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [accounts[1].address, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    unwatch()

    expect(logs.length).toBe(2)

    expect(logs[0][0].args).toEqual([
      getAddress(address.vitalik),
      getAddress(accounts[0].address),
      1n,
    ])
    expect(logs[0][0].eventName).toEqual('Transfer')
    expect(logs[1][0].args).toEqual([
      getAddress(address.vitalik),
      getAddress(accounts[1].address),
      1n,
    ])
    expect(logs[1][0].eventName).toEqual('Transfer')
  })

  test('fallback transport', { timeout: 10_000 }, async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const client_2 = createClient({
      chain: anvilMainnet.chain,
      transport: fallback([webSocket(), http()]),
      pollingInterval: 200,
    })

    const unwatch = watchContractEvent(client_2, {
      ...usdcContractConfig,
      onLogs: (logs_) => {
        assertType<(typeof logs_)[0]['args']>({
          owner: '0x',
          spender: '0x',
          value: 0n,
        })
        assertType<(typeof logs_)[0]['args']>({
          from: '0x',
          to: '0x',
          value: 0n,
        })
        logs.push(logs_)
      },
    })

    await wait(100)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)

    unwatch()

    expect(logs.length).toBe(2)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')

    expect(logs[1][0].args).toEqual({
      owner: getAddress(address.vitalik),
      spender: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[1][0].eventName).toEqual('Approval')
  })

  test('fallback transport (poll: false)', { timeout: 10_000 }, async () => {
    const logs: WatchContractEventOnLogsParameter<
      typeof usdcContractConfig.abi
    >[] = []

    const client_2 = createClient({
      chain: anvilMainnet.chain,
      transport: fallback([http(), webSocket()]),
      pollingInterval: 200,
    })

    const unwatch = watchContractEvent(client_2, {
      ...usdcContractConfig,
      poll: false,
      onLogs: (logs_) => {
        assertType<(typeof logs_)[0]['args']>({
          owner: '0x',
          spender: '0x',
          value: 0n,
        })
        assertType<(typeof logs_)[0]['args']>({
          from: '0x',
          to: '0x',
          value: 0n,
        })
        logs.push(logs_)
      },
    })

    await wait(100)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'transfer',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)
    await writeContract(client, {
      ...usdcContractConfig,
      account: address.vitalik,
      functionName: 'approve',
      args: [address.vitalik, 1n],
    })
    await mine(client, { blocks: 1 })
    await wait(200)

    unwatch()

    expect(logs.length).toBe(2)

    expect(logs[0][0].args).toEqual({
      from: getAddress(address.vitalik),
      to: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[0][0].eventName).toEqual('Transfer')

    expect(logs[1][0].args).toEqual({
      owner: getAddress(address.vitalik),
      spender: getAddress(address.vitalik),
      value: 1n,
    })
    expect(logs[1][0].eventName).toEqual('Approval')
  })

  describe('args: strict', () => {
    test('indexed params mismatch', async () => {
      const { contractAddress } = await deployErc20InvalidTransferEvent()

      const logs_unstrict: WatchContractEventOnLogsParameter<
        typeof usdcContractConfig.abi,
        'Transfer'
      >[] = []
      const logs_strict: WatchContractEventOnLogsParameter<
        typeof usdcContractConfig.abi,
        'Transfer'
      >[] = []

      const unwatch_unstrict = watchContractEvent(webSocketClient, {
        abi: usdcContractConfig.abi,
        eventName: 'Transfer',
        onLogs: (logs_) => logs_unstrict.push(logs_),
      })
      const unwatch_strict = watchContractEvent(webSocketClient, {
        abi: usdcContractConfig.abi,
        eventName: 'Transfer',
        onLogs: (logs_) => logs_strict.push(logs_),
        strict: true,
      })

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
      await wait(200)

      unwatch_unstrict()
      unwatch_strict()

      expect(logs_unstrict.length).toBe(3)
      expect(logs_strict.length).toBe(1)
    })

    test('non-indexed params mismatch', async () => {
      const { contractAddress } = await deployErc20InvalidTransferEvent()

      const logs_unstrict: WatchContractEventOnLogsParameter<
        typeof ERC20InvalidTransferEvent.abi,
        'Transfer'
      >[] = []
      const logs_strict: WatchContractEventOnLogsParameter<
        typeof ERC20InvalidTransferEvent.abi,
        'Transfer'
      >[] = []

      const unwatch_unstrict = watchContractEvent(webSocketClient, {
        abi: ERC20InvalidTransferEvent.abi,
        eventName: 'Transfer',
        onLogs: (logs_) => logs_unstrict.push(logs_),
      })
      const unwatch_strict = watchContractEvent(webSocketClient, {
        abi: ERC20InvalidTransferEvent.abi,
        eventName: 'Transfer',
        onLogs: (logs_) => logs_strict.push(logs_),
        strict: true,
      })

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
      await wait(200)

      unwatch_unstrict()
      unwatch_strict()

      expect(logs_unstrict.length).toBe(3)
      expect(logs_strict.length).toBe(2)
    })
  })

  describe('errors', () => {
    test('handles error thrown on init', async () => {
      const client = {
        ...webSocketClient,
        transport: {
          ...webSocketClient.transport,
          subscribe() {
            throw new Error('error')
          },
        },
      }

      let unwatch: () => void = () => null
      const error = await new Promise((resolve) => {
        unwatch = watchContractEvent(client, {
          abi: [],
          onLogs: () => null,
          onError: resolve,
        })
      })
      expect(error).toMatchInlineSnapshot('[Error: error]')
      unwatch()
    })

    test('handles error thrown on event', async () => {
      const client = {
        ...webSocketClient,
        transport: {
          ...webSocketClient.transport,
          subscribe({ onError }: any) {
            onError(new Error('error'))
          },
        },
      }

      let unwatch: () => void = () => null
      const error = await new Promise((resolve) => {
        unwatch = watchContractEvent(client as Client, {
          abi: [],
          onLogs: () => null,
          onError: resolve,
        })
      })
      expect(error).toMatchInlineSnapshot('[Error: error]')
      unwatch()
    })
  })

  test('behavior: watchers with different ABIs decode their own events', async () => {
    expect(await watchUsdcAbis(webSocketClient)).toMatchInlineSnapshot(`
      [
        {
          "args": {
            "from": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
            "to": "0x5414d89a8bF7E99d732BC52f3e6A3Ef461c0C078",
            "value": 1n,
          },
          "eventName": "Transfer",
        },
        {
          "args": {
            "owner": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
            "spender": "0x5414d89a8bF7E99d732BC52f3e6A3Ef461c0C078",
            "value": 2n,
          },
          "eventName": "Approval",
        },
      ]
    `)
  })

  test(
    'https://github.com/wevm/viem/issues/2563',
    { timeout: 10_000 },
    async () => {
      let error: Error | undefined
      const unwatch = watchContractEvent(webSocketClient, {
        ...usdcContractConfig,
        onError: (error_) => {
          error = error_
        },
        onLogs: () => {},
      })

      await wait(100)
      const { socket } = await webSocketClient.transport.getRpcClient()
      socket.close()
      await wait(100)

      expect(error).toMatchInlineSnapshot(`
        [SocketClosedError: The socket has been closed.

        URL: http://localhost

        Version: viem@x.y.z]
      `)

      unwatch()
    },
  )
})

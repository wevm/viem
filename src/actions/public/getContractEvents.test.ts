import { beforeAll, describe, expect, test } from 'vitest'

import {
  baycContractConfig,
  daiContractConfig,
  erc20Abi,
  usdcContractConfig,
} from '~test/abis.js'
import { anvilMainnet } from '~test/anvil.js'
import { accounts, address } from '~test/constants.js'
import { erc721Abi, getAddress } from '../../index.js'
import { setBalance, writeContract } from '../index.js'
import { impersonateAccount } from '../test/impersonateAccount.js'
import { mine } from '../test/mine.js'
import { getBlockNumber } from './getBlockNumber.js'
import { getContractEvents } from './getContractEvents.js'
import { readContract } from './readContract.js'

const client = anvilMainnet.getClient()

beforeAll(async () => {
  await impersonateAccount(client, {
    address: address.usdcHolder,
  })
  await impersonateAccount(client, {
    address: address.daiHolder,
  })
  await setBalance(client, {
    address: address.usdcHolder,
    value: 10000000000000000000000n,
  })
  await setBalance(client, {
    address: address.daiHolder,
    value: 10000000000000000000000n,
  })
})

test('default', async () => {
  await mine(client, { blocks: 1 })
  const logs = await getContractEvents(client, {
    abi: erc20Abi,
  })
  expect(logs).toMatchInlineSnapshot('[]')
})

test('args: address', async () => {
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'transfer',
    args: [accounts[0].address, 1n],
    account: address.usdcHolder,
  })
  await writeContract(client, {
    ...daiContractConfig,
    functionName: 'transfer',
    args: [accounts[1].address, 1n],
    account: address.daiHolder,
  })
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'approve',
    args: [accounts[1].address, 1n],
    account: address.usdcHolder,
  })
  await mine(client, { blocks: 1 })

  const logs = await getContractEvents(client, {
    address: usdcContractConfig.address,
    abi: erc20Abi,
  })
  expect(logs.length).toBe(2)
  expect(logs[0].eventName).toEqual('Transfer')
  expect(logs[0].args).toEqual({
    from: getAddress(address.usdcHolder),
    to: getAddress(accounts[0].address),
    value: 1n,
  })
  expect(logs[1].eventName).toEqual('Approval')
  expect(logs[1].args).toEqual({
    owner: getAddress(address.usdcHolder),
    spender: getAddress(accounts[1].address),
    value: 1n,
  })
})

test('args: abi', async () => {
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'transfer',
    args: [accounts[0].address, 1n],
    account: address.usdcHolder,
  })
  await writeContract(client, {
    ...daiContractConfig,
    functionName: 'transfer',
    args: [accounts[1].address, 1n],
    account: address.daiHolder,
  })
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'approve',
    args: [accounts[1].address, 1n],
    account: address.usdcHolder,
  })
  await mine(client, { blocks: 1 })

  const logs = await getContractEvents(client, {
    abi: erc20Abi,
  })
  expect(logs.length).toBe(3)
})

test('args: args', async () => {
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'transfer',
    args: [accounts[0].address, 1n],
    account: address.usdcHolder,
  })
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'transfer',
    args: [accounts[1].address, 1n],
    account: address.usdcHolder,
  })
  await writeContract(client, {
    ...daiContractConfig,
    functionName: 'transfer',
    args: [accounts[1].address, 1n],
    account: address.daiHolder,
  })
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'approve',
    args: [accounts[1].address, 1n],
    account: address.usdcHolder,
  })
  await mine(client, { blocks: 1 })

  const logs = await getContractEvents(client, {
    abi: erc20Abi,
    args: {
      from: address.daiHolder,
      to: accounts[1].address,
    },
  })
  expect(logs.length).toBe(1)
  expect(logs[0].eventName).toEqual('Transfer')
  expect(logs[0].args).toEqual({
    from: getAddress(address.daiHolder),
    to: getAddress(accounts[1].address),
    value: 1n,
  })
})

test('args: eventName', async () => {
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'transfer',
    args: [accounts[0].address, 1n],
    account: address.usdcHolder,
  })
  await writeContract(client, {
    ...daiContractConfig,
    functionName: 'transfer',
    args: [accounts[1].address, 1n],
    account: address.daiHolder,
  })
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'approve',
    args: [accounts[1].address, 1n],
    account: address.usdcHolder,
  })
  await mine(client, { blocks: 1 })

  const logs = await getContractEvents(client, {
    abi: usdcContractConfig.abi,
    eventName: 'Transfer',
  })
  expect(logs.length).toBe(2)
  expect(logs[0].eventName).toEqual('Transfer')
  expect(logs[0].args).toEqual({
    from: getAddress(address.usdcHolder),
    to: getAddress(accounts[0].address),
    value: 1n,
  })
  expect(logs[1].eventName).toEqual('Transfer')
  expect(logs[1].args).toEqual({
    from: getAddress(address.daiHolder),
    to: getAddress(accounts[1].address),
    value: 1n,
  })
})

test('args: eventName + args', async () => {
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'transfer',
    args: [accounts[0].address, 1n],
    account: address.usdcHolder,
  })
  await writeContract(client, {
    ...daiContractConfig,
    functionName: 'transfer',
    args: [accounts[1].address, 1n],
    account: address.daiHolder,
  })
  await writeContract(client, {
    ...usdcContractConfig,
    functionName: 'approve',
    args: [accounts[1].address, 1n],
    account: address.usdcHolder,
  })
  await mine(client, { blocks: 1 })

  const logs = await getContractEvents(client, {
    abi: erc20Abi,
    eventName: 'Transfer',
    args: {
      to: accounts[1].address,
    },
  })
  expect(logs.length).toBe(1)
  expect(logs[0].eventName).toEqual('Transfer')
  expect(logs[0].args).toEqual({
    from: getAddress(address.daiHolder),
    to: getAddress(accounts[1].address),
    value: 1n,
  })
})

describe('args: eventName with identical selectors', () => {
  const combinedAbi = [...erc20Abi, ...erc721Abi] as const
  const combinedAbi721First = [...erc721Abi, ...erc20Abi] as const

  async function emitMixedTransfers(baycTokenId: bigint) {
    const owner = await readContract(client, {
      ...baycContractConfig,
      functionName: 'ownerOf',
      args: [baycTokenId],
    })
    await impersonateAccount(client, { address: owner })
    await setBalance(client, {
      address: owner,
      value: 10000000000000000000000n,
    })

    await mine(client, { blocks: 1 })
    const fromBlock = (await getBlockNumber(client, { cacheTime: 0 })) + 1n

    await writeContract(client, {
      ...usdcContractConfig,
      functionName: 'transfer',
      args: [accounts[0].address, 1n],
      account: address.usdcHolder,
    })
    await writeContract(client, {
      ...baycContractConfig,
      functionName: 'transferFrom',
      args: [owner, accounts[1].address, baycTokenId],
      account: owner,
    })
    await mine(client, { blocks: 1 })

    return {
      fromBlock,
      toBlock: await getBlockNumber(client, { cacheTime: 0 }),
    }
  }

  function snapshotLogs(logs: Awaited<ReturnType<typeof getContractEvents>>) {
    return logs.map(
      ({
        blockHash: _blockHash,
        blockNumber: _blockNumber,
        blockTimestamp: _blockTimestamp,
        logIndex: _logIndex,
        transactionHash: _transactionHash,
        transactionIndex: _transactionIndex,
        ...log
      }) => log,
    )
  }

  test('default', async () => {
    const { fromBlock, toBlock } = await emitMixedTransfers(1n)

    const logs = await getContractEvents(client, {
      abi: combinedAbi,
      address: [usdcContractConfig.address, baycContractConfig.address],
      eventName: 'Transfer',
      fromBlock,
      toBlock,
    })

    expect(snapshotLogs(logs)).toMatchInlineSnapshot(`
      [
        {
          "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          "args": {
            "from": "0x5414d89a8bF7E99d732BC52f3e6A3Ef461c0C078",
            "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
            "value": 1n,
          },
          "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "eventName": "Transfer",
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000005414d89a8bf7e99d732bc52f3e6a3ef461c0c078",
            "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          ],
        },
        {
          "address": "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
          "args": {
            "from": "0x46EFbAedc92067E6d60E84ED6395099723252496",
            "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
            "tokenId": 1n,
          },
          "data": "0x",
          "eventName": "Transfer",
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x00000000000000000000000046efbaedc92067e6d60e84ed6395099723252496",
            "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
            "0x0000000000000000000000000000000000000000000000000000000000000001",
          ],
        },
      ]
    `)
  })

  test('args: strict, ERC-721 ABI first', async () => {
    const { fromBlock, toBlock } = await emitMixedTransfers(4n)

    const logs = await getContractEvents(client, {
      abi: combinedAbi721First,
      address: [usdcContractConfig.address, baycContractConfig.address],
      eventName: 'Transfer',
      fromBlock,
      toBlock,
      strict: true,
    })

    expect(snapshotLogs(logs)).toMatchInlineSnapshot(`
      [
        {
          "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          "args": {
            "from": "0x5414d89a8bF7E99d732BC52f3e6A3Ef461c0C078",
            "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
            "value": 1n,
          },
          "data": "0x0000000000000000000000000000000000000000000000000000000000000001",
          "eventName": "Transfer",
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000005414d89a8bf7e99d732bc52f3e6a3ef461c0c078",
            "0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          ],
        },
        {
          "address": "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
          "args": {
            "from": "0x3b0C3Da5Da1041400ce8917B698a0fB83a0b4467",
            "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
            "tokenId": 4n,
          },
          "data": "0x",
          "eventName": "Transfer",
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000003b0c3da5da1041400ce8917b698a0fb83a0b4467",
            "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
            "0x0000000000000000000000000000000000000000000000000000000000000004",
          ],
        },
      ]
    `)
  })

  test('args: eventName + args, identical selectors', async () => {
    const { fromBlock, toBlock } = await emitMixedTransfers(5n)

    const logs = await getContractEvents(client, {
      abi: combinedAbi,
      address: [usdcContractConfig.address, baycContractConfig.address],
      eventName: 'Transfer',
      args: {
        to: accounts[1].address,
      },
      fromBlock,
      toBlock,
    })

    expect(snapshotLogs(logs)).toMatchInlineSnapshot(`
      [
        {
          "address": "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
          "args": {
            "from": "0x7eb413211a9DE1cd2FE8b8Bb6055636c43F7d206",
            "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
            "tokenId": 5n,
          },
          "data": "0x",
          "eventName": "Transfer",
          "removed": false,
          "topics": [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000007eb413211a9de1cd2fe8b8bb6055636c43f7d206",
            "0x00000000000000000000000070997970c51812dc3a010c7d01b50e0d17dc79c8",
            "0x0000000000000000000000000000000000000000000000000000000000000005",
          ],
        },
      ]
    `)
  })
})

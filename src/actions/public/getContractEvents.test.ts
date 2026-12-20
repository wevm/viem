import { beforeAll, expect, test } from 'vitest'

import {
  baycContractConfig,
  daiContractConfig,
  erc20Abi,
  usdcContractConfig,
} from '~test/abis.js'
import { anvilMainnet } from '~test/anvil.js'
import { accounts, address } from '~test/constants.js'
import { type Address, erc721Abi, getAddress } from '../../index.js'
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

test('args: eventName with events that share its selector', async () => {
  const owner = await readContract(client, {
    ...baycContractConfig,
    functionName: 'ownerOf',
    args: [1n],
  })
  await impersonateAccount(client, { address: owner })
  await setBalance(client, { address: owner, value: 10000000000000000000000n })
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
    args: [owner, accounts[1].address, 1n],
    account: owner,
  })
  await mine(client, { blocks: 1 })

  // ERC-20 and ERC-721 `Transfer` share a selector, so each log must decode
  // against its own layout, whichever ABI comes first.
  const get = async (
    abi: readonly unknown[],
    options: { args?: { to: Address }; strict?: boolean } = {},
  ) =>
    (
      await getContractEvents(client, {
        abi: abi as typeof erc20Abi,
        address: [usdcContractConfig.address, baycContractConfig.address],
        eventName: 'Transfer',
        fromBlock,
        ...options,
      })
    ).map(({ address, args }) => ({ address, args }))

  expect({
    erc20First: await get([...erc20Abi, ...erc721Abi]),
    erc721FirstStrict: await get([...erc721Abi, ...erc20Abi], {
      strict: true,
    }),
    args: await get([...erc20Abi, ...erc721Abi], {
      args: { to: accounts[1].address },
    }),
  }).toMatchInlineSnapshot(`
    {
      "args": [
        {
          "address": "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
          "args": {
            "from": "0x46EFbAedc92067E6d60E84ED6395099723252496",
            "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
            "tokenId": 1n,
          },
        },
      ],
      "erc20First": [
        {
          "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          "args": {
            "from": "0x5414d89a8bF7E99d732BC52f3e6A3Ef461c0C078",
            "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
            "value": 1n,
          },
        },
        {
          "address": "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
          "args": {
            "from": "0x46EFbAedc92067E6d60E84ED6395099723252496",
            "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
            "tokenId": 1n,
          },
        },
      ],
      "erc721FirstStrict": [
        {
          "address": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
          "args": {
            "from": "0x5414d89a8bF7E99d732BC52f3e6A3Ef461c0C078",
            "to": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
            "value": 1n,
          },
        },
        {
          "address": "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
          "args": {
            "from": "0x46EFbAedc92067E6d60E84ED6395099723252496",
            "to": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
            "tokenId": 1n,
          },
        },
      ],
    }
  `)
})

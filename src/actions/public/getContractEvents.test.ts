import { type Abi, type Address, erc721Abi, getAddress, parseAbi } from 'viem'
import {
  getBlockNumber,
  getTransactionReceipt,
  readContract,
  sendTransaction,
  setBalance,
  writeContract,
} from 'viem/actions'
import { beforeAll, expect, test } from 'vitest'
import {
  baycContractConfig,
  daiContractConfig,
  erc20Abi,
  usdcContractConfig,
} from '~test/abis.js'
import { anvilMainnet } from '~test/anvil.js'
import { accounts, address } from '~test/constants.js'
import { impersonateAccount } from '../test/impersonateAccount.js'
import { mine } from '../test/mine.js'
import { getContractEvents } from './getContractEvents.js'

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

test('args: eventName that selects an anonymous event', async () => {
  // Deploys a contract that emits its calldata as three topics and one word of
  // data, which only the anonymous `Foo` below describes.
  const deployHash = await sendTransaction(client, {
    account: accounts[0].address,
    data: '0x60138060095f395ff3602060605f376040356020355f3560205fa300',
  })
  await mine(client, { blocks: 1 })
  const { blockNumber, contractAddress } = await getTransactionReceipt(client, {
    hash: deployHash,
  })
  await sendTransaction(client, {
    account: accounts[0].address,
    to: contractAddress!,
    data: `0x${[1, 2, 3, 4].map((n) => n.toString(16).padStart(64, '0')).join('')}`,
  })
  await mine(client, { blocks: 1 })

  const logs = await getContractEvents(client, {
    abi: [
      {
        type: 'event',
        name: 'Foo',
        anonymous: true,
        inputs: [
          { name: 'a', type: 'uint256', indexed: true },
          { name: 'b', type: 'uint256', indexed: true },
          { name: 'c', type: 'uint256', indexed: true },
          { name: 'd', type: 'uint256', indexed: false },
        ],
      },
      {
        type: 'event',
        name: 'Foo',
        inputs: [
          { name: 'from', type: 'address', indexed: true },
          { name: 'to', type: 'address', indexed: true },
          { name: 'value', type: 'uint256', indexed: false },
        ],
      },
    ],
    address: contractAddress!,
    eventName: 'Foo',
    fromBlock: blockNumber,
  })

  expect(logs.map(({ args }) => args)).toMatchInlineSnapshot(`
    [
      {
        "a": 1n,
        "b": 2n,
        "c": 3n,
        "d": 4n,
      },
    ]
  `)
})

test('args: event with an unnamed input', async () => {
  const parameters = {
    // `PairCreated` with the input names of the published Uniswap V2 factory ABI.
    abi: [
      {
        anonymous: false,
        inputs: [
          { indexed: true, name: 'token0', type: 'address' },
          { indexed: true, name: 'token1', type: 'address' },
          { indexed: false, name: 'pair', type: 'address' },
          { indexed: false, name: '', type: 'uint256' },
        ],
        name: 'PairCreated',
        type: 'event',
      },
    ],
    address: '0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f',
    args: {
      token0: '0x288a7a1dc88b6f993b574e0dee12a412153e48a1',
      token1: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
    },
    eventName: 'PairCreated',
    fromBlock: 22263268n,
    toBlock: 22263268n,
  } as const

  const logs = await getContractEvents(client, parameters)
  const strictLogs = await getContractEvents(client, {
    ...parameters,
    strict: true,
  })

  expect(strictLogs).toEqual(logs)
  // `blockTimestamp` depends on the fork's upstream node.
  expect(
    logs.map(({ blockTimestamp: _blockTimestamp, ...log }) => log),
  ).toMatchInlineSnapshot(`
    [
      {
        "address": "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f",
        "args": [
          "0x288a7A1dc88b6f993B574e0Dee12A412153e48A1",
          "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
          "0x080829576b82B1De8De7F6c65b85345E696E0bE2",
          414120n,
        ],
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

test('args: eventName shared with a function and an error', async () => {
  const logs = await getContractEvents(client, {
    abi: parseAbi([
      'function PairCreated(address token0) view returns (address)',
      'error PairCreated(address token0)',
      'event PairCreated(address indexed token0, address indexed token1, address pair, uint256 length)',
    ]),
    address: '0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f',
    args: { token0: '0x288a7a1dc88b6f993b574e0dee12a412153e48a1' },
    eventName: 'PairCreated',
    fromBlock: 22263268n,
    toBlock: 22263268n,
  })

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

test('error: event not found', async () => {
  const abi: Abi = parseAbi(['function foo()'])

  await expect(() =>
    getContractEvents(client, { abi, eventName: 'bar' }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [AbiEventNotFoundError: Event "bar" not found on ABI.
    Make sure you are using the correct ABI and that the event exists on it.

    Docs: https://viem.sh/docs/contract/getContractEvents
    Version: viem@x.y.z]
  `)
  await expect(() =>
    getContractEvents(client, { abi, eventName: 'foo' }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [AbiEventNotFoundError: Event "foo" not found on ABI.
    Make sure you are using the correct ABI and that the event exists on it.

    Docs: https://viem.sh/docs/contract/getContractEvents
    Version: viem@x.y.z]
  `)
})

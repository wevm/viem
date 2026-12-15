import type { Address } from 'abitype'
import { expect, test } from 'vitest'
import { anvilZksync } from '~test/anvil.js'
import {
  getZksyncMockProvider,
  mockAccountBalances,
  mockAddress,
  mockAddresses,
  mockBaseTokenL1Address,
  mockedGasEstimation,
  mockedL1BatchNumber,
  mockMainContractAddress,
  mockProofValues,
  mockRequestReturnData,
  mockTestnetPaymasterAddress,
} from '~test/zksync.js'
import { createPublicClient } from '../../clients/createPublicClient.js'
import { custom } from '../../clients/transports/custom.js'
import type { EIP1193RequestFn } from '../../types/eip1193.js'
import { padHex } from '../../utils/data/pad.js'
import { estimateFee } from '../actions/estimateFee.js'
import { estimateGasL1ToL2 } from '../actions/estimateGasL1ToL2.js'
import type { GetAllBalancesReturnType } from '../actions/getAllBalances.js'
import { getLogProof } from '../actions/getLogProof.js'
import { getTransactionDetails } from '../actions/getTransactionDetails.js'
import { zksyncLocalNode } from '../chains.js'
import { publicActionsL2 } from './publicL2.js'

const mockedZksyncClient = createPublicClient({
  transport: custom(
    getZksyncMockProvider(async ({ method }) => mockRequestReturnData(method)),
  ),
  chain: zksyncLocalNode,
}).extend(publicActionsL2())

test('getL1ChainId', async () => {
  const chainId = await mockedZksyncClient.getL1ChainId()
  expect(chainId).to.be.equal('0x9')
})

test('getDefaultBridgeAddresses', async () => {
  const addresses = await mockedZksyncClient.getDefaultBridgeAddresses()

  const returnedAddresses = {
    erc20L1: '0xbe270c78209cfda84310230aaa82e18936310b2e',
    l1NativeTokenVault: '0xeC1D6d4A357bd65226eBa599812ba4fDA5514F47',
    l1Nullifier: '0xFb2fdA7D9377F98a6cbD7A61C9f69575c8E947b6',
    sharedL1: '0x648afeaf09a3db988ac41b786001235bbdbc7640',
    sharedL2: '0xfd61c893b903fa133908ce83dfef67c4c2350dd8',
  }

  expect(addresses).to.deep.equal(returnedAddresses)
})

test('getTestnetPaymasterAddress', async () => {
  const address = await mockedZksyncClient.getTestnetPaymasterAddress()
  expect(address).to.equal(mockTestnetPaymasterAddress)
})

test('getMainContractAddress', async () => {
  const mainContractAddress = await mockedZksyncClient.getMainContractAddress()
  expect(mainContractAddress).to.equal(mockMainContractAddress)
})

test('getAllBalances', async () => {
  const balances = await mockedZksyncClient.getAllBalances({
    account: mockAddress,
  })

  const mockAccountBalancesBigInt: GetAllBalancesReturnType = {}
  const entries = Object.entries(mockAccountBalances)
  for (const [key, value] of entries) {
    mockAccountBalancesBigInt[key as Address] = BigInt(value)
  }

  expect(balances).to.deep.equal(mockAccountBalancesBigInt)
})

test('getRawBlockTransaction', async () => {
  const result = await mockedZksyncClient.getRawBlockTransaction({
    number: 1,
  })
  expect(result).toMatchInlineSnapshot(`
    [
      {
        "commonData": {
          "L1": {
            "canonicalTxHash": "0x9376f805ccd40186a73672a4d0db064060956e70c4ae486ab205291986439343",
            "deadlineBlock": 0,
            "ethBlock": 125,
            "ethHash": "0x0000000000000000000000000000000000000000000000000000000000000000",
            "fullFee": "0x0",
            "gasLimit": "0x44aa200",
            "gasPerPubdataLimit": "0x320",
            "layer2TipFee": "0x0",
            "maxFeePerGas": "0x1dcd6500",
            "opProcessingType": "Common",
            "priorityQueueType": "Deque",
            "refundRecipient": "0xde03a0b5963f75f1c8485b355ff6d30f3093bde7",
            "sender": "0xde03a0b5963f75f1c8485b355ff6d30f3093bde7",
            "serialId": 0,
            "toMint": "0x7fe5cf2bea0000",
          },
          "L2": {
            "fee": {
              "gasLimit": "0x2803d",
              "gasPerPubdataLimit": "0x42",
              "maxFeePerGas": "0xee6b280",
              "maxPriorityFeePerGas": "0x0",
            },
            "initiatorAddress": "0x000000000000000000000000000000000000800b",
            "input": {
              "data": {},
              "hash": "0x",
            },
            "nonce": 0,
            "paymasterParams": {
              "paymaster": "0x0a67078A35745947A37A552174aFe724D8180c25",
              "paymasterInput": {},
            },
            "signature": {},
            "transactionType": "ProtocolUpgrade",
          },
        },
        "execute": {
          "calldata": "0xef0e2ff4000000000000000000000000000000000000000000000000000000000000010e",
          "contractAddress": "0x000000000000000000000000000000000000800b",
          "factoryDeps": "0x",
          "value": 0n,
        },
        "rawBytes": "",
        "receivedTimestampMs": 1713436617435,
      },
    ]
  `)
})

test('getL1BatchDetails', async () => {
  const details = await mockedZksyncClient.getL1BatchDetails({
    number: 0,
  })
  expect(details).toMatchInlineSnapshot(`
    {
      "baseSystemContractsHashes": {
        "bootloader": "0x010008bb22aea1e22373cb8d807b15c67eedd65523e9cba4cc556adfa504f7b8",
        "default_aa": "0x01000563a7f32f1d97b4697f3bc996132433314b9b17351a7f7cd6073f618569",
      },
      "commitTxHash": "0x33143afba6c91f77d18b0d7a50248e6255461ec0e0cd80a06d3bd86f2686768c",
      "committedAt": 2023-02-14T14:30:03.759Z,
      "executeTxHash": null,
      "executedAt": null,
      "l1BatchNumber": 0,
      "l1GasPrice": 0,
      "l1TxCount": 0,
      "l2FairGasPrice": 0,
      "l2TxCount": 0,
      "number": 0,
      "proveTxHash": "0x424cdbfb877178a909fbbe6dca6ef131a752e6c91c8b24470d919e30c06e3692",
      "provenAt": 2023-02-14T20:58:59.848Z,
      "status": "verified",
      "timestamp": 0,
    }
  `)
})

test('getL1BatchBlockRange', async () => {
  const blockRange = await mockedZksyncClient.getL1BatchBlockRange({
    l1BatchNumber: 0,
  })
  expect(blockRange).toMatchInlineSnapshot(`
    [
      0,
      5,
    ]
  `)
})

test('getL1BatchNumber', async () => {
  const number = await mockedZksyncClient.getL1BatchNumber()
  expect(number).to.be.equal(mockedL1BatchNumber)
})

test('getBridgehubContract', async () => {
  const bridgeHubContractAddress =
    await mockedZksyncClient.getBridgehubContractAddress()
  expect(bridgeHubContractAddress).to.equal(mockAddress)
})

test('getBaseTokenL1Address', async () => {
  const address = await mockedZksyncClient.getBaseTokenL1Address()
  expect(address).to.equal(mockBaseTokenL1Address)
})

test('estimateFee', async () => {
  const fee = await estimateFee(mockedZksyncClient, {
    account: mockAddress,
  })

  expect(fee).toMatchInlineSnapshot(`
    {
      "gasLimit": 163901n,
      "gasPerPubdataLimit": 66n,
      "maxFeePerGas": 250000000n,
      "maxPriorityFeePerGas": 0n,
    }
  `)
})

test('estimateGasL1ToL2', async () => {
  const gas = await estimateGasL1ToL2(mockedZksyncClient, {
    account: mockAddress,
    to: '0xa61464658AfeAf65CccaaFD3a512b69A83B77618',
    value: 70n,
  })

  expect(gas).to.deep.equal(mockedGasEstimation)
})

test('getTransactionDetails', async () => {
  const details = await getTransactionDetails(mockedZksyncClient, {
    txHash:
      '0xcf89f4076eae08127daa1b2b9bab94a910d232b4a78b116554f7b29af19e35a4',
  })
  expect(details).toMatchInlineSnapshot(`
    {
      "ethCommitTxHash": "0x33143afba6c91f77d18b0d7a50248e6255461ec0e0cd80a06d3bd86f2686768c",
      "ethExecuteTxHash": null,
      "ethProveTxHash": null,
      "fee": 10n,
      "gasPerPubdata": 50000n,
      "initiatorAddress": "0x000000000000000000000000000000000000800b",
      "isL1Originated": true,
      "receivedAt": 2024-04-18T10:36:57.435Z,
      "status": "validated",
    }
  `)
})

test('getLogProof', async () => {
  const fee = await getLogProof(mockedZksyncClient, {
    txHash: '0x',
    index: 5,
  })

  expect(fee).to.deep.equal(mockProofValues)
})

test.skip('getL2TokenAddress', async () => {
  const daiL1 = '0x70a0F165d6f8054d0d0CF8dFd4DD2005f0AF6B55'
  const daiL2 = '0xFC073319977e314F251EAE6ae6bE76B0B3BAeeCF'
  const client = anvilZksync.getClient()

  client.request = (async ({ method, params }) => {
    if (method === 'eth_call') return padHex(daiL2)
    if (method === 'eth_estimateGas') return 158774n
    if (method === 'zks_getBridgeContracts') return mockAddresses
    if (method === 'zks_getBaseTokenL1Address') return mockBaseTokenL1Address
    return anvilZksync.getClient().request({ method, params } as any)
  }) as EIP1193RequestFn

  const zksyncClient = client.extend(publicActionsL2())

  expect(
    await zksyncClient.getL2TokenAddress({
      token: daiL1,
    }),
  ).toBeDefined()
})

test.skip('getL1TokenAddress', async () => {
  const daiL1 = '0x70a0F165d6f8054d0d0CF8dFd4DD2005f0AF6B55'
  const daiL2 = '0xFC073319977e314F251EAE6ae6bE76B0B3BAeeCF'
  const client = anvilZksync.getClient()

  client.request = (async ({ method, params }) => {
    if (method === 'eth_call') return padHex(daiL1)
    if (method === 'eth_estimateGas') return 158774n
    if (method === 'zks_getBridgeContracts') return mockAddresses
    return anvilZksync.getClient().request({ method, params } as any)
  }) as EIP1193RequestFn

  const zksyncClient = client.extend(publicActionsL2())

  expect(
    await zksyncClient.getL1TokenAddress({
      token: daiL2,
    }),
  ).toBeDefined()
})

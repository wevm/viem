import * as Http from 'node:http'
import { setTimeout } from 'node:timers/promises'
import { createRequestListener } from '@remix-run/node-fetch-server'
import { Hex, RpcRequest, RpcResponse, Value, WebCryptoP256 } from 'ox'
import {
  AuthorizationTempo,
  KeyAuthorization,
  Period,
  SignatureEnvelope,
  TxEnvelopeTempo,
} from 'ox/tempo'
import {
  createClientResolver,
  hashMessage,
  hexToBytes,
  keccak256,
  maxUint256,
  parseSignature,
  type Transport,
  toHex,
  http as viem_http,
} from 'viem'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import {
  fillTransaction,
  getCode,
  getTransaction,
  getTransactionCount,
  prepareTransactionRequest,
  sendRawTransaction,
  sendRawTransactionSync,
  sendTransaction,
  sendTransactionSync,
  signTransaction,
  verifyHash,
  verifyMessage,
  verifyTypedData,
  waitForTransactionReceipt,
} from 'viem/actions'
import { tempoLocalnet } from 'viem/chains'
import {
  Account,
  AccountConfig,
  AccountOperation,
  Actions,
  createClient,
  MlDsa65,
  P256,
  Relay,
  SlhDsaShake128s,
  Store,
  Transaction,
  withRelay,
} from 'viem/tempo'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import {
  accounts,
  addresses,
  chain,
  feeToken,
  getClient,
  http,
  mlDsa,
  nodeEnv,
  setupFeeToken,
  slhDsa,
  tokens,
} from '~test/tempo/config.js'
import * as Prool from '~test/tempo/prool.js'
import { withResolvers } from '../utils/promise/withResolvers.js'
import * as OperationStore from './accounts/Operation.js'
import { withFeePayer } from './Transport.js'

const client = getClient()

/** Spending limits covering both fee tokens (pathUsd + alphaUsd). */
function feeTokenLimits(limit: bigint, period?: number) {
  return [
    { token: addresses.pathUsd, limit, ...(period != null && { period }) },
    { token: addresses.alphaUsd, limit, ...(period != null && { period }) },
  ]
}

describe.runIf(nodeEnv === 'testnet')('zone.encryptedDeposit.prepare', () => {
  test('default', async () => {
    const prepared = await Actions.zone.encryptedDeposit.prepare(client, {
      amount: 1n,
      memo: Hex.fromNumber(1n, { size: 32 }),
      recipient: accounts[0].address,
      sender: accounts[0].address,
      tempoRefundRecipient: accounts[0].address,
      token: addresses.pathUsd,
      zoneId: 3,
    })

    expect(prepared.amount).toBe(1n)
    expect(prepared.tempoRefundRecipient).toBe(accounts[0].address)
    expect(prepared.chainId).toBe(chain.id)
    expect(prepared.encrypted.ciphertext).toBeDefined()
    expect(prepared.encrypted.ephemeralPubkeyX).toBeDefined()
    expect(prepared.encrypted.nonce).toBeDefined()
    expect(prepared.encrypted.tag).toBeDefined()
    expect(prepared.keyIndex).toBeGreaterThanOrEqual(0n)
    expect(prepared.portalAddress).toBeDefined()
    expect(prepared.token).toBe(addresses.pathUsd)
    expect(prepared.zoneId).toBe(3)
  })
})

describe('sendTransaction', () => {
  test('default', async () => {
    const account = accounts[0]

    const hash = await sendTransaction(client, {
      account,
      data: '0xdeadbeef',
      to: '0x0000000000000000000000000000000000000000',
    })
    await waitForTransactionReceipt(client, { hash })

    const {
      blockHash,
      blockNumber,
      blockTimestamp: _blockTimestamp,
      chainId,
      from,
      gas,
      gasPrice,
      hash: hash_,
      keyAuthorization: __,
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce,
      r,
      s,
      v,
      yParity,
      transactionIndex,
      ...transaction
    } = await getTransaction(client, { hash })

    expect(blockHash).toBeDefined()
    expect(blockNumber).toBeDefined()
    expect(chainId).toBeDefined()
    expect(from).toBe(account.address.toLowerCase())
    expect(gas).toBeDefined()
    expect(gasPrice).toBeDefined()
    expect(hash_).toBe(hash)
    expect(maxFeePerGas).toBeDefined()
    expect(maxPriorityFeePerGas).toBeDefined()
    expect(nonce).toBeDefined()
    expect(r).toBeDefined()
    expect(s).toBeDefined()
    expect(v).toBeDefined()
    expect(yParity).toBeDefined()
    expect(transactionIndex).toBeDefined()
    expect(transaction).toMatchInlineSnapshot(`
      {
        "accessList": [],
        "input": "0xdeadbeef",
        "to": "0x0000000000000000000000000000000000000000",
        "type": "eip1559",
        "typeHex": "0x2",
        "value": 0n,
      }
    `)
  })

  test('behavior: with `feeToken`', async () => {
    const account = accounts[0]

    const hash = await sendTransaction(client, {
      account,
      data: '0xdeadbeef',
      feeToken,
      to: '0x0000000000000000000000000000000000000000',
    })
    await waitForTransactionReceipt(client, { hash })

    const {
      blockHash,
      blockNumber,
      blockTimestamp: _blockTimestamp,
      chainId,
      feeToken: feeToken_,
      from,
      gas,
      gasPrice,
      hash: hash_,
      keyAuthorization: __,
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce,
      nonceKey,
      signature,
      transactionIndex,
      validBefore,
      ...transaction
    } = await getTransaction(client, { hash })

    expect(blockHash).toBeDefined()
    expect(blockNumber).toBeDefined()
    expect(chainId).toBeDefined()
    expect(feeToken_).toBe(feeToken)
    expect(from).toBe(account.address.toLowerCase())
    expect(gas).toBeDefined()
    expect(gasPrice).toBeDefined()
    expect(hash_).toBe(hash)
    expect(maxFeePerGas).toBeDefined()
    expect(maxPriorityFeePerGas).toBeDefined()
    expect(nonce).toBeDefined()
    expect(nonceKey).toBeDefined()
    expect(signature).toBeDefined()
    expect(transactionIndex).toBeDefined()
    expect(validBefore).toBeNull()
    expect(transaction).toMatchInlineSnapshot(`
      {
        "accessList": [],
        "authorizationList": [],
        "calls": [
          {
            "data": "0xdeadbeef",
            "to": "0x0000000000000000000000000000000000000000",
            "value": 0n,
          },
        ],
        "data": undefined,
        "feePayerSignature": undefined,
        "operation": undefined,
        "type": "tempo",
        "typeHex": "0x76",
        "validAfter": null,
        "value": 0n,
      }
    `)
  })

  test('behavior: with `feeToken` (chain)', async () => {
    const client = getClient({
      account: accounts[0],
      chain: chain.extend({
        feeToken,
      }),
    })

    const hash = await sendTransaction(client, {
      data: '0xdeadbeef',
      to: '0x0000000000000000000000000000000000000000',
    })
    await waitForTransactionReceipt(client, { hash })

    const {
      blockHash,
      blockNumber,
      blockTimestamp: _blockTimestamp,
      chainId,
      feeToken: feeToken_,
      from,
      gas,
      gasPrice,
      hash: hash_,
      keyAuthorization: __,
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce,
      nonceKey,
      signature,
      transactionIndex,
      validBefore,
      ...transaction
    } = await getTransaction(client, { hash })

    expect(blockHash).toBeDefined()
    expect(blockNumber).toBeDefined()
    expect(chainId).toBeDefined()
    expect(feeToken_).toBe(feeToken)
    expect(from).toBe(accounts[0].address.toLowerCase())
    expect(gas).toBeDefined()
    expect(gasPrice).toBeDefined()
    expect(hash_).toBe(hash)
    expect(maxFeePerGas).toBeDefined()
    expect(maxPriorityFeePerGas).toBeDefined()
    expect(nonce).toBeDefined()
    expect(nonceKey).toBeDefined()
    expect(signature).toBeDefined()
    expect(transactionIndex).toBeDefined()
    expect(validBefore).toBeNull()
    expect(transaction).toMatchInlineSnapshot(`
      {
        "accessList": [],
        "authorizationList": [],
        "calls": [
          {
            "data": "0xdeadbeef",
            "to": "0x0000000000000000000000000000000000000000",
            "value": 0n,
          },
        ],
        "data": undefined,
        "feePayerSignature": undefined,
        "operation": undefined,
        "type": "tempo",
        "typeHex": "0x76",
        "validAfter": null,
        "value": 0n,
      }
    `)
  })

  test('behavior: with `calls`', async () => {
    const account = accounts[0]

    const hash = await sendTransaction(client, {
      account,
      calls: [
        Actions.token.create.call(client, {
          admin: accounts[0].address,
          currency: 'USD',
          name: 'Test Token 3',
          symbol: 'TEST3',
        }),
      ],
    })
    await waitForTransactionReceipt(client, { hash })

    const {
      blockHash,
      blockNumber,
      blockTimestamp: _blockTimestamp,
      calls,
      chainId,
      feeToken: ___,
      from,
      gas,
      gasPrice,
      hash: hash_,
      keyAuthorization: __,
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce,
      nonceKey,
      signature,
      transactionIndex,
      validBefore,
      ...transaction
    } = await getTransaction(client, { hash })

    expect(blockHash).toBeDefined()
    expect(blockNumber).toBeDefined()
    expect(calls?.length).toBe(1)
    expect(chainId).toBeDefined()
    expect(from).toBe(account.address.toLowerCase())
    expect(gas).toBeDefined()
    expect(gasPrice).toBeDefined()
    expect(hash_).toBe(hash)
    expect(maxFeePerGas).toBeDefined()
    expect(maxPriorityFeePerGas).toBeDefined()
    expect(nonce).toBeDefined()
    expect(nonceKey).toBeDefined()
    expect(signature).toBeDefined()
    expect(transactionIndex).toBeDefined()
    expect(validBefore).toBeNull()
    expect(transaction).toMatchInlineSnapshot(`
      {
        "accessList": [],
        "authorizationList": [],
        "data": undefined,
        "feePayerSignature": undefined,
        "operation": undefined,
        "type": "tempo",
        "typeHex": "0x76",
        "validAfter": null,
        "value": 0n,
      }
    `)
  })

  test('behavior: with a Tempo `authorizationList` and `calls`', async () => {
    const authority = privateKeyToAccount(generatePrivateKey())
    const authorization = await authority.signAuthorization({
      address: '0x0000000000000000000000000000000000000001',
      chainId: chain.id,
      nonce: 0,
    })

    const receipt = await sendTransactionSync(client, {
      account: accounts[0],
      authorizationList: [
        AuthorizationTempo.from(
          {
            address: authorization.address,
            chainId: chain.id,
            nonce: 0n,
          },
          {
            signature: SignatureEnvelope.from({
              r: BigInt(authorization.r),
              s: BigInt(authorization.s),
              yParity: authorization.yParity!,
            }),
          },
        ),
      ],
      calls: [{ to: accounts[1].address }],
      feeToken,
    })

    expect(receipt.status).toBe('success')
    const { authorizationList } = await getTransaction(client, {
      hash: receipt.transactionHash,
    })
    expect(authorizationList?.length).toBe(1)
  })

  test('behavior: with `feePayer`', async () => {
    const account = privateKeyToAccount(generatePrivateKey())
    const feePayer = accounts[0]

    const hash = await sendTransaction(client, {
      account,
      feePayer,
      to: '0x0000000000000000000000000000000000000000',
    })
    await waitForTransactionReceipt(client, { hash })

    const {
      blockHash,
      blockNumber,
      blockTimestamp: _blockTimestamp,
      chainId,
      feePayerSignature,
      feeToken: ___,
      from,
      gas,
      gasPrice,
      hash: hash_,
      keyAuthorization: __,
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce,
      nonceKey,
      signature,
      transactionIndex,
      validAfter,
      validBefore,
      ...transaction
    } = await getTransaction(client, { hash })

    expect(blockHash).toBeDefined()
    expect(blockNumber).toBeDefined()
    expect(chainId).toBeDefined()
    expect(feePayerSignature).toBeDefined()
    expect(from).toBe(account.address.toLowerCase())
    expect(gas).toBeDefined()
    expect(gasPrice).toBeDefined()
    expect(hash_).toBe(hash)
    expect(maxFeePerGas).toBeDefined()
    expect(maxPriorityFeePerGas).toBeDefined()
    expect(nonce).toBeDefined()
    expect(nonceKey).toBeDefined()
    expect(signature).toBeDefined()
    expect(transactionIndex).toBeDefined()
    expect(validAfter).toBeNull()
    expect(validBefore).toBeTypeOf('number')
    expect(transaction).toMatchInlineSnapshot(`
      {
        "accessList": [],
        "authorizationList": [],
        "calls": [
          {
            "data": "0x",
            "to": "0x0000000000000000000000000000000000000000",
            "value": 0n,
          },
        ],
        "data": undefined,
        "operation": undefined,
        "type": "tempo",
        "typeHex": "0x76",
        "value": 0n,
      }
    `)
  })

  test('behavior: deploy contract', async () => {
    const account = accounts[0]
    const receipt = await sendTransactionSync(client, {
      account,
      data: '0x608060405234801561001057600080fd5b50610ee0806100206000396000f3fe6080604052600436106100f35760003560e01c80634d2301cc1161008a578063a8b0574e11610059578063a8b0574e1461025a578063bce38bd714610275578063c3077fa914610288578063ee82ac5e1461029b57600080fd5b80634d2301cc146101ec57806372425d9d1461022157806382ad56cb1461023457806386d516e81461024757600080fd5b80633408e470116100c65780633408e47014610191578063399542e9146101a45780633e64a696146101c657806342cbb15c146101d957600080fd5b80630f28c97d146100f8578063174dea711461011a578063252dba421461013a57806327e86d6e1461015b575b600080fd5b34801561010457600080fd5b50425b6040519081526020015b60405180910390f35b61012d610128366004610a85565b6102ba565b6040516101119190610bbe565b61014d610148366004610a85565b6104ef565b604051610111929190610bd8565b34801561016757600080fd5b50437fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff0140610107565b34801561019d57600080fd5b5046610107565b6101b76101b2366004610c60565b610690565b60405161011193929190610cba565b3480156101d257600080fd5b5048610107565b3480156101e557600080fd5b5043610107565b3480156101f857600080fd5b50610107610207366004610ce2565b73ffffffffffffffffffffffffffffffffffffffff163190565b34801561022d57600080fd5b5044610107565b61012d610242366004610a85565b6106ab565b34801561025357600080fd5b5045610107565b34801561026657600080fd5b50604051418152602001610111565b61012d610283366004610c60565b61085a565b6101b7610296366004610a85565b610a1a565b3480156102a757600080fd5b506101076102b6366004610d18565b4090565b60606000828067ffffffffffffffff8111156102d8576102d8610d31565b60405190808252806020026020018201604052801561031e57816020015b6040805180820190915260008152606060208201528152602001906001900390816102f65790505b5092503660005b8281101561047757600085828151811061034157610341610d60565b6020026020010151905087878381811061035d5761035d610d60565b905060200281019061036f9190610d8f565b6040810135958601959093506103886020850185610ce2565b73ffffffffffffffffffffffffffffffffffffffff16816103ac6060870187610dcd565b6040516103ba929190610e32565b60006040518083038185875af1925050503d80600081146103f7576040519150601f19603f3d011682016040523d82523d6000602084013e6103fc565b606091505b50602080850191909152901515808452908501351761046d577f08c379a000000000000000000000000000000000000000000000000000000000600052602060045260176024527f4d756c746963616c6c333a2063616c6c206661696c656400000000000000000060445260846000fd5b5050600101610325565b508234146104e6576040517f08c379a000000000000000000000000000000000000000000000000000000000815260206004820152601a60248201527f4d756c746963616c6c333a2076616c7565206d69736d6174636800000000000060448201526064015b60405180910390fd5b50505092915050565b436060828067ffffffffffffffff81111561050c5761050c610d31565b60405190808252806020026020018201604052801561053f57816020015b606081526020019060019003908161052a5790505b5091503660005b8281101561068657600087878381811061056257610562610d60565b90506020028101906105749190610e42565b92506105836020840184610ce2565b73ffffffffffffffffffffffffffffffffffffffff166105a66020850185610dcd565b6040516105b4929190610e32565b6000604051808303816000865af19150503d80600081146105f1576040519150601f19603f3d011682016040523d82523d6000602084013e6105f6565b606091505b5086848151811061060957610609610d60565b602090810291909101015290508061067d576040517f08c379a000000000000000000000000000000000000000000000000000000000815260206004820152601760248201527f4d756c746963616c6c333a2063616c6c206661696c656400000000000000000060448201526064016104dd565b50600101610546565b5050509250929050565b43804060606106a086868661085a565b905093509350939050565b6060818067ffffffffffffffff8111156106c7576106c7610d31565b60405190808252806020026020018201604052801561070d57816020015b6040805180820190915260008152606060208201528152602001906001900390816106e55790505b5091503660005b828110156104e657600084828151811061073057610730610d60565b6020026020010151905086868381811061074c5761074c610d60565b905060200281019061075e9190610e76565b925061076d6020840184610ce2565b73ffffffffffffffffffffffffffffffffffffffff166107906040850185610dcd565b60405161079e929190610e32565b6000604051808303816000865af19150503d80600081146107db576040519150601f19603f3d011682016040523d82523d6000602084013e6107e0565b606091505b506020808401919091529015158083529084013517610851577f08c379a000000000000000000000000000000000000000000000000000000000600052602060045260176024527f4d756c746963616c6c333a2063616c6c206661696c656400000000000000000060445260646000fd5b50600101610714565b6060818067ffffffffffffffff81111561087657610876610d31565b6040519080825280602002602001820160405280156108bc57816020015b6040805180820190915260008152606060208201528152602001906001900390816108945790505b5091503660005b82811015610a105760008482815181106108df576108df610d60565b602002602001015190508686838181106108fb576108fb610d60565b905060200281019061090d9190610e42565b925061091c6020840184610ce2565b73ffffffffffffffffffffffffffffffffffffffff1661093f6020850185610dcd565b60405161094d929190610e32565b6000604051808303816000865af19150503d806000811461098a576040519150601f19603f3d011682016040523d82523d6000602084013e61098f565b606091505b506020830152151581528715610a07578051610a07576040517f08c379a000000000000000000000000000000000000000000000000000000000815260206004820152601760248201527f4d756c746963616c6c333a2063616c6c206661696c656400000000000000000060448201526064016104dd565b506001016108c3565b5050509392505050565b6000806060610a2b60018686610690565b919790965090945092505050565b60008083601f840112610a4b57600080fd5b50813567ffffffffffffffff811115610a6357600080fd5b6020830191508360208260051b8501011115610a7e57600080fd5b9250929050565b60008060208385031215610a9857600080fd5b823567ffffffffffffffff811115610aaf57600080fd5b610abb85828601610a39565b90969095509350505050565b6000815180845260005b81811015610aed57602081850181015186830182015201610ad1565b81811115610aff576000602083870101525b50601f017fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe0169290920160200192915050565b600082825180855260208086019550808260051b84010181860160005b84811015610bb1578583037fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe001895281518051151584528401516040858501819052610b9d81860183610ac7565b9a86019a9450505090830190600101610b4f565b5090979650505050505050565b602081526000610bd16020830184610b32565b9392505050565b600060408201848352602060408185015281855180845260608601915060608160051b870101935082870160005b82811015610c52577fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffa0888703018452610c40868351610ac7565b95509284019290840190600101610c06565b509398975050505050505050565b600080600060408486031215610c7557600080fd5b83358015158114610c8557600080fd5b9250602084013567ffffffffffffffff811115610ca157600080fd5b610cad86828701610a39565b9497909650939450505050565b838152826020820152606060408201526000610cd96060830184610b32565b95945050505050565b600060208284031215610cf457600080fd5b813573ffffffffffffffffffffffffffffffffffffffff81168114610bd157600080fd5b600060208284031215610d2a57600080fd5b5035919050565b7f4e487b7100000000000000000000000000000000000000000000000000000000600052604160045260246000fd5b7f4e487b7100000000000000000000000000000000000000000000000000000000600052603260045260246000fd5b600082357fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff81833603018112610dc357600080fd5b9190910192915050565b60008083357fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe1843603018112610e0257600080fd5b83018035915067ffffffffffffffff821115610e1d57600080fd5b602001915036819003821315610a7e57600080fd5b8183823760009101908152919050565b600082357fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc1833603018112610dc357600080fd5b600082357fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffa1833603018112610dc357600080fdfea2646970667358221220bb2b5c71a328032f97c676ae39a1ec2148d3e5d6f73d95e9b17910152d61f16264736f6c634300080c0033',
    })
    expect(receipt.contractAddress).toBeDefined()
  })

  test('behavior: deploy contract + `feeToken` (tempo tx)', async () => {
    const account = accounts[0]
    const receipt = await sendTransactionSync(client, {
      account,
      feeToken,
      data: '0x608060405234801561001057600080fd5b50610ee0806100206000396000f3fe6080604052600436106100f35760003560e01c80634d2301cc1161008a578063a8b0574e11610059578063a8b0574e1461025a578063bce38bd714610275578063c3077fa914610288578063ee82ac5e1461029b57600080fd5b80634d2301cc146101ec57806372425d9d1461022157806382ad56cb1461023457806386d516e81461024757600080fd5b80633408e470116100c65780633408e47014610191578063399542e9146101a45780633e64a696146101c657806342cbb15c146101d957600080fd5b80630f28c97d146100f8578063174dea711461011a578063252dba421461013a57806327e86d6e1461015b575b600080fd5b34801561010457600080fd5b50425b6040519081526020015b60405180910390f35b61012d610128366004610a85565b6102ba565b6040516101119190610bbe565b61014d610148366004610a85565b6104ef565b604051610111929190610bd8565b34801561016757600080fd5b50437fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff0140610107565b34801561019d57600080fd5b5046610107565b6101b76101b2366004610c60565b610690565b60405161011193929190610cba565b3480156101d257600080fd5b5048610107565b3480156101e557600080fd5b5043610107565b3480156101f857600080fd5b50610107610207366004610ce2565b73ffffffffffffffffffffffffffffffffffffffff163190565b34801561022d57600080fd5b5044610107565b61012d610242366004610a85565b6106ab565b34801561025357600080fd5b5045610107565b34801561026657600080fd5b50604051418152602001610111565b61012d610283366004610c60565b61085a565b6101b7610296366004610a85565b610a1a565b3480156102a757600080fd5b506101076102b6366004610d18565b4090565b60606000828067ffffffffffffffff8111156102d8576102d8610d31565b60405190808252806020026020018201604052801561031e57816020015b6040805180820190915260008152606060208201528152602001906001900390816102f65790505b5092503660005b8281101561047757600085828151811061034157610341610d60565b6020026020010151905087878381811061035d5761035d610d60565b905060200281019061036f9190610d8f565b6040810135958601959093506103886020850185610ce2565b73ffffffffffffffffffffffffffffffffffffffff16816103ac6060870187610dcd565b6040516103ba929190610e32565b60006040518083038185875af1925050503d80600081146103f7576040519150601f19603f3d011682016040523d82523d6000602084013e6103fc565b606091505b50602080850191909152901515808452908501351761046d577f08c379a000000000000000000000000000000000000000000000000000000000600052602060045260176024527f4d756c746963616c6c333a2063616c6c206661696c656400000000000000000060445260846000fd5b5050600101610325565b508234146104e6576040517f08c379a000000000000000000000000000000000000000000000000000000000815260206004820152601a60248201527f4d756c746963616c6c333a2076616c7565206d69736d6174636800000000000060448201526064015b60405180910390fd5b50505092915050565b436060828067ffffffffffffffff81111561050c5761050c610d31565b60405190808252806020026020018201604052801561053f57816020015b606081526020019060019003908161052a5790505b5091503660005b8281101561068657600087878381811061056257610562610d60565b90506020028101906105749190610e42565b92506105836020840184610ce2565b73ffffffffffffffffffffffffffffffffffffffff166105a66020850185610dcd565b6040516105b4929190610e32565b6000604051808303816000865af19150503d80600081146105f1576040519150601f19603f3d011682016040523d82523d6000602084013e6105f6565b606091505b5086848151811061060957610609610d60565b602090810291909101015290508061067d576040517f08c379a000000000000000000000000000000000000000000000000000000000815260206004820152601760248201527f4d756c746963616c6c333a2063616c6c206661696c656400000000000000000060448201526064016104dd565b50600101610546565b5050509250929050565b43804060606106a086868661085a565b905093509350939050565b6060818067ffffffffffffffff8111156106c7576106c7610d31565b60405190808252806020026020018201604052801561070d57816020015b6040805180820190915260008152606060208201528152602001906001900390816106e55790505b5091503660005b828110156104e657600084828151811061073057610730610d60565b6020026020010151905086868381811061074c5761074c610d60565b905060200281019061075e9190610e76565b925061076d6020840184610ce2565b73ffffffffffffffffffffffffffffffffffffffff166107906040850185610dcd565b60405161079e929190610e32565b6000604051808303816000865af19150503d80600081146107db576040519150601f19603f3d011682016040523d82523d6000602084013e6107e0565b606091505b506020808401919091529015158083529084013517610851577f08c379a000000000000000000000000000000000000000000000000000000000600052602060045260176024527f4d756c746963616c6c333a2063616c6c206661696c656400000000000000000060445260646000fd5b50600101610714565b6060818067ffffffffffffffff81111561087657610876610d31565b6040519080825280602002602001820160405280156108bc57816020015b6040805180820190915260008152606060208201528152602001906001900390816108945790505b5091503660005b82811015610a105760008482815181106108df576108df610d60565b602002602001015190508686838181106108fb576108fb610d60565b905060200281019061090d9190610e42565b925061091c6020840184610ce2565b73ffffffffffffffffffffffffffffffffffffffff1661093f6020850185610dcd565b60405161094d929190610e32565b6000604051808303816000865af19150503d806000811461098a576040519150601f19603f3d011682016040523d82523d6000602084013e61098f565b606091505b506020830152151581528715610a07578051610a07576040517f08c379a000000000000000000000000000000000000000000000000000000000815260206004820152601760248201527f4d756c746963616c6c333a2063616c6c206661696c656400000000000000000060448201526064016104dd565b506001016108c3565b5050509392505050565b6000806060610a2b60018686610690565b919790965090945092505050565b60008083601f840112610a4b57600080fd5b50813567ffffffffffffffff811115610a6357600080fd5b6020830191508360208260051b8501011115610a7e57600080fd5b9250929050565b60008060208385031215610a9857600080fd5b823567ffffffffffffffff811115610aaf57600080fd5b610abb85828601610a39565b90969095509350505050565b6000815180845260005b81811015610aed57602081850181015186830182015201610ad1565b81811115610aff576000602083870101525b50601f017fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe0169290920160200192915050565b600082825180855260208086019550808260051b84010181860160005b84811015610bb1578583037fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe001895281518051151584528401516040858501819052610b9d81860183610ac7565b9a86019a9450505090830190600101610b4f565b5090979650505050505050565b602081526000610bd16020830184610b32565b9392505050565b600060408201848352602060408185015281855180845260608601915060608160051b870101935082870160005b82811015610c52577fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffa0888703018452610c40868351610ac7565b95509284019290840190600101610c06565b509398975050505050505050565b600080600060408486031215610c7557600080fd5b83358015158114610c8557600080fd5b9250602084013567ffffffffffffffff811115610ca157600080fd5b610cad86828701610a39565b9497909650939450505050565b838152826020820152606060408201526000610cd96060830184610b32565b95945050505050565b600060208284031215610cf457600080fd5b813573ffffffffffffffffffffffffffffffffffffffff81168114610bd157600080fd5b600060208284031215610d2a57600080fd5b5035919050565b7f4e487b7100000000000000000000000000000000000000000000000000000000600052604160045260246000fd5b7f4e487b7100000000000000000000000000000000000000000000000000000000600052603260045260246000fd5b600082357fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff81833603018112610dc357600080fd5b9190910192915050565b60008083357fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe1843603018112610e0257600080fd5b83018035915067ffffffffffffffff821115610e1d57600080fd5b602001915036819003821315610a7e57600080fd5b8183823760009101908152919050565b600082357fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc1833603018112610dc357600080fd5b600082357fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffa1833603018112610dc357600080fdfea2646970667358221220bb2b5c71a328032f97c676ae39a1ec2148d3e5d6f73d95e9b17910152d61f16264736f6c634300080c0033',
    })
    expect(receipt.contractAddress).toBeDefined()
  })

  test('behavior: with access key', async () => {
    const account = accounts[0]
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: account,
    })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account,
      accessKey,
    })

    {
      const receipt = await sendTransactionSync(client, {
        account: accessKey,
        keyAuthorization,
      })
      expect(receipt).toBeDefined()
    }

    {
      const receipt = await Actions.token.transferSync(client, {
        account: accessKey,
        amount: 100n,
        token: feeToken,
        to: '0x0000000000000000000000000000000000000001',
      })
      expect(receipt).toBeDefined()
    }

    {
      const receipt = await Actions.token.createSync(client, {
        account: accessKey,
        admin: accessKey.address,
        currency: 'USD',
        name: 'Test Token 4',
        symbol: 'TEST4',
      })
      expect(receipt).toBeDefined()
    }
  })

  describe('p256', () => {
    test('default', async () => {
      const account = Account.fromP256(
        '0x6a3086fb3f2f95a3f36ef5387d18151ff51dc98a1e0eb987b159ba196beb0c99',
      )

      await setupFeeToken(client, { account })

      const receipt = await sendTransactionSync(client, {
        account,
        data: '0xdeadbeef',
        to: '0x0000000000000000000000000000000000000000',
      })

      const {
        blockHash,
        blockNumber,
        blockTimestamp: _blockTimestamp,
        chainId,
        feeToken: ___,
        from,
        gas,
        gasPrice,
        hash,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        nonceKey,
        signature,
        transactionIndex,
        validBefore,
        ...transaction
      } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(chainId).toBeDefined()
      expect(from).toBe(account.address.toLowerCase())
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash).toBe(receipt.transactionHash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(nonceKey).toBeDefined()
      expect(signature).toBeDefined()
      expect(transactionIndex).toBeDefined()
      expect(validBefore).toBeNull()
      expect(transaction).toMatchInlineSnapshot(`
        {
          "accessList": [],
          "authorizationList": [],
          "calls": [
            {
              "data": "0xdeadbeef",
              "to": "0x0000000000000000000000000000000000000000",
              "value": 0n,
            },
          ],
          "data": undefined,
          "feePayerSignature": undefined,
          "operation": undefined,
          "type": "tempo",
          "typeHex": "0x76",
          "validAfter": null,
          "value": 0n,
        }
      `)
    })

    test('behavior: with `calls`', async () => {
      const account = Account.fromP256(
        '0x6a3086fb3f2f95a3f36ef5387d18151ff51dc98a1e0eb987b159ba196beb0c99',
      )

      await setupFeeToken(client, { account })

      const receipt = await sendTransactionSync(client, {
        account,
        calls: [
          Actions.token.create.call(client, {
            admin: account.address,
            currency: 'USD',
            name: 'Test Token 4',
            symbol: 'TEST4',
          }),
        ],
        // TODO: remove once `eth_estimateGas` supports passing key type.
        gas: 300_000n,
      })

      const {
        blockHash,
        blockNumber,
        blockTimestamp: _blockTimestamp,
        calls,
        chainId,
        feeToken: ___,
        from,
        gas,
        gasPrice,
        hash,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        nonceKey,
        signature,
        transactionIndex,
        validBefore,
        ...transaction
      } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(calls?.length).toBe(1)
      expect(chainId).toBeDefined()
      expect(from).toBe(account.address.toLowerCase())
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash).toBe(receipt.transactionHash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(nonceKey).toBeDefined()
      expect(signature).toBeDefined()
      expect(transactionIndex).toBeDefined()
      expect(validBefore).toBeNull()
      expect(transaction).toMatchInlineSnapshot(`
        {
          "accessList": [],
          "authorizationList": [],
          "data": undefined,
          "feePayerSignature": undefined,
          "operation": undefined,
          "type": "tempo",
          "typeHex": "0x76",
          "validAfter": null,
          "value": 0n,
        }
      `)
    })

    test('behavior: with `feePayer`', async () => {
      const account = Account.fromP256(
        // unfunded account with different key
        '0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b',
      )
      const feePayer = accounts[0]

      const hash = await sendTransaction(client, {
        account,
        feePayer,
        to: '0x0000000000000000000000000000000000000000',
      })
      await waitForTransactionReceipt(client, { hash })

      const {
        blockHash,
        blockNumber,
        blockTimestamp: _blockTimestamp,
        chainId,
        feePayerSignature,
        feeToken: ___,
        from,
        gas,
        gasPrice,
        hash: hash_,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        nonceKey,
        signature,
        transactionIndex,
        validAfter,
        validBefore,
        ...transaction
      } = await getTransaction(client, { hash })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(chainId).toBeDefined()
      expect(feePayerSignature).toBeDefined()
      expect(from).toBe(account.address.toLowerCase())
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash_).toBe(hash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(nonceKey).toBeDefined()
      expect(signature).toBeDefined()
      expect(transactionIndex).toBeDefined()
      expect(validAfter).toBeNull()
      expect(validBefore).toBeTypeOf('number')
      expect(transaction).toMatchInlineSnapshot(`
        {
          "accessList": [],
          "authorizationList": [],
          "calls": [
            {
              "data": "0x",
              "to": "0x0000000000000000000000000000000000000000",
              "value": 0n,
            },
          ],
          "data": undefined,
          "operation": undefined,
          "type": "tempo",
          "typeHex": "0x76",
          "value": 0n,
        }
      `)
    })

    test('behavior: with access key', async () => {
      const account = accounts[0]
      const accessKey = Account.fromP256(generatePrivateKey(), {
        access: account,
      })

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        { account, accessKey },
      )

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          keyAuthorization,
        })
        expect(receipt).toBeDefined()
      }

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          to: '0x0000000000000000000000000000000000000000',
        })
        expect(receipt).toBeDefined()
      }
    })

    test('behavior: with access key + `feePayer`', async () => {
      const account = Account.fromP256(
        // unfunded account with different key
        '0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b',
      )
      const accessKey = Account.fromP256(generatePrivateKey(), {
        access: account,
      })
      const feePayer = accounts[0]

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        { account, accessKey },
      )

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          feePayer,
          keyAuthorization,
          to: '0x0000000000000000000000000000000000000000',
        })
        expect(receipt).toBeDefined()
      }

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          feePayer,
          to: '0x0000000000000000000000000000000000000000',
        })
        expect(receipt).toBeDefined()
      }
    })
  })

  describe('webcrypto', () => {
    test('default', async () => {
      const keyPair = await WebCryptoP256.createKeyPair()
      const account = Account.fromWebCryptoP256(keyPair)

      await setupFeeToken(client, { account })

      const receipt = await sendTransactionSync(client, {
        account,
        data: '0xdeadbeef',
        to: '0x0000000000000000000000000000000000000000',
      })

      const {
        blockHash,
        blockNumber,
        blockTimestamp: _blockTimestamp,
        chainId,
        feeToken: ___,
        from,
        gas,
        gasPrice,
        hash,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        nonceKey,
        signature,
        transactionIndex,
        validBefore,
        ...transaction
      } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(chainId).toBeDefined()
      expect(from).toBeDefined()
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash).toBe(receipt.transactionHash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(nonceKey).toBeDefined()
      expect(signature).toBeDefined()
      expect(transactionIndex).toBeDefined()
      expect(validBefore).toBeNull()
      expect(transaction).toMatchInlineSnapshot(`
        {
          "accessList": [],
          "authorizationList": [],
          "calls": [
            {
              "data": "0xdeadbeef",
              "to": "0x0000000000000000000000000000000000000000",
              "value": 0n,
            },
          ],
          "data": undefined,
          "feePayerSignature": undefined,
          "operation": undefined,
          "type": "tempo",
          "typeHex": "0x76",
          "validAfter": null,
          "value": 0n,
        }
      `)
    })

    test('behavior: with `calls`', async () => {
      const keyPair = await WebCryptoP256.createKeyPair()
      const account = Account.fromWebCryptoP256(keyPair)

      await setupFeeToken(client, { account })

      const receipt = await sendTransactionSync(client, {
        account,
        calls: [
          Actions.token.create.call(client, {
            admin: account.address,
            currency: 'USD',
            name: 'Test Token 5',
            symbol: 'TEST5',
          }),
        ],
        // TODO: remove once `eth_estimateGas` supports passing key type.
        gas: 300_000n,
      })

      const {
        blockHash,
        blockNumber,
        calls,
        chainId,
        from,
        gas,
        gasPrice,
        hash,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        signature,
        ...transaction
      } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(calls?.length).toBe(1)
      expect(chainId).toBeDefined()
      expect(from).toBeDefined()
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash).toBe(receipt.transactionHash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(signature).toBeDefined()
      expect(transaction).toBeDefined()
    })

    test('behavior: with `feePayer`', async () => {
      const keyPair = await WebCryptoP256.createKeyPair()
      const account = Account.fromWebCryptoP256(keyPair)
      const feePayer = accounts[0]

      const hash = await sendTransaction(client, {
        account,
        feePayer,
        to: '0x0000000000000000000000000000000000000000',
      })
      await waitForTransactionReceipt(client, { hash })

      const {
        blockHash,
        blockNumber,
        chainId,
        from,
        gasPrice,
        hash: hash_,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        signature,
        ...transaction
      } = await getTransaction(client, { hash })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(chainId).toBeDefined()
      expect(from).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash_).toBe(hash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(signature).toBeDefined()
      expect(transaction).toBeDefined()
    })

    test('behavior: with access key', async () => {
      const account = Account.fromWebCryptoP256(
        await WebCryptoP256.createKeyPair(),
      )
      const accessKey = Account.fromWebCryptoP256(
        await WebCryptoP256.createKeyPair(),
        { access: account },
      )

      await setupFeeToken(client, { account })

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        { account, accessKey },
      )

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          keyAuthorization,
        })
        expect(receipt).toBeDefined()
      }

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          to: '0x0000000000000000000000000000000000000000',
        })
        expect(receipt).toBeDefined()
      }
    })
  })

  describe('webAuthn', () => {
    test('default', async () => {
      const account = Account.fromHeadlessWebAuthn(
        '0x6a3086fb3f2f95a3f36ef5387d18151ff51dc98a1e0eb987b159ba196beb0c99',
        {
          rpId: 'localhost',
          origin: 'http://localhost',
        },
      )

      await setupFeeToken(client, { account })

      const receipt = await sendTransactionSync(client, {
        account,
        data: '0xdeadbeef',
        to: '0x0000000000000000000000000000000000000000',
      })

      const {
        blockHash,
        blockNumber,
        blockTimestamp: _blockTimestamp,
        chainId,
        feeToken: ___,
        from,
        gas,
        gasPrice,
        hash,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        nonceKey,
        signature,
        transactionIndex,
        validBefore,
        ...transaction
      } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(chainId).toBeDefined()
      expect(from).toBe(account.address.toLowerCase())
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash).toBe(receipt.transactionHash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(nonceKey).toBeDefined()
      expect(signature).toBeDefined()
      expect(transactionIndex).toBeDefined()
      expect(validBefore).toBeNull()
      expect(transaction).toMatchInlineSnapshot(`
        {
          "accessList": [],
          "authorizationList": [],
          "calls": [
            {
              "data": "0xdeadbeef",
              "to": "0x0000000000000000000000000000000000000000",
              "value": 0n,
            },
          ],
          "data": undefined,
          "feePayerSignature": undefined,
          "operation": undefined,
          "type": "tempo",
          "typeHex": "0x76",
          "validAfter": null,
          "value": 0n,
        }
      `)
    })

    test('behavior: with `calls`', async () => {
      const account = Account.fromHeadlessWebAuthn(
        '0x6a3086fb3f2f95a3f36ef5387d18151ff51dc98a1e0eb987b159ba196beb0c99',
        {
          rpId: 'localhost',
          origin: 'http://localhost',
        },
      )

      await setupFeeToken(client, { account })

      const receipt = await sendTransactionSync(client, {
        account,
        calls: [
          Actions.token.create.call(client, {
            admin: account.address,
            currency: 'USD',
            name: 'Test Token 6',
            symbol: 'TEST6',
          }),
        ],
        // TODO: remove once `eth_estimateGas` supports passing key type.
        gas: 300_000n,
      })

      const {
        blockHash,
        blockNumber,
        blockTimestamp: _blockTimestamp,
        calls,
        chainId,
        feeToken: ___,
        from,
        gas,
        gasPrice,
        hash,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        nonceKey,
        signature,
        transactionIndex,
        validBefore: validBefore2,
        ...transaction
      } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(calls?.length).toBe(1)
      expect(chainId).toBeDefined()
      expect(from).toBe(account.address.toLowerCase())
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash).toBe(receipt.transactionHash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(nonceKey).toBeDefined()
      expect(signature).toBeDefined()
      expect(transactionIndex).toBeDefined()
      expect(validBefore2).toBeNull()
      expect(transaction).toMatchInlineSnapshot(`
        {
          "accessList": [],
          "authorizationList": [],
          "data": undefined,
          "feePayerSignature": undefined,
          "operation": undefined,
          "type": "tempo",
          "typeHex": "0x76",
          "validAfter": null,
          "value": 0n,
        }
      `)
    })

    test('behavior: with `feePayer`', async () => {
      const account = Account.fromHeadlessWebAuthn(
        // unfunded account with different key
        '0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b',
        {
          rpId: 'localhost',
          origin: 'http://localhost',
        },
      )
      const feePayer = accounts[0]

      const hash = await sendTransaction(client, {
        account,
        feePayer,
        to: '0x0000000000000000000000000000000000000000',
      })
      await waitForTransactionReceipt(client, { hash })

      const {
        blockHash,
        blockNumber,
        blockTimestamp: _blockTimestamp,
        chainId,
        feePayerSignature,
        feeToken: ___,
        from,
        gas,
        gasPrice,
        hash: hash_,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        nonceKey,
        signature,
        transactionIndex,
        validAfter,
        validBefore,
        ...transaction
      } = await getTransaction(client, { hash })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(chainId).toBeDefined()
      expect(feePayerSignature).toBeDefined()
      expect(from).toBe(account.address.toLowerCase())
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash_).toBe(hash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(nonceKey).toBeDefined()
      expect(signature).toBeDefined()
      expect(transactionIndex).toBeDefined()
      expect(validAfter).toBeNull()
      expect(validBefore).toBeTypeOf('number')
      expect(transaction).toMatchInlineSnapshot(`
        {
          "accessList": [],
          "authorizationList": [],
          "calls": [
            {
              "data": "0x",
              "to": "0x0000000000000000000000000000000000000000",
              "value": 0n,
            },
          ],
          "data": undefined,
          "operation": undefined,
          "type": "tempo",
          "typeHex": "0x76",
          "value": 0n,
        }
      `)
    })

    test('behavior: with access key', async () => {
      const account = Account.fromHeadlessWebAuthn(
        '0x6a3086fb3f2f95a3f36ef5387d18151ff51dc98a1e0eb987b159ba196beb0c99',
        {
          rpId: 'localhost',
          origin: 'http://localhost',
        },
      )
      const accessKey = Account.fromP256(generatePrivateKey(), {
        access: account,
      })

      await setupFeeToken(client, { account })

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        { account, accessKey },
      )

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          keyAuthorization,
        })
        expect(receipt).toBeDefined()
      }

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          to: '0x0000000000000000000000000000000000000000',
        })
        expect(receipt).toBeDefined()
      }
    })
  })

  describe.skipIf(!mlDsa)('mlDsa65', () => {
    test('default', async () => {
      const account = Account.fromMlDsa65(MlDsa65.randomPrivateKey())
      await setupFeeToken(client, { account })

      const receipt = await sendTransactionSync(client, {
        account,
        to: '0x0000000000000000000000000000000000000000',
      })

      expect(receipt.status).toBe('success')
      expect(receipt.from).toBe(account.address.toLowerCase())
      const { signature } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })
      expect(signature?.type).toMatchInlineSnapshot(`"mlDsa65"`)
    })

    test('behavior: with access key', async () => {
      const account = Account.fromSecp256k1(generatePrivateKey())
      const accessKey = Account.fromMlDsa65(MlDsa65.randomPrivateKey(), {
        access: account,
      })
      await setupFeeToken(client, { account })

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        { account, accessKey },
      )

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          keyAuthorization,
        })
        expect(receipt.status).toBe('success')
      }

      {
        const { receipt } = await Actions.token.transferSync(client, {
          account: accessKey,
          amount: 100n,
          token: feeToken,
          to: '0x0000000000000000000000000000000000000001',
        })
        expect(receipt.status).toBe('success')
        const { signature } = await getTransaction(client, {
          hash: receipt.transactionHash,
        })
        expect(
          signature?.type === 'keychain' && {
            inner: signature.inner.type,
            userAddress: signature.userAddress,
            version: signature.version,
          },
        ).toEqual({
          inner: 'mlDsa65',
          userAddress: account.address.toLowerCase(),
          version: 'v2',
        })
      }

      const { keyType } = await Actions.accessKey.getMetadata(client, {
        account: account.address,
        accessKey: accessKey.accessKeyAddress,
      })
      expect(keyType).toMatchInlineSnapshot(`"mlDsa65"`)

      const hash = Hex.random(32)
      expect(
        await verifyHash(client, {
          address: account.address,
          hash,
          mode: 'allowAccessKey',
          signature: await accessKey.sign({ hash }),
        }),
      ).toMatchInlineSnapshot(`true`)
    })

    test('behavior: with access key (authorize)', async () => {
      const account = Account.fromSecp256k1(generatePrivateKey())
      const accessKey = Account.fromMlDsa65(MlDsa65.randomPrivateKey(), {
        access: account,
      })
      await setupFeeToken(client, { account })

      await Actions.accessKey.authorizeSync(client, { account, accessKey })

      const receipt = await sendTransactionSync(client, {
        account: accessKey,
        to: '0x0000000000000000000000000000000000000000',
      })
      expect(receipt.status).toBe('success')
      expect(receipt.from).toBe(account.address.toLowerCase())
    })

    test('behavior: root grants an access key', async () => {
      const account = Account.fromMlDsa65(MlDsa65.randomPrivateKey())
      const accessKey = Account.fromP256(generatePrivateKey(), {
        access: account,
      })
      await setupFeeToken(client, { account })

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        { account, accessKey },
      )
      expect(keyAuthorization.signature.type).toMatchInlineSnapshot(`"mlDsa65"`)

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          keyAuthorization,
        })
        expect(receipt.status).toBe('success')
      }

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          to: '0x0000000000000000000000000000000000000000',
        })
        expect(receipt.status).toBe('success')
        expect(receipt.from).toBe(account.address.toLowerCase())
      }

      const hash = Hex.random(32)
      expect(
        await verifyHash(client, {
          address: account.address,
          hash,
          signature: await account.sign({ hash }),
        }),
      ).toMatchInlineSnapshot(`true`)
    })

    test('behavior: configurable delegate with an mlDsa65 owner', async () => {
      const account = Account.fromSecp256k1(generatePrivateKey())
      const delegate = Account.fromConfig(
        {
          owners: [Account.fromMlDsa65(MlDsa65.randomPrivateKey())],
          threshold: 1,
        },
        { access: account },
      )
      await setupFeeToken(client, { account })

      await Actions.accessKey.authorizeSync(client, {
        account,
        accessKey: delegate,
      })

      const receipt = await sendTransactionSync(client, {
        account: delegate,
        to: '0x0000000000000000000000000000000000000000',
      })
      expect(receipt.status).toBe('success')
      const { signature } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })
      expect(
        signature?.type === 'keychain' &&
          signature.inner.type === 'configurable' &&
          signature.inner.signatures.map((approval) => approval.type),
      ).toMatchInlineSnapshot(`
        [
          "mlDsa65",
        ]
      `)

      const hash = Hex.random(32)
      expect(
        await verifyHash(client, {
          address: account.address,
          hash,
          mode: 'allowAccessKey',
          signature: await delegate.sign({ hash }),
        }),
      ).toMatchInlineSnapshot(`true`)
    })

    test('behavior: mlDsa65 `authorizationList` entry', async () => {
      const authority = Account.fromMlDsa65(MlDsa65.randomPrivateKey())
      const authorization = AuthorizationTempo.from({
        address: '0x0000000000000000000000000000000000000001',
        chainId: chain.id,
        nonce: 0n,
      })

      const receipt = await sendTransactionSync(client, {
        account: accounts[0],
        authorizationList: [
          AuthorizationTempo.from(authorization, {
            signature: SignatureEnvelope.from(
              await authority.sign({
                hash: AuthorizationTempo.getSignPayload(authorization),
              }),
            ),
          }),
        ],
        calls: [{ to: accounts[1].address }],
        feeToken,
      })

      expect(receipt.status).toBe('success')
      const { authorizationList } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })
      const [entry] = authorizationList ?? []
      expect(
        entry && 'signature' in entry && entry.signature.type,
      ).toMatchInlineSnapshot(`"mlDsa65"`)
      expect(
        await getCode(client, { address: authority.address }),
      ).toMatchInlineSnapshot(
        `"0xef01000000000000000000000000000000000000000001"`,
      )
    })
  })

  describe.skipIf(!slhDsa)('slhDsa128', { timeout: 180_000 }, () => {
    test('default', async () => {
      const account = Account.fromSlhDsa128(SlhDsaShake128s.randomPrivateKey())
      await setupFeeToken(client, { account })

      const receipt = await sendTransactionSync(client, {
        account,
        to: '0x0000000000000000000000000000000000000000',
      })

      expect(receipt.status).toBe('success')
      expect(receipt.from).toBe(account.address.toLowerCase())
      const { signature } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })
      expect(signature?.type).toMatchInlineSnapshot(`"slhDsa128"`)
    })

    test('behavior: with access key', async () => {
      const account = Account.fromSecp256k1(generatePrivateKey())
      const accessKey = Account.fromSlhDsa128(
        SlhDsaShake128s.randomPrivateKey(),
        { access: account },
      )
      await setupFeeToken(client, { account })

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        { account, accessKey },
      )

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          keyAuthorization,
        })
        expect(receipt.status).toBe('success')
      }

      {
        const { receipt } = await Actions.token.transferSync(client, {
          account: accessKey,
          amount: 100n,
          token: feeToken,
          to: '0x0000000000000000000000000000000000000001',
        })
        expect(receipt.status).toBe('success')
        const { signature } = await getTransaction(client, {
          hash: receipt.transactionHash,
        })
        expect(
          signature?.type === 'keychain' && {
            inner: signature.inner.type,
            userAddress: signature.userAddress,
            version: signature.version,
          },
        ).toEqual({
          inner: 'slhDsa128',
          userAddress: account.address.toLowerCase(),
          version: 'v2',
        })
      }

      const { keyType } = await Actions.accessKey.getMetadata(client, {
        account: account.address,
        accessKey: accessKey.accessKeyAddress,
      })
      expect(keyType).toMatchInlineSnapshot(`"slhDsa128"`)

      const hash = Hex.random(32)
      expect(
        await verifyHash(client, {
          address: account.address,
          hash,
          mode: 'allowAccessKey',
          signature: await accessKey.sign({ hash }),
        }),
      ).toMatchInlineSnapshot(`true`)
    })

    test('behavior: with access key (authorize)', async () => {
      const account = Account.fromSecp256k1(generatePrivateKey())
      const accessKey = Account.fromSlhDsa128(
        SlhDsaShake128s.randomPrivateKey(),
        { access: account },
      )
      await setupFeeToken(client, { account })

      await Actions.accessKey.authorizeSync(client, { account, accessKey })

      const receipt = await sendTransactionSync(client, {
        account: accessKey,
        to: '0x0000000000000000000000000000000000000000',
      })
      expect(receipt.status).toBe('success')
      expect(receipt.from).toBe(account.address.toLowerCase())
    })

    test('behavior: root grants an access key', async () => {
      const account = Account.fromSlhDsa128(SlhDsaShake128s.randomPrivateKey())
      const accessKey = Account.fromP256(generatePrivateKey(), {
        access: account,
      })
      await setupFeeToken(client, { account })

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        { account, accessKey },
      )
      expect(keyAuthorization.signature.type).toMatchInlineSnapshot(
        `"slhDsa128"`,
      )

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          keyAuthorization,
        })
        expect(receipt.status).toBe('success')
      }

      {
        const receipt = await sendTransactionSync(client, {
          account: accessKey,
          to: '0x0000000000000000000000000000000000000000',
        })
        expect(receipt.status).toBe('success')
        expect(receipt.from).toBe(account.address.toLowerCase())
      }
    })

    test('behavior: configurable delegate with an slhDsa128 owner', async () => {
      const account = Account.fromSecp256k1(generatePrivateKey())
      const delegate = Account.fromConfig(
        {
          owners: [Account.fromSlhDsa128(SlhDsaShake128s.randomPrivateKey())],
          threshold: 1,
        },
        { access: account },
      )
      await setupFeeToken(client, { account })

      await Actions.accessKey.authorizeSync(client, {
        account,
        accessKey: delegate,
      })

      const receipt = await sendTransactionSync(client, {
        account: delegate,
        to: '0x0000000000000000000000000000000000000000',
      })
      expect(receipt.status).toBe('success')
      const { signature } = await getTransaction(client, {
        hash: receipt.transactionHash,
      })
      expect(
        signature?.type === 'keychain' &&
          signature.inner.type === 'configurable' &&
          signature.inner.signatures.map((approval) => approval.type),
      ).toMatchInlineSnapshot(`
        [
          "slhDsa128",
        ]
      `)
    })
  })

  test('behavior: 2d nonces', async () => {
    const account = accounts[0]

    await setupFeeToken(client, { account })

    const receipts = await Promise.all([
      sendTransactionSync(client, {
        account,
        nonceKey: 'expiring',
        to: '0x0000000000000000000000000000000000000000',
      }),
      sendTransactionSync(client, {
        account,
        nonceKey: 'expiring',
        to: '0x0000000000000000000000000000000000000001',
      }),
    ])

    expect(receipts[0].status).toBe('success')
    expect(receipts[1].status).toBe('success')
    expect(receipts[0].transactionHash).not.toBe(receipts[1].transactionHash)
  })

  test('behavior: 2d nonces (implicit)', async () => {
    const account = accounts[0]

    await setupFeeToken(client, { account })

    {
      const receipts = await Promise.all([
        sendTransactionSync(client, {
          account,
          to: '0x0000000000000000000000000000000000000004',
        }),
        sendTransactionSync(client, {
          account,
          to: '0x0000000000000000000000000000000000000005',
        }),
        sendTransactionSync(client, {
          account,
          to: '0x0000000000000000000000000000000000000006',
        }),
      ])

      const transactions = await Promise.all([
        getTransaction(client, { hash: receipts[0].transactionHash }),
        getTransaction(client, { hash: receipts[1].transactionHash }),
        getTransaction(client, { hash: receipts[2].transactionHash }),
      ])

      const maxUint256 = 2n ** 256n - 1n
      expect(transactions[0].nonceKey).toBe(maxUint256)
      expect(transactions[1].nonceKey).toBe(maxUint256)
      expect(transactions[2].nonceKey).toBe(maxUint256)
    }

    await setTimeout(1000)

    {
      const receipts = await Promise.all([
        sendTransactionSync(client, {
          account,
          to: '0x0000000000000000000000000000000000000000',
        }),
        sendTransactionSync(client, {
          account,
          to: '0x0000000000000000000000000000000000000001',
        }),
        sendTransactionSync(client, {
          account,
          to: '0x0000000000000000000000000000000000000002',
        }),
      ])

      const transactions = await Promise.all([
        getTransaction(client, { hash: receipts[0].transactionHash }),
        getTransaction(client, { hash: receipts[1].transactionHash }),
        getTransaction(client, { hash: receipts[2].transactionHash }),
      ])

      const maxUint256 = 2n ** 256n - 1n
      expect(transactions[0].nonceKey).toBe(maxUint256)
      expect(transactions[1].nonceKey).toBe(maxUint256)
      expect(transactions[2].nonceKey).toBe(maxUint256)
    }
  })
})

describe('signTransaction', () => {
  test('default', async () => {
    const account = privateKeyToAccount(
      // unfunded PK
      '0xecc3fe55647412647e5c6b657c496803b08ef956f927b7a821da298cfbdd9666',
    )
    const feePayer = accounts[0]

    const request = await prepareTransactionRequest(client, {
      account,
      data: '0xdeadbeef',
      feePayer: true,
      to: '0xcafebabecafebabecafebabecafebabecafebabe',
    })
    let transaction = await signTransaction(client, request as never)

    transaction = await signTransaction(client, {
      ...Transaction.deserialize(transaction),
      account,
      feePayer,
    } as never)
    const hash = await sendRawTransaction(client, {
      serializedTransaction: transaction,
    })

    await waitForTransactionReceipt(client, { hash })

    const {
      blockHash,
      blockNumber,
      blockTimestamp: _blockTimestamp,
      chainId,
      feePayerSignature,
      feeToken: ___,
      from,
      gas,
      gasPrice,
      hash: hash_,
      keyAuthorization: __,
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce,
      nonceKey,
      signature,
      transactionIndex,
      validAfter,
      validBefore,
      ...transaction2
    } = await getTransaction(client, { hash })

    expect(blockHash).toBeDefined()
    expect(blockNumber).toBeDefined()
    expect(chainId).toBeDefined()
    expect(feePayerSignature).toBeDefined()
    expect(from).toBe(account.address.toLowerCase())
    expect(gas).toBeDefined()
    expect(gasPrice).toBeDefined()
    expect(hash_).toBe(hash)
    expect(maxFeePerGas).toBeDefined()
    expect(maxPriorityFeePerGas).toBeDefined()
    expect(nonce).toBeDefined()
    expect(nonceKey).toBeDefined()
    expect(signature).toBeDefined()
    expect(transactionIndex).toBeDefined()
    expect(validAfter).toBeNull()
    expect(validBefore).toBeTypeOf('number')
    expect(transaction2).toMatchInlineSnapshot(`
      {
        "accessList": [],
        "authorizationList": [],
        "calls": [
          {
            "data": "0xdeadbeef",
            "to": "0xcafebabecafebabecafebabecafebabecafebabe",
            "value": 0n,
          },
        ],
        "data": undefined,
        "operation": undefined,
        "type": "tempo",
        "typeHex": "0x76",
        "value": 0n,
      }
    `)
  })
})

describe('fillTransaction', () => {
  test('behavior: requested nonce stays a bigint', async () => {
    const account = accounts[0]
    const nonce = await getTransactionCount(client, {
      address: account.address,
      blockTag: 'pending',
    })

    const { transaction } = await fillTransaction(client, {
      account: account.address,
      calls: [{ to: '0xcafebabecafebabecafebabecafebabecafebabe' }],
      nonce,
    })

    expect(transaction.type).toBe('tempo')
    expect(transaction.feePayerSignature).toBeUndefined()
    expect(transaction.nonce).toBe(BigInt(nonce))
  })
})

describe('relay', () => {
  const client = getClient({
    transport: withFeePayer(http(), http('http://localhost:3050')),
  })
  let server: Http.Server

  afterEach(async () => {
    await Prool.restart(client)
  })

  beforeAll(async () => {
    server = Http.createServer(
      createRequestListener(async (r) => {
        const client = getClient({
          account: accounts[0],
        })

        const request = RpcRequest.from(await r.json())

        if ((request as any).method === 'eth_fillTransaction') {
          const result = await client.request({
            method: request.method,
            params: request.params,
          } as never)
          return Response.json(RpcResponse.from({ result }, { request }))
        }

        // Validate method
        if (
          (request as any).method !== 'eth_signRawTransaction' &&
          request.method !== 'eth_sendRawTransaction' &&
          request.method !== 'eth_sendRawTransactionSync'
        )
          return Response.json(
            RpcResponse.from(
              {
                error: new RpcResponse.InvalidParamsError({
                  message:
                    'service only supports `eth_fillTransaction`, `eth_signTransaction`, `eth_sendRawTransaction`, and `eth_sendRawTransactionSync`',
                }),
              },
              { request },
            ),
          )

        const serialized = request.params?.[0] as `0x76${string}`
        if (!serialized.startsWith('0x76') && !serialized.startsWith('0x78'))
          return Response.json(
            RpcResponse.from(
              {
                error: new RpcResponse.InvalidParamsError({
                  message:
                    'service only supports `0x76` and `0x78` transactions',
                }),
              },
              { request },
            ),
          )

        const transaction = Transaction.deserialize(serialized)
        const serializedTransaction = await signTransaction(client, {
          ...transaction,
          feeToken,
          feePayer: client.account,
        })

        // Handle based on RPC method
        if ((request as any).method === 'eth_signRawTransaction') {
          // Policy: 'sign-only' - Return signed transaction without broadcasting
          return Response.json(
            RpcResponse.from({ result: serializedTransaction }, { request }),
          )
        }

        // Policy: 'sign-and-broadcast' - Sign, broadcast, and return hash
        const result = await client.request({
          method: request.method,
          params: [serializedTransaction],
        } as never)

        return Response.json(RpcResponse.from({ result }, { request }))
      }),
    ).listen(3050)
  })

  afterAll(() => {
    server.close()
    process.on('SIGINT', () => {
      server.close()
      process.exit(0)
    })
    process.on('SIGTERM', () => {
      server.close()
      process.exit(0)
    })
  })

  describe('secp256k1', () => {
    test('default', async () => {
      const account = privateKeyToAccount(
        // unfunded PK
        '0xecc3fe55647412647e5c6b657c496803b08ef956f927b7a821da298cfbdd9666',
      )

      const { receipt } = await Actions.token.approveSync(client, {
        account,
        amount: 100n,
        feePayer: true,
        spender: '0x0000000000000000000000000000000000000000',
        token: feeToken,
      })

      const {
        blockHash,
        blockNumber,
        blockTimestamp: _blockTimestamp,
        calls,
        chainId,
        feePayerSignature,
        feeToken: ___,
        from,
        gas,
        gasPrice,
        hash,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        nonceKey,
        signature,
        transactionIndex,
        validAfter,
        validBefore,
        ...transaction
      } = await getTransaction(client, { hash: receipt.transactionHash })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(calls?.length).toBe(1)
      expect(chainId).toBeDefined()
      expect(feePayerSignature).toBeDefined()
      expect(from).toBe(account.address.toLowerCase())
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash).toBe(receipt.transactionHash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(nonceKey).toBeDefined()
      expect(signature).toBeDefined()
      expect(transactionIndex).toBeDefined()
      expect(validAfter).toBeNull()
      expect(validBefore).toBeTypeOf('number')
      expect(transaction).toMatchInlineSnapshot(`
        {
          "accessList": [],
          "authorizationList": [],
          "data": undefined,
          "operation": undefined,
          "type": "tempo",
          "typeHex": "0x76",
          "value": 0n,
        }
      `)
    })

    test('behavior: 2d nonces', async () => {
      const account = privateKeyToAccount(
        // unfunded PK
        '0xecc3fe55647412647e5c6b657c496803b08ef956f927b7a821da298cfbdd9666',
      )

      const receipts = await Promise.all([
        sendTransactionSync(client, {
          account,
          feePayer: true,
          to: '0x0000000000000000000000000000000000000000',
        }),
        sendTransactionSync(client, {
          account,
          feePayer: true,
          to: '0x0000000000000000000000000000000000000001',
        }),
        sendTransactionSync(client, {
          account,
          feePayer: true,
          to: '0x0000000000000000000000000000000000000002',
        }),
      ])

      expect(receipts.every((receipt) => receipt.status === 'success')).toBe(
        true,
      )
    })

    test('behavior: identical sponsored transactions', async () => {
      const account = privateKeyToAccount(
        // unfunded PK
        '0xecc3fe55647412647e5c6b657c496803b08ef956f927b7a821da298cfbdd9666',
      )
      const hashes = await Promise.all(
        Array.from({ length: 3 }, () =>
          sendTransaction(client, {
            account,
            feePayer: true,
            to: '0x0000000000000000000000000000000000000000',
          }),
        ),
      )

      expect(new Set(hashes).size).toBe(hashes.length)

      const receipts = await Promise.all(
        hashes.map((hash) => waitForTransactionReceipt(client, { hash })),
      )
      expect(receipts.every((receipt) => receipt.status === 'success')).toBe(
        true,
      )
    })

    test('behavior: policy: sign-and-broadcast', async () => {
      const client = getClient({
        transport: withFeePayer(http(), http('http://localhost:3050'), {
          policy: 'sign-and-broadcast',
        }),
      })

      // unfunded account that needs sponsorship
      const account = privateKeyToAccount(
        '0xecc3fe55647412647e5c6b657c496803b08ef956f927b7a821da298cfbdd9666',
      )

      const { receipt } = await Actions.token.approveSync(client, {
        account,
        amount: 100n,
        feePayer: true,
        spender: '0x0000000000000000000000000000000000000000',
        token: feeToken,
      })

      expect(receipt.status).toBe('success')
    })
  })

  describe('p256', () => {
    test('default', async () => {
      const account = Account.fromP256(
        '0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b',
      )

      const { receipt } = await Actions.token.approveSync(client, {
        account,
        amount: 100n,
        feePayer: true,
        spender: '0x0000000000000000000000000000000000000000',
        token: feeToken,
      })

      const {
        blockHash,
        blockNumber,
        blockTimestamp: _blockTimestamp,
        calls,
        chainId,
        feePayerSignature,
        feeToken: ___,
        from,
        gas,
        gasPrice,
        hash,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        nonceKey,
        signature,
        transactionIndex,
        validAfter,
        validBefore,
        ...transaction
      } = await getTransaction(client, { hash: receipt.transactionHash })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(calls?.length).toBe(1)
      expect(chainId).toBeDefined()
      expect(feePayerSignature).toBeDefined()
      expect(from).toBe(account.address.toLowerCase())
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash).toBe(receipt.transactionHash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(nonceKey).toBeDefined()
      expect(signature).toBeDefined()
      expect(transactionIndex).toBeDefined()
      expect(validAfter).toBeNull()
      expect(validBefore).toBeTypeOf('number')
      expect(transaction).toMatchInlineSnapshot(`
        {
          "accessList": [],
          "authorizationList": [],
          "data": undefined,
          "operation": undefined,
          "type": "tempo",
          "typeHex": "0x76",
          "value": 0n,
        }
      `)
    })
  })

  describe('webcrypto', () => {
    test('default', async () => {
      const keyPair = await WebCryptoP256.createKeyPair()
      const account = Account.fromWebCryptoP256(keyPair)

      const { receipt } = await Actions.token.approveSync(client, {
        account,
        amount: 100n,
        feePayer: true,
        spender: '0x0000000000000000000000000000000000000000',
        token: feeToken,
      })

      const transaction = await getTransaction(client, {
        hash: receipt.transactionHash,
      })

      expect(transaction).toBeDefined()
    })
  })

  describe('webAuthn', () => {
    test('default', async () => {
      const account = Account.fromHeadlessWebAuthn(
        '0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b',
        {
          rpId: 'localhost',
          origin: 'http://localhost',
        },
      )

      const { receipt } = await Actions.token.approveSync(client, {
        account,
        amount: 100n,
        feePayer: true,
        spender: '0x0000000000000000000000000000000000000000',
        token: feeToken,
      })

      const {
        blockHash,
        blockNumber,
        blockTimestamp: _blockTimestamp,
        calls,
        chainId,
        feePayerSignature,
        feeToken: ___,
        from,
        gas,
        gasPrice,
        hash,
        keyAuthorization: __,
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce,
        nonceKey,
        signature,
        transactionIndex,
        validAfter,
        validBefore,
        ...transaction
      } = await getTransaction(client, { hash: receipt.transactionHash })

      expect(blockHash).toBeDefined()
      expect(blockNumber).toBeDefined()
      expect(calls?.length).toBe(1)
      expect(chainId).toBeDefined()
      expect(feePayerSignature).toBeDefined()
      expect(from).toBe(account.address.toLowerCase())
      expect(gas).toBeDefined()
      expect(gasPrice).toBeDefined()
      expect(hash).toBe(receipt.transactionHash)
      expect(maxFeePerGas).toBeDefined()
      expect(maxPriorityFeePerGas).toBeDefined()
      expect(nonce).toBeDefined()
      expect(nonceKey).toBeDefined()
      expect(signature).toBeDefined()
      expect(transactionIndex).toBeDefined()
      expect(validAfter).toBeNull()
      expect(validBefore).toBeTypeOf('number')
      expect(transaction).toMatchInlineSnapshot(`
        {
          "accessList": [],
          "authorizationList": [],
          "data": undefined,
          "operation": undefined,
          "type": "tempo",
          "typeHex": "0x76",
          "value": 0n,
        }
      `)
    })

    test('behavior: with access key', async () => {
      const account = Account.fromHeadlessWebAuthn(
        '0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b',
        {
          rpId: 'localhost',
          origin: 'http://localhost',
        },
      )
      const accessKey = Account.fromWebCryptoP256(
        await WebCryptoP256.createKeyPair(),
        {
          access: account,
        },
      )

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        { account, accessKey },
      )

      await setupFeeToken(client, { account })

      {
        const receipt = await Actions.token.transferSync(client, {
          account: accessKey,
          amount: 100n,
          feePayer: true,
          keyAuthorization,
          token: feeToken,
          to: '0x0000000000000000000000000000000000000001',
        })
        expect(receipt).toBeDefined()
      }
    })
  })
})

// TODO: remove skipIf once T3 is deployed to testnet
describe.skipIf(nodeEnv === 'testnet')(
  'accessKeys: periodic spending limits',
  () => {
    test('behavior: access key with periodic spending limit', async () => {
      const account = accounts[0]
      const accessKey = Account.fromP256(generatePrivateKey(), {
        access: account,
      })

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        {
          account,
          accessKey,
          limits: feeTokenLimits(Value.from('10000', 6), Period.months(1)),
        },
      )

      // Provision key + transfer in same tx (access key signs, root sends)
      const { receipt } = await Actions.token.transferSync(client, {
        account: accessKey,
        feeToken,
        keyAuthorization,
        amount: 100n,
        token: feeToken,
        to: '0x0000000000000000000000000000000000000001',
      })
      expect(receipt.status).toBe('success')
    })

    test('behavior: reverts transfer exceeding periodic spending limit', async () => {
      const account = accounts[0]
      const accessKey = Account.fromP256(generatePrivateKey(), {
        access: account,
      })

      const keyAuthorization = await Actions.accessKey.signAuthorization(
        client,
        {
          account,
          accessKey,
          limits: feeTokenLimits(Value.from('5', 6), Period.months(1)),
        },
      )

      // Provision key + try to transfer 10 (exceeds 5 limit) — should throw.
      await expect(
        Actions.token.transferSync(client, {
          account: accessKey,
          keyAuthorization,
          amount: { decimals: 6, formatted: '10' },
          token: feeToken,
          to: '0x0000000000000000000000000000000000000001',
        }),
      ).rejects.toThrow()
    })

    test(
      'behavior: periodic spending limit resets after period',
      { timeout: 20_000 },
      async () => {
        const account = accounts[0]
        const accessKey = Account.fromP256(generatePrivateKey(), {
          access: account,
        })

        // Authorize with periodic limit that resets every 5 seconds
        const keyAuthorization = await Actions.accessKey.signAuthorization(
          client,
          {
            account,
            accessKey,
            limits: feeTokenLimits(Value.from('5', 6), Period.seconds(5)),
          },
        )

        // Provision key + transfer 4 (within 5 limit)
        {
          const { receipt } = await Actions.token.transferSync(client, {
            account: accessKey,
            feeToken,
            keyAuthorization,
            amount: { decimals: 6, formatted: '4' },
            token: feeToken,
            to: '0x0000000000000000000000000000000000000001',
          })
          expect(receipt.status).toBe('success')
        }

        // Immediately try another 4 (total 8 > limit 5 — should throw).
        await expect(
          Actions.token.transferSync(client, {
            account: accessKey,
            feeToken,
            amount: { decimals: 6, formatted: '4' },
            token: feeToken,
            to: '0x0000000000000000000000000000000000000001',
          }),
        ).rejects.toThrow()

        // Wait for period to reset
        await setTimeout(6000)

        // Transfer again after period reset — should succeed
        {
          const { receipt } = await Actions.token.transferSync(client, {
            account: accessKey,
            feeToken,
            amount: { decimals: 6, formatted: '4' },
            token: feeToken,
            to: '0x0000000000000000000000000000000000000001',
          })
          expect(receipt.status).toBe('success')
        }
      },
    )
  },
)

// TODO: remove skipIf once T3 is deployed to testnet
describe.skipIf(nodeEnv === 'testnet')('accessKeys: call scopes', () => {
  test('behavior: access key with call scopes (transfer)', async () => {
    const account = accounts[0]
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: account,
    })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account,
      accessKey,
      limits: feeTokenLimits(Value.from('10000', 6)),
      scopes: [
        {
          address: feeToken,
          selector: '0xa9059cbb', // transfer(address,uint256)
        },
      ],
    })

    // Provision key + transfer in same tx
    const { receipt } = await Actions.token.transferSync(client, {
      account: accessKey,
      feeToken,
      keyAuthorization,
      amount: 100n,
      token: feeToken,
      to: '0x0000000000000000000000000000000000000001',
    })
    expect(receipt.status).toBe('success')
  })

  test('behavior: access key with call scopes + recipient allowlist', async () => {
    const recipient = '0x0000000000000000000000000000000000000001'
    const account = accounts[0]
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: account,
    })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account,
      accessKey,
      limits: feeTokenLimits(Value.from('10000', 6)),
      scopes: [
        {
          address: feeToken,
          selector: '0xa9059cbb', // transfer(address,uint256)
          recipients: [recipient],
        },
      ],
    })

    // Provision key + transfer in same tx
    const { receipt } = await Actions.token.transferSync(client, {
      account: accessKey,
      feeToken,
      keyAuthorization,
      amount: 100n,
      token: feeToken,
      to: recipient,
    })
    expect(receipt.status).toBe('success')
  })

  test('behavior: rejects transfer to wrong recipient', async () => {
    const allowedRecipient = '0x0000000000000000000000000000000000000001'
    const wrongRecipient = '0x0000000000000000000000000000000000000002'
    const account = accounts[0]
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: account,
    })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account,
      accessKey,
      limits: feeTokenLimits(Value.from('10000', 6)),
      scopes: [
        {
          address: feeToken,
          selector: '0xa9059cbb',
          recipients: [allowedRecipient],
        },
      ],
    })

    await expect(
      Actions.token.transferSync(client, {
        account: accessKey,
        keyAuthorization,
        amount: 100n,
        token: feeToken,
        to: wrongRecipient,
      }),
    ).rejects.toThrow('CallNotAllowed')
  })

  test('behavior: rejects approve when only transfer is scoped', async () => {
    const account = accounts[0]
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: account,
    })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account,
      accessKey,
      limits: feeTokenLimits(Value.from('10000', 6)),
      scopes: [
        {
          address: feeToken,
          selector: '0xa9059cbb', // only transfer
        },
      ],
    })

    await expect(
      Actions.token.approveSync(client, {
        account: accessKey,
        feeToken,
        keyAuthorization,
        amount: 100n,
        token: feeToken,
        spender: '0x0000000000000000000000000000000000000001',
      }),
    ).rejects.toThrow('CallNotAllowed')
  })

  test('behavior: rejects any call when scopes = [] (empty)', async () => {
    const account = accounts[0]
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: account,
    })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account,
      accessKey,
      limits: feeTokenLimits(Value.from('10000', 6)),
      scopes: [], // no calls allowed
    })

    await expect(
      Actions.token.transferSync(client, {
        account: accessKey,
        feeToken,
        keyAuthorization,
        amount: 100n,
        token: feeToken,
        to: '0x0000000000000000000000000000000000000001',
      }),
    ).rejects.toThrow('CallNotAllowed')
  })
})

describe.runIf(nodeEnv === 'localnet')('stateless', () => {
  const client = getClient()

  const to = '0x0000000000000000000000000000000000000001'
  const typedData = {
    domain: { chainId: tempoLocalnet.id, name: 'Test', version: '1' },
    message: { value: 'hello' },
    primaryType: 'Test',
    types: { Test: [{ name: 'value', type: 'string' }] },
  } as const

  test('example: repeatable initial config', async () => {
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]
    const config = AccountConfig.from({
      threshold: 2,
      owners: [
        { owner: owner_1.address, weight: 1 },
        { owner: owner_2.address, weight: 1 },
      ],
    })
    const account = Account.fromConfig({ address: 'infer', ...config })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    {
      const request = await prepareTransactionRequest(client, {
        account,
        calls: [
          Actions.token.transfer.call(client, {
            amount: 1n,
            to,
            token: feeToken,
          }),
        ],
        feeToken,
      })
      const signatures = await Promise.all(
        [owner_1, owner_2].map((owner) =>
          signTransaction(client, { ...request, account: owner }),
        ),
      )
      const receipt = await sendTransactionSync(client, {
        ...request,
        signatures,
      })
      expect(receipt.status).toBe('success')
      expect(receipt.from).toBe(account.address.toLowerCase())

      const tx = await getTransaction(client, { hash: receipt.transactionHash })
      expect(tx.signature?.type).toBe('configurable')
      if (tx.signature?.type !== 'configurable') throw new Error('unreachable')
      expect(tx.signature.config).toMatchObject({ threshold: 2, version: 0n })
      expect(tx.nonce).toBe(0n)
    }

    {
      const request = await prepareTransactionRequest(client, {
        account,
        calls: [
          Actions.token.transfer.call(client, {
            amount: 1n,
            to,
            token: feeToken,
          }),
        ],
        feeToken,
      })
      const signatures = await Promise.all(
        [owner_1, owner_2].map((owner) =>
          signTransaction(client, { ...request, account: owner }),
        ),
      )
      const receipt = await sendTransactionSync(client, {
        ...request,
        signatures,
      })
      expect(receipt.status).toBe('success')
      expect(receipt.from).toBe(account.address.toLowerCase())

      const tx = await getTransaction(client, { hash: receipt.transactionHash })
      expect(tx.signature?.type).toBe('configurable')
      if (tx.signature?.type !== 'configurable') throw new Error('unreachable')
      expect(tx.signature.config).toMatchObject({ threshold: 2, version: 0n })
      expect(tx.nonce).toBe(1n)
    }
  })

  test('example: rejects nested ownership', () => {
    const child = Account.fromConfig({ owners: [accounts[1]] })
    // @ts-expect-error Verify runtime rejection for untyped callers.
    expect(() => Account.fromConfig({ owners: [child] })).toThrow(
      'Configurable account owners must use primitive signatures.',
    )
  })

  test('example: weighted quorum', async () => {
    const [heavy, light_1, light_2] = [
      accounts[6],
      accounts[7],
      accounts[8],
    ].sort((a, b) => a.address.localeCompare(b.address))
    const config = AccountConfig.from({
      threshold: 3,
      owners: [
        { owner: heavy.address, weight: 2 },
        { owner: light_1.address, weight: 1 },
        { owner: light_2.address, weight: 1 },
      ],
    })
    const account = Account.fromConfig({ address: 'infer', ...config })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const initial = await prepareTransactionRequest(client, {
      account,
      calls: [
        Actions.token.transfer.call(client, {
          amount: 1n,
          to,
          token: feeToken,
        }),
      ],
      feeToken,
    })
    const initialSignatures = await Promise.all(
      [heavy, light_1].map((owner) =>
        signTransaction(client, { ...initial, account: owner }),
      ),
    )
    const initialSuccess = await sendTransactionSync(client, {
      ...initial,
      signatures: initialSignatures,
    })
    assertSuccess(initialSuccess)

    const valid = await prepareTransactionRequest(client, {
      account,
      calls: [{ to, value: 0n }],
      feeToken,
    })
    const validSignatures = await Promise.all(
      [heavy, light_2].map((owner) =>
        signTransaction(client, { ...valid, account: owner }),
      ),
    )
    const validSuccess = await sendTransactionSync(client, {
      ...valid,
      signatures: validSignatures,
    })
    assertSuccess(validSuccess)

    const transaction = await getTransaction(client, {
      hash: validSuccess.transactionHash,
    })
    expect(transaction.signature?.type).toBe('configurable')
    if (transaction.signature?.type !== 'configurable')
      throw new Error('unreachable')
    expect(transaction.signature.signatures).toHaveLength(2)
  })

  test('example: fee sponsorship (both signing orders)', async () => {
    const owner_1 = accounts[12]
    const owner_2 = accounts[13]
    const config = AccountConfig.from({
      threshold: 2,
      owners: [
        { owner: owner_1.address, weight: 1 },
        { owner: owner_2.address, weight: 1 },
      ],
    })
    const account = Account.fromConfig({ address: 'infer', ...config })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const request = await prepareTransactionRequest(client, {
      account,
      feePayer: accounts[0],
      to: account.address,
      value: 0n,
    })
    const signatures = await Promise.all(
      [owner_1, owner_2].map((owner) =>
        signTransaction(client, { ...request, account: owner }),
      ),
    )
    const success = await sendTransactionSync(client, {
      ...request,
      signatures,
    })
    const receipt = await getReceipt(success)
    expect(receipt.from).toBe(account.address.toLowerCase())
    expect(receipt.feePayer).toBe(accounts[0].address.toLowerCase())

    const feePayerFirst = await prepareTransactionRequest(client, {
      account,
      calls: [{ to, value: 0n }],
      feePayer: true,
      feeToken,
    })
    if (!feePayerFirst.calls) throw new Error('Expected prepared calls.')
    if (feePayerFirst.nonceKey === 'expiring')
      throw new Error('Expected prepared nonce key.')
    const transaction = TxEnvelopeTempo.from({
      calls: feePayerFirst.calls,
      chainId: feePayerFirst.chainId,
      feePayerSignature: null,
      feeToken,
      gas: feePayerFirst.gas,
      maxFeePerGas: feePayerFirst.maxFeePerGas,
      maxPriorityFeePerGas: feePayerFirst.maxPriorityFeePerGas,
      nonce: BigInt(feePayerFirst.nonce),
      nonceKey: feePayerFirst.nonceKey,
      type: 'tempo',
      validAfter: feePayerFirst.validAfter,
      validBefore: feePayerFirst.validBefore,
    })
    const feePayerSignature = parseSignature(
      await accounts[0].sign({
        hash: TxEnvelopeTempo.getFeePayerSignPayload(transaction, {
          sender: account.address,
        }),
      }),
    )
    const sponsored = {
      ...feePayerFirst,
      feePayer: true as const,
      feePayerSignature,
      feeToken,
    }
    const feePayerFirstSignatures = await Promise.all(
      [owner_1, owner_2].map((owner) =>
        signTransaction(client, { ...sponsored, account: owner }),
      ),
    )
    const feePayerFirstSuccess = await sendTransactionSync(client, {
      ...sponsored,
      signatures: feePayerFirstSignatures,
    })
    const feePayerFirstReceipt = await getReceipt(feePayerFirstSuccess)

    expect(feePayerFirstReceipt.from).toBe(account.address.toLowerCase())
    expect(feePayerFirstReceipt.feePayer).toBe(
      accounts[0].address.toLowerCase(),
    )
  })

  test('example: initial config and immediate access key use', async () => {
    const owner_1 = accounts[18]
    const owner_2 = accounts[19]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106103, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account,
      accessKey,
    })
    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      feeToken,
      keyAuthorization,
      to,
      value: 0n,
    })
    const transaction = await signTransaction(client, request)
    const receipt = await sendRawTransactionSync(client, {
      serializedTransaction: transaction,
    })

    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(account.address.toLowerCase())

    const immediateTransaction = await getTransaction(client, {
      hash: receipt.transactionHash,
    })
    expect(immediateTransaction.signature?.type).toBe('keychain')
    expect(immediateTransaction.keyAuthorization?.signature.type).toBe(
      'configurable',
    )
    if (
      immediateTransaction.keyAuthorization?.signature.type !== 'configurable'
    )
      throw new Error('unreachable')
    expect(
      immediateTransaction.keyAuthorization.signature.config,
    ).toMatchObject({ version: 0n })
  })

  test('example: independent transaction and access key signatures', async () => {
    const owner_1 = accounts[19]
    const owner_2 = accounts[20]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106104, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account,
      accessKey,
    })
    const initialRequest = await prepareTransactionRequest(client, {
      account,
      calls: [{ to, value: 0n }],
      feeToken,
      keyAuthorization,
    })
    const initialTransaction = await signTransaction(client, initialRequest)
    const initialReceipt = await sendRawTransactionSync(client, {
      serializedTransaction: initialTransaction,
    })
    expect(initialReceipt.status).toBe('success')

    const initialResult = await getTransaction(client, {
      hash: initialReceipt.transactionHash,
    })
    expect(initialResult.signature?.type).toBe('configurable')
    if (initialResult.signature?.type !== 'configurable')
      throw new Error('unreachable')
    expect(initialResult.signature.config).toMatchObject({ version: 0n })
    expect(initialResult.keyAuthorization?.signature.type).toBe('configurable')
    if (initialResult.keyAuthorization?.signature.type !== 'configurable')
      throw new Error('unreachable')
    expect(initialResult.keyAuthorization.signature.config).toMatchObject({
      version: 0n,
    })

    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      feeToken,
      to,
      value: 0n,
    })
    const transaction = await signTransaction(client, request)
    const receipt = await sendRawTransactionSync(client, {
      serializedTransaction: transaction,
    })
    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(account.address.toLowerCase())
  })

  test('example: configuration rotation', async () => {
    const owner_1 = accounts[14]
    const owner_2 = accounts[15]
    const owner_3 = accounts[16]
    const owner_4 = accounts[17]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106105, { size: 32 }),
      threshold: 2,
    })
    const initialConfig = account.config

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const initial = await prepareTransactionRequest(client, {
      account,
      calls: [{ to, value: 0n }],
      feeToken,
    })
    const initialSignatures = await Promise.all(
      [owner_1, owner_2].map((owner) =>
        signTransaction(client, { ...initial, account: owner }),
      ),
    )
    const initialSuccess = await sendTransactionSync(client, {
      ...initial,
      signatures: initialSignatures,
    })
    assertSuccess(initialSuccess)
    expect(
      await Actions.accounts.getConfigCommitment(client, {
        account: account.address,
      }),
    ).toBe(AccountConfig.getCommitment(account.config))

    const update = await prepareTransactionRequest(client, {
      account,
      calls: [
        Actions.accounts.updateConfig.call({
          currentConfig: initialConfig,
          nextConfig: {
            owners: [
              { owner: owner_3.address, weight: 1 },
              { owner: owner_4.address, weight: 1 },
            ],
            threshold: 2,
          },
        }),
      ],
      feeToken,
    })
    const updateSignatures = await Promise.all(
      [owner_1, owner_2].map((owner) =>
        signTransaction(client, { ...update, account: owner }),
      ),
    )
    const updateSuccess = await sendTransactionSync(client, {
      ...update,
      signatures: updateSignatures,
    })
    const updateReceipt = await getReceipt(updateSuccess)
    expect(
      Actions.accounts.updateConfig.extractEvent(updateReceipt.logs).args,
    ).toMatchObject({
      account: account.address,
      threshold: 2,
      owners: expect.arrayContaining([
        { owner: owner_3.address, weight: 1 },
        { owner: owner_4.address, weight: 1 },
      ]),
    })

    const currentAccount = Account.fromConfig({
      address: account.address,
      owners: [owner_3, owner_4],
      salt: initialConfig.salt,
      threshold: 2,
      version: 1,
    })

    const request = await prepareTransactionRequest(client, {
      account: currentAccount,
      calls: [{ to, value: 0n }],
      feeToken,
    })
    const signatures = await Promise.all(
      [owner_3, owner_4].map((owner) =>
        signTransaction(client, { ...request, account: owner }),
      ),
    )
    const success = await sendTransactionSync(client, {
      ...request,
      signatures,
    })
    const receipt = await getReceipt(success)
    expect(receipt.from).toBe(currentAccount.address.toLowerCase())
  })

  test('example: in-place upgrade', async () => {
    const root = Account.fromSecp256k1(generatePrivateKey())
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]
    const owners = [
      { owner: owner_1.address, weight: 1 },
      { owner: owner_2.address, weight: 1 },
    ]

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: root.address,
      token: feeToken,
    })

    const { receipt, ...result } = await Actions.accounts.upgradeSync(client, {
      account: root,
      feeToken,
      owners,
      threshold: 2,
    })
    expect(receipt.status).toBe('success')
    const config = AccountConfig.fromUpgrade(root.address, {
      owners,
      threshold: 2,
    })
    expect(result).toEqual({
      account: root.address,
      commitment: AccountConfig.getCommitment(config),
      config: {
        address: root.address,
        kind: 'upgraded',
        owners: config.owners,
        threshold: 2,
        version: 1n,
      },
    })
    expect(
      await Actions.accounts.getConfigCommitment(client, {
        account: root.address,
      }),
    ).toBe(AccountConfig.getCommitment(config))

    const account = Account.fromConfig({
      address: root.address,
      kind: 'upgraded',
      owners: [owner_1, owner_2],
      threshold: 2,
    })
    expect(account.config).toEqual(config)
    const transfer = await Actions.token.transferSync(client, {
      account,
      amount: 1n,
      to,
      token: feeToken,
    })
    expect(transfer.receipt.status).toBe('success')
    expect(transfer.receipt.from).toBe(root.address.toLowerCase())

    await expect(
      Actions.token.transferSync(client, {
        account: root,
        amount: 1n,
        to,
        token: feeToken,
      }),
    ).rejects.toThrow()

    const rotation = await Actions.accounts.updateConfigSync(client, {
      account,
      feeToken,
      nextConfig: {
        owners: [{ owner: owner_1.address, weight: 1 }],
        threshold: 1,
      },
    })
    const rotated = Account.fromConfig({
      address: root.address,
      kind: 'upgraded',
      owners: [owner_1],
      threshold: 1,
      version: 2,
    })
    expect(rotated.config).toEqual(rotation.config)
    const rotatedTransfer = await Actions.token.transferSync(client, {
      account: rotated,
      amount: 1n,
      to,
      token: feeToken,
    })
    expect(rotatedTransfer.receipt.status).toBe('success')
  })

  test('behavior: deriveAccount matches the local address', async () => {
    const account = Account.fromConfig({
      address: 'infer',
      owners: [accounts[1], accounts[2]],
      salt: toHex(0x106140, { size: 32 }),
      threshold: 2,
    })

    expect(
      await Actions.accounts.deriveAccount(client, {
        owners: account.config.owners,
        salt: account.config.salt,
        threshold: account.config.threshold,
      }),
    ).toBe(account.address)
  })

  test('behavior: verifyHash', async () => {
    const account = Account.fromConfig({
      address: 'infer',
      owners: [accounts[1], accounts[2]],
      salt: toHex(0x106141, { size: 32 }),
      threshold: 2,
    })
    const hash = keccak256(toHex('hello'))
    const signature = await account.sign({ hash })

    expect(
      await Actions.accounts.verifyHash(client, {
        account: account.address,
        hash,
        signature,
      }),
    ).toBe(true)
    expect(
      await verifyHash(client, { address: account.address, hash, signature }),
    ).toBe(true)
    expect(
      await verifyHash(client, {
        address: account.address,
        hash,
        signature: hexToBytes(signature),
      }),
    ).toBe(true)
    expect(
      await verifyHash(client, {
        address: account.address,
        hash: keccak256(toHex('goodbye')),
        signature,
      }),
    ).toBe(false)
    expect(
      await Actions.accounts.verifyHash(client, {
        account: accounts[3].address,
        hash,
        signature,
      }),
    ).toBe(false)
  })

  test('behavior: signMessage and signTypedData (derived account)', async () => {
    const account = Account.fromConfig({
      address: 'infer',
      owners: [accounts[1], accounts[2]],
      salt: toHex(0x106150, { size: 32 }),
      threshold: 2,
    })

    const signature = await account.signMessage({ message: 'hello' })
    const typedSignature = await account.signTypedData(typedData)

    expect(SignatureEnvelope.deserialize(signature).type).toBe('configurable')
    expect(
      await verifyMessage(client, {
        address: account.address,
        message: 'hello',
        signature,
      }),
    ).toBe(true)
    expect(
      await verifyMessage(client, {
        address: account.address,
        message: 'goodbye',
        signature,
      }),
    ).toBe(false)
    expect(
      await verifyTypedData(client, {
        ...typedData,
        address: account.address,
        signature: typedSignature,
      }),
    ).toBe(true)
    expect(
      await verifyTypedData(client, {
        ...typedData,
        address: account.address,
        message: { value: 'goodbye' },
        signature: typedSignature,
      }),
    ).toBe(false)
  })

  test('behavior: signMessage and signTypedData (upgraded account)', async () => {
    const root = Account.fromSecp256k1(generatePrivateKey())
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: root.address,
      token: feeToken,
    })
    await Actions.accounts.upgradeSync(client, {
      account: root,
      feeToken,
      owners: [
        { owner: owner_1.address, weight: 1 },
        { owner: owner_2.address, weight: 1 },
      ],
      threshold: 2,
    })
    const account = Account.fromConfig({
      address: root.address,
      kind: 'upgraded',
      owners: [owner_1, owner_2],
      threshold: 2,
    })

    const signature = await account.signMessage({ message: 'hello' })
    const typedSignature = await account.signTypedData(typedData)

    expect(
      await verifyMessage(client, {
        address: root.address,
        message: 'hello',
        signature,
      }),
    ).toBe(true)
    expect(
      await verifyTypedData(client, {
        ...typedData,
        address: root.address,
        signature: typedSignature,
      }),
    ).toBe(true)
  })

  test('behavior: signMessage and signTypedData across a config update', async () => {
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]
    const owner_3 = accounts[3]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1],
      salt: toHex(0x106151, { size: 32 }),
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const initialSignature = await account.signMessage({ message: 'hello' })
    const initialTypedSignature = await account.signTypedData(typedData)
    expect(
      await verifyMessage(client, {
        address: account.address,
        message: 'hello',
        signature: initialSignature,
      }),
    ).toBe(true)

    const update = await sendTransactionSync(client, {
      account,
      calls: [
        Actions.accounts.updateConfig.call({
          currentConfig: account.config,
          nextConfig: {
            owners: [
              { owner: owner_2.address, weight: 1 },
              { owner: owner_3.address, weight: 1 },
            ],
            threshold: 2,
          },
        }),
      ],
      feeToken,
    })
    assertSuccess(update)

    const currentAccount = Account.fromConfig({
      address: account.address,
      owners: [owner_2, owner_3],
      salt: account.config.salt,
      threshold: 2,
      version: 1,
    })

    const signature = await currentAccount.signMessage({ message: 'hello' })
    const typedSignature = await currentAccount.signTypedData(typedData)

    expect(
      await verifyMessage(client, {
        address: account.address,
        message: 'hello',
        signature,
      }),
    ).toBe(true)
    expect(
      await verifyTypedData(client, {
        ...typedData,
        address: account.address,
        signature: typedSignature,
      }),
    ).toBe(true)

    // Signatures made under the previous config no longer verify.
    expect(
      await verifyMessage(client, {
        address: account.address,
        message: 'hello',
        signature: initialSignature,
      }),
    ).toBe(false)
    expect(
      await verifyTypedData(client, {
        ...typedData,
        address: account.address,
        signature: initialTypedSignature,
      }),
    ).toBe(false)
  })

  test('behavior: signMessage rejects approvals below the threshold', async () => {
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106152, { size: 32 }),
      threshold: 2,
    })
    const message = 'hello'
    const signature = await account.signMessage({ message })
    const envelope = SignatureEnvelope.deserialize(signature)
    if (envelope.type !== 'configurable') throw new Error('unreachable')
    const digest = AccountConfig.getSignPayload({
      account: account.address,
      config: account.config,
      payload: hashMessage(message),
    })
    const [approval] = envelope.signatures
    if (!approval) throw new Error('unreachable')

    // Fewer local owners than the threshold fail at signing time.
    await expect(
      Account.fromConfig({
        address: 'infer',
        owners: [owner_1, owner_2.address],
        salt: account.config.salt,
        threshold: 2,
      }).signMessage({ message }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: Local owners do not meet the threshold.]`,
    )

    // An envelope below the threshold does not verify.
    expect(
      await verifyMessage(client, {
        address: account.address,
        message,
        signature: SignatureEnvelope.serialize({
          ...envelope,
          signatures: [approval],
        }),
      }),
    ).toBe(false)

    // A non-owner approval does not count toward the threshold.
    const nonOwner = SignatureEnvelope.from(
      await accounts[3].sign({ hash: digest }),
    )
    if (nonOwner.type !== 'secp256k1') throw new Error('unreachable')
    expect(
      await verifyMessage(client, {
        address: account.address,
        message,
        signature: SignatureEnvelope.serialize({
          ...envelope,
          signatures: SignatureEnvelope.sortApprovals({
            account: account.address,
            config: account.config,
            payload: hashMessage(message),
            signatures: [approval, nonOwner],
          }),
        }),
      }),
    ).toBe(false)
  })

  test('behavior: upgrade rejects a configurable account', async () => {
    const account = Account.fromConfig({
      address: 'infer',
      owners: [accounts[1]],
    })

    await expect(
      Actions.accounts.upgrade(client, {
        account,
        owners: [{ owner: accounts[2].address, weight: 1 }],
        threshold: 1,
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: The account is already a configurable account.]`,
    )
  })

  test('behavior: upgrade rejects additional calls', async () => {
    await expect(
      Actions.accounts.upgrade(client, {
        account: accounts[1],
        calls: [{ to: accounts[2].address }],
        owners: [{ owner: accounts[2].address, weight: 1 }],
        threshold: 1,
      } as never),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: \`calls\` is not supported: send \`upgrade.call\` in \`calls\` to batch the upgrade with other calls.]`,
    )
  })

  test('behavior: upgrade rejects an authorization list', async () => {
    await expect(
      Actions.accounts.upgrade(client, {
        account: accounts[1],
        authorizationList: [],
        owners: [{ owner: accounts[2].address, weight: 1 }],
        threshold: 1,
      } as never),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: \`authorizationList\` is not supported: an upgrade transaction cannot carry an authorization list.]`,
    )
  })

  test('behavior: upgrade with a key authorization', async () => {
    const root = Account.fromSecp256k1(generatePrivateKey())
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: root,
    })
    const owners = [{ owner: accounts[1].address, weight: 1 }]

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: root.address,
      token: feeToken,
    })
    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account: root,
      accessKey,
    })

    const { receipt, config } = await Actions.accounts.upgradeSync(client, {
      account: root,
      feeToken,
      keyAuthorization,
      owners,
      threshold: 1,
    })
    expect(receipt.status).toBe('success')
    expect(Account.fromConfig(config).config).toEqual(
      AccountConfig.fromUpgrade(root.address, { owners, threshold: 1 }),
    )

    // Migration does not revoke access keys, including one granted in the upgrade.
    const transfer = await Actions.token.transferSync(client, {
      account: accessKey,
      amount: 1n,
      feeToken,
      to,
      token: feeToken,
    })
    expect(transfer.receipt.status).toBe('success')
    expect(transfer.receipt.from).toBe(root.address.toLowerCase())
  })

  test('behavior: upgrade in a batch', async () => {
    const root = Account.fromSecp256k1(generatePrivateKey())
    const owners = [{ owner: accounts[1].address, weight: 1 }]

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: root.address,
      token: feeToken,
    })

    const receipt = await sendTransactionSync(client, {
      account: root,
      calls: [
        Actions.token.transfer.call(client, {
          amount: 1n,
          to,
          token: feeToken,
        }),
        Actions.accounts.upgrade.call({ owners, threshold: 1 }),
        Actions.token.transfer.call(client, {
          amount: 1n,
          to,
          token: feeToken,
        }),
      ],
      feeToken,
    })
    expect(receipt.status).toBe('success')
    expect(
      Actions.accounts.upgrade.extractEvent(receipt.logs).args.commitment,
    ).toBe(
      AccountConfig.getCommitment(
        AccountConfig.fromUpgrade(root.address, { owners, threshold: 1 }),
      ),
    )
  })

  test.each([
    { name: '1-of-1', ownerCount: 1, salt: 0x106131, threshold: 1 },
    { name: '1-of-4', ownerCount: 4, salt: 0x106132, threshold: 1 },
    { name: '2-of-4', ownerCount: 4, salt: 0x106133, threshold: 2 },
  ])('behavior: $name: sends with local quorum', async (options) => {
    const account = Account.fromConfig({
      address: 'infer',
      owners: accounts.slice(1, options.ownerCount + 1),
      salt: toHex(options.salt, { size: 32 }),
      threshold: options.threshold,
    })
    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const { receipt } = await Actions.token.transferSync(client, {
      account,
      amount: 1n,
      to,
      token: feeToken,
    })

    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(account.address.toLowerCase())

    const transaction = await getTransaction(client, {
      hash: receipt.transactionHash,
    })
    expect(transaction.signature?.type).toBe('configurable')
    if (transaction.signature?.type !== 'configurable')
      throw new Error('unreachable')
    expect(transaction.signature.signatures).toHaveLength(options.threshold)
  })

  test('behavior: 2-of-3 (M-of-N): threshold subset of owners approves', async () => {
    const owner_1 = accounts[3]
    const owner_2 = accounts[4]
    const owner_3 = accounts[5]
    const config = AccountConfig.from({
      threshold: 2,
      owners: [
        { owner: owner_1.address, weight: 1 },
        { owner: owner_2.address, weight: 1 },
        { owner: owner_3.address, weight: 1 },
      ],
    })
    const account = Account.fromConfig({ address: 'infer', ...config })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const request = await prepareTransactionRequest(client, {
      account,
      calls: [
        Actions.token.transfer.call(client, {
          amount: 1n,
          to,
          token: feeToken,
        }),
      ],
      feeToken,
    })
    const signatures = await Promise.all(
      [owner_1, owner_3].map((owner) =>
        signTransaction(client, { ...request, account: owner }),
      ),
    )
    const success = await sendTransactionSync(client, {
      ...request,
      signatures,
    })
    const receipt = await getReceipt(success)
    expect(receipt.from).toBe(account.address.toLowerCase())
  })

  test('behavior: mixed owner key types', async () => {
    const owners = [
      Account.fromSecp256k1(generatePrivateKey()),
      Account.fromP256(P256.randomPrivateKey()),
      Account.fromHeadlessWebAuthn(P256.randomPrivateKey(), {
        origin: 'https://example.com',
        rpId: 'example.com',
      }),
      Account.fromWebCryptoP256(await WebCryptoP256.createKeyPair()),
    ]
    const config = AccountConfig.from({
      owners: owners.map((owner) => ({ owner: owner.address, weight: 1 })),
      threshold: owners.length,
    })
    const account = Account.fromConfig({ address: 'infer', ...config })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    for (let nonce = 0; nonce < 2; nonce++) {
      const request = await prepareTransactionRequest(client, {
        account,
        calls: [{ to, value: 0n }],
        feeToken,
      })
      expect(request.accountSimulation?.approvals).toMatchInlineSnapshot(
        [
          { owner: expect.any(String) },
          { owner: expect.any(String) },
          { owner: expect.any(String) },
          { owner: expect.any(String) },
        ],
        `
        [
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": Any<String>,
          },
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": Any<String>,
          },
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": Any<String>,
          },
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": Any<String>,
          },
        ]
      `,
      )
      const signatures = await Promise.all(
        owners.map((owner) =>
          signTransaction(client, { ...request, account: owner }),
        ),
      )
      const success = await sendTransactionSync(client, {
        ...request,
        signatures,
      })

      assertSuccess(success)
      const result = await getTransaction(client, {
        hash: success.transactionHash,
      })
      expect(result.nonce).toBe(BigInt(nonce))
      expect(result.signature?.type).toBe('configurable')
      if (result.signature?.type !== 'configurable')
        throw new Error('unreachable')
      expect(
        result.signature.signatures.map((signature) => signature.type).sort(),
      ).toEqual(['p256', 'p256', 'secp256k1', 'webAuthn'])
      expect(
        result.signature.signatures
          .filter((signature) => signature.type === 'p256')
          .map((signature) => signature.prehash)
          .sort(),
      ).toEqual([false, true])
    }
  })

  test.skipIf(!mlDsa)('behavior: secp256k1 and mlDsa65 owners', async () => {
    const owners = [
      Account.fromSecp256k1(generatePrivateKey()),
      Account.fromMlDsa65(MlDsa65.randomPrivateKey()),
    ] as const
    const account = Account.fromConfig({
      address: 'infer',
      owners,
      threshold: 2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const request = await prepareTransactionRequest(client, {
      account,
      calls: [{ to, value: 0n }],
      feeToken,
    })
    const signatures = await Promise.all(
      owners.map((owner) =>
        signTransaction(client, { ...request, account: owner }),
      ),
    )

    // The ML-DSA approval alone is below the threshold.
    const externalAccount = Account.fromConfig({
      address: 'infer',
      owners: owners.map((owner) => owner.address),
      threshold: 2,
    })
    await expect(
      sendTransactionSync(client, {
        ...request,
        account: externalAccount,
        signatures: [signatures[1]],
      }),
    ).rejects.toThrow()

    const success = await sendTransactionSync(client, {
      ...request,
      signatures,
    })
    assertSuccess(success)
    const result = await getTransaction(client, {
      hash: success.transactionHash,
    })
    if (result.signature?.type !== 'configurable')
      throw new Error('expected a configurable signature')
    expect(
      result.signature.signatures.map((signature) => signature.type).sort(),
    ).toEqual(['mlDsa65', 'secp256k1'])
  })

  test.skipIf(!slhDsa)(
    'behavior: secp256k1 and slhDsa128 owners',
    async () => {
      const owners = [
        Account.fromSecp256k1(generatePrivateKey()),
        Account.fromSlhDsa128(SlhDsaShake128s.randomPrivateKey()),
      ] as const
      const account = Account.fromConfig({
        address: 'infer',
        owners,
        threshold: 2,
      })

      await Actions.token.transferSync(client, {
        account: accounts[0],
        amount: { formatted: '10000' },
        to: account.address,
        token: feeToken,
      })

      const request = await prepareTransactionRequest(client, {
        account,
        calls: [{ to, value: 0n }],
        feeToken,
      })
      const signatures = await Promise.all(
        owners.map((owner) =>
          signTransaction(client, { ...request, account: owner }),
        ),
      )

      // Either approval alone is below the threshold (use external-only owners so the account does not auto-sign locally).
      const externalAccount = Account.fromConfig({
        address: 'infer',
        owners: owners.map((owner) => owner.address),
        threshold: 2,
      })
      expect(externalAccount.address).toBe(account.address)
      for (const signature of signatures)
        await expect(
          sendTransactionSync(client, {
            ...request,
            account: externalAccount,
            signatures: [signature],
          }),
        ).rejects.toThrow()

      const success = await sendTransactionSync(client, {
        ...request,
        signatures,
      })
      assertSuccess(success)
      const result = await getTransaction(client, {
        hash: success.transactionHash,
      })
      expect(result.signature?.type).toBe('configurable')
      if (result.signature?.type !== 'configurable')
        throw new Error('unreachable')
      expect(
        result.signature.signatures.map((signature) => signature.type).sort(),
      ).toEqual(['secp256k1', 'slhDsa128'])
    },
    120_000,
  )

  test.skipIf(!slhDsa)(
    'behavior: local slhDsa128 owner approves for an external owner',
    async () => {
      const account = Account.fromConfig({
        address: 'infer',
        owners: [
          Account.fromSecp256k1(generatePrivateKey()).address,
          Account.fromSlhDsa128(SlhDsaShake128s.randomPrivateKey()),
        ],
        threshold: 1,
      })

      await Actions.token.transferSync(client, {
        account: accounts[0],
        amount: { formatted: '10000' },
        to: account.address,
        token: feeToken,
      })

      const success = await sendTransactionSync(client, {
        account,
        calls: [{ to, value: 0n }],
        feeToken,
      })
      assertSuccess(success)
      const result = await getTransaction(client, {
        hash: success.transactionHash,
      })
      if (result.signature?.type !== 'configurable')
        throw new Error('expected a configurable signature')
      expect(
        result.signature.signatures.map((signature) => signature.type),
      ).toMatchInlineSnapshot(`
        [
          "slhDsa128",
        ]
      `)
    },
    120_000,
  )

  test('behavior: mixed local and external owners', async () => {
    const localOwner = Account.fromSecp256k1(generatePrivateKey())
    const externalOwner = Account.fromSecp256k1(generatePrivateKey())
    const account = Account.fromConfig({
      address: 'infer',
      owners: [localOwner, externalOwner.address],
      threshold: 2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    for (let nonce = 0; nonce < 2; nonce++) {
      const request = await prepareTransactionRequest(client, {
        account,
        calls: [{ to, value: 0n }],
        feeToken,
      })
      const signature = await signTransaction(client, {
        ...request,
        account: externalOwner,
      })
      const transaction = await signTransaction(client, {
        ...request,
        signatures: [signature],
      })
      const receipt = await sendRawTransactionSync(client, {
        serializedTransaction: transaction,
      })

      expect(receipt.status).toBe('success')
      expect(receipt.from).toBe(account.address.toLowerCase())
      const result = await getTransaction(client, {
        hash: receipt.transactionHash,
      })
      expect(result.nonce).toBe(BigInt(nonce))
      expect(result.signature?.type).toBe('configurable')
      if (result.signature?.type !== 'configurable')
        throw new Error('unreachable')
      expect(result.signature.signatures).toHaveLength(2)
    }
  })

  test('behavior: submits a complete local configurable account envelope', async () => {
    const owner_1 = accounts[8]
    const owner_2 = accounts[9]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      threshold: 2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const success = await sendTransactionSync(client, {
      account,
      calls: [
        Actions.token.transfer.call(client, {
          amount: 1n,
          to,
          token: feeToken,
        }),
      ],
      feeToken,
    })
    assertSuccess(success)
    const receipt = await getReceipt(success)
    expect(receipt.from).toBe(account.address.toLowerCase())
  })

  test('behavior: accepts a configurable account', async () => {
    const owner_1 = accounts[10]
    const owner_2 = accounts[11]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [
        { owner: owner_1.address, weight: 1 },
        { owner: owner_2.address, weight: 1 },
      ],
      threshold: 2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const request = await prepareTransactionRequest(client, {
      account,
      calls: [
        Actions.token.transfer.call(client, {
          amount: 1n,
          to,
          token: feeToken,
        }),
      ],
      feeToken,
    })
    const signatures = await Promise.all(
      [owner_1, owner_2].map((owner) =>
        signTransaction(client, { ...request, account: owner }),
      ),
    )
    const success = await sendTransactionSync(client, {
      ...request,
      signatures,
    })
    const receipt = await getReceipt(success)
    expect(receipt.from).toBe(account.address.toLowerCase())
  })

  test('behavior: address requires a config', async () => {
    const account = Account.fromConfig(accounts[0].address)

    await expect(
      sendTransactionSync(client, {
        account,
        calls: [{ to, value: 0n }],
        feeToken,
        owner: accounts[0],
      }),
    ).rejects.toThrow('An account config is required to prepare a transaction.')
  })

  test('behavior: external owners authorize an access key', async () => {
    const owner_1 = accounts[18]
    const owner_2 = accounts[19]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x106106, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const authorization = await Actions.accessKey.prepareAuthorization(client, {
      account,
      accessKey,
    })
    const signatures = await Promise.all(
      [owner_1, owner_2].map((owner) =>
        owner.sign({ hash: authorization.signPayload }),
      ),
    )
    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      ...authorization,
      signatures,
    })
    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      feeToken,
      keyAuthorization,
      to,
      value: 0n,
    })
    const transaction = await signTransaction(client, request)
    const receipt = await sendRawTransactionSync(client, {
      serializedTransaction: transaction,
    })

    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(account.address.toLowerCase())
  })
})

describe.runIf(nodeEnv === 'localnet')('stateful', () => {
  const client = createClient({
    chain: tempoLocalnet,
    tokens: tokens,
    transport: withRelay(http(), {
      plugins: [Relay.accounts({ store: Store.memory() })],
    }),
  })

  test('behavior: rejects unknown and invalid config lookups', async () => {
    const address = accounts[20].address
    await expect(
      client.accounts.getConfig({ address }),
    ).resolves.toMatchInlineSnapshot(`null`)

    await expect(
      sendTransactionSync(client, {
        account: Account.fromConfig(address),
        calls: [{ data: '0xdeadbeef', to: accounts[19].address }],
        owner: accounts[1],
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `
      [TransactionExecutionError: An error occurred.

      Request Arguments:
        from:  0x0F9e2db5D73Bf2698b3cc235a719200d209Cd77C

      Details: No current account config is cached for account 0x0F9e2db5D73Bf2698b3cc235a719200d209Cd77C. Provide the current config.
      Version: viem@x.y.z]
    `,
    )

    await expect(
      client.request({
        method: 'account_getConfig',
        params: [{ address: '0x01' }],
      } as never),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[RpcResponse.InvalidParamsError: Expected a configurable account address.]`,
    )
  })

  test('behavior: rejects a malformed cached config', async () => {
    const address = accounts[19].address
    const store = Store.memory()
    await store.setItem(
      `configurableAccount:config:${tempoLocalnet.id}:${address.toLowerCase()}:${toHex(0, { size: 32 })}`,
      'invalid json',
    )
    const client = createClient({
      chain: tempoLocalnet,
      tokens: tokens,
      transport: withRelay(http(), {
        plugins: [Relay.accounts({ store })],
      }),
    })

    await expect(
      client.accounts.getConfig({ address }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `
      [Accounts.Config.InvalidStoreValueError: Stored account config is malformed or mismatched.

      Details: Unexpected token 'i', "invalid json" is not valid JSON
      Version: viem@x.y.z]
    `,
    )
  })

  test('example: repeatable initial config', async () => {
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x106120, { size: 32 }),
      threshold: 2,
    })
    const recipient = accounts[20].address

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const balance = await Actions.token.getBalance(client, {
      account: recipient,
      token: feeToken,
    })
    const { receipt: pending } = await Actions.token.transferSync(client, {
      account: account,
      amount: 1n,
      owner: owner_1,
      to: recipient,
      token: feeToken,
    })
    const pendingResult = pending.operation
    if (!pendingResult) throw new Error('Expected account operation.')
    expect(pendingResult).toMatchInlineSnapshot(
      {
        approvals: [expect.any(String)],
        createdAt: expect.any(Number),
        hash: expect.any(String),
        transaction: expect.any(String),
        updatedAt: expect.any(Number),
      },
      `
      {
        "account": "0x5cf4ac4dadb5ca5e323241db1b2e9d96ba46e774",
        "approvals": [
          Any<String>,
        ],
        "config": {
          "owners": [
            {
              "owner": "0x8c8d35429f74ec245f8ef2f4fd1e551cff97d650",
              "weight": 1,
            },
            {
              "owner": "0x98e503f35d0a019cb0a251ad243a4ccfcf371f46",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000106120",
          "threshold": 2,
          "version": 0n,
        },
        "createdAt": Any<Number>,
        "hash": Any<String>,
        "signatureCount": 1,
        "status": "pending",
        "threshold": 2,
        "transaction": Any<String>,
        "type": "transaction",
        "updatedAt": Any<Number>,
        "weight": 1,
      }
    `,
    )
    const hash = pending.transactionHash

    await sendTransactionSync(client, {
      account,
      hash,
      owner: owner_1,
    })

    const pendingOperation = (await getTransaction(client, { hash })).operation
    expect(pendingOperation).toStrictEqual({
      ...pendingResult,
      updatedAt: expect.any(Number),
    })

    const success = await sendTransactionSync(client, {
      account,
      hash,
      owner: owner_2,
    })
    const successResult = success.operation
    if (!successResult) throw new Error('Expected account operation.')
    expect(successResult).toMatchInlineSnapshot(
      {
        approvals: [expect.any(String), expect.any(String)],
        createdAt: expect.any(Number),
        hash: expect.any(String),
        transaction: expect.any(String),
        transactionHash: expect.any(String),
        updatedAt: expect.any(Number),
      },
      `
      {
        "account": "0x5cf4ac4dadb5ca5e323241db1b2e9d96ba46e774",
        "approvals": [
          Any<String>,
          Any<String>,
        ],
        "config": {
          "owners": [
            {
              "owner": "0x8c8d35429f74ec245f8ef2f4fd1e551cff97d650",
              "weight": 1,
            },
            {
              "owner": "0x98e503f35d0a019cb0a251ad243a4ccfcf371f46",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000106120",
          "threshold": 2,
          "version": 0n,
        },
        "createdAt": Any<Number>,
        "hash": Any<String>,
        "signatureCount": 2,
        "status": "success",
        "threshold": 2,
        "transaction": Any<String>,
        "transactionHash": Any<String>,
        "type": "transaction",
        "updatedAt": Any<Number>,
        "weight": 2,
      }
    `,
    )
    expect(
      (
        await Actions.token.getBalance(client, {
          account: recipient,
          token: feeToken,
        })
      ).amount - balance.amount,
    ).toMatchInlineSnapshot(`1n`)

    if (success.status !== 'success') throw new Error('Expected success.')
    const transaction = await getTransaction(client, {
      hash: success.transactionHash,
    })
    expect(transaction.signature).toMatchInlineSnapshot(
      {
        signatures: expect.any(Array),
      },
      `
      {
        "account": "0x5cf4ac4dadb5ca5e323241db1b2e9d96ba46e774",
        "config": {
          "owners": [
            {
              "owner": "0x8c8d35429f74ec245f8ef2f4fd1e551cff97d650",
              "weight": 1,
            },
            {
              "owner": "0x98e503f35d0a019cb0a251ad243a4ccfcf371f46",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000106120",
          "threshold": 2,
          "version": 0n,
        },
        "signatures": Any<Array>,
        "type": "configurable",
      }
    `,
    )

    expect((await getTransaction(client, { hash })).operation).toStrictEqual(
      successResult,
    )

    const cachedConfig = await client.accounts.getConfig({
      address: account.address,
    })
    expect(cachedConfig).not.toBeNull()
    expect(AccountConfig.getCommitment(cachedConfig!)).toBe(
      AccountConfig.getCommitment(account.config),
    )
    const secondPending = await sendTransactionSync(client, {
      account: Account.fromConfig(account.address),
      calls: [
        Actions.token.transfer.call(client, {
          amount: 2n,
          to: recipient,
          token: feeToken,
        }),
      ],
      owner: owner_1,
    })
    const secondHash = secondPending.transactionHash
    expect(
      (await getTransaction(client, { hash: secondHash })).operation,
    ).toMatchInlineSnapshot(
      {
        approvals: [expect.any(String)],
        createdAt: expect.any(Number),
        hash: expect.any(String),
        transaction: expect.any(String),
        updatedAt: expect.any(Number),
      },
      `
      {
        "account": "0x5cf4ac4dadb5ca5e323241db1b2e9d96ba46e774",
        "approvals": [
          Any<String>,
        ],
        "config": {
          "owners": [
            {
              "owner": "0x8c8d35429f74ec245f8ef2f4fd1e551cff97d650",
              "weight": 1,
            },
            {
              "owner": "0x98e503f35d0a019cb0a251ad243a4ccfcf371f46",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000106120",
          "threshold": 2,
          "version": 0n,
        },
        "createdAt": Any<Number>,
        "hash": Any<String>,
        "signatureCount": 1,
        "status": "pending",
        "threshold": 2,
        "transaction": Any<String>,
        "type": "transaction",
        "updatedAt": Any<Number>,
        "weight": 1,
      }
    `,
    )

    const secondSuccess = await sendTransactionSync(client, {
      account,
      hash: secondHash,
      owner: owner_2,
    })
    expect(secondSuccess.status).toMatchInlineSnapshot(`"success"`)
    expect(
      (await getTransaction(client, { hash: secondHash })).operation,
    ).toMatchObject({ hash: secondHash, status: 'success', weight: 2 })
    const replayedReceipt = await sendTransactionSync(client, {
      account,
      hash: secondHash,
      owner: owner_2,
    })
    expect(replayedReceipt).toMatchObject({
      operation: { hash: secondHash, status: 'success', weight: 2 },
      status: 'success',
    })
  })

  test('example: rejects nested ownership', () => {
    const child = Account.fromConfig({ owners: [accounts[1]] })
    // @ts-expect-error Verify runtime rejection for untyped callers.
    expect(() => Account.fromConfig({ owners: [child] })).toThrow(
      'Configurable account owners must use primitive signatures.',
    )
  })

  test('example: weighted quorum', async () => {
    const [heavy, light_1, light_2] = [
      accounts[6],
      accounts[7],
      accounts[8],
    ].sort((a, b) => a.address.localeCompare(b.address))
    const account = Account.fromConfig({
      address: 'infer',
      owners: [
        { owner: heavy.address, weight: 2 },
        { owner: light_1.address, weight: 1 },
        { owner: light_2.address, weight: 1 },
      ],
      salt: toHex(0x106129, { size: 32 }),
      threshold: 3,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const initialPending = await sendTransactionSync(client, {
      account: account,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: heavy,
    })
    expect(initialPending.status).toBe('pending')
    expect(initialPending.operation?.weight).toBe(2)
    const initialSuccess = await sendTransactionSync(client, {
      account,
      hash: initialPending.transactionHash,
      owner: light_1,
    })
    assertSuccess(initialSuccess)

    const validPending = await sendTransactionSync(client, {
      account: account,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: heavy,
    })
    expect(validPending.status).toBe('pending')
    const validSuccess = await sendTransactionSync(client, {
      account,
      hash: validPending.transactionHash,
      owner: light_2,
    })
    assertSuccess(validSuccess)

    const lightPending_1 = await sendTransactionSync(client, {
      account: account,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: light_1,
    })
    expect(lightPending_1.status).toBe('pending')
    expect(lightPending_1.operation?.weight).toBe(1)
    const lightPending_2 = await sendTransactionSync(client, {
      account,
      hash: lightPending_1.transactionHash,
      owner: light_2,
    })
    expect(lightPending_2.status).toBe('pending')
    expect(lightPending_2.operation?.weight).toBe(2)
    const success = await sendTransactionSync(client, {
      account,
      hash: lightPending_1.transactionHash,
      owner: heavy,
    })
    assertSuccess(success)

    const transaction = await getTransaction(client, {
      hash: success.transactionHash,
    })
    expect(transaction.signature?.type).toBe('configurable')
    if (transaction.signature?.type !== 'configurable')
      throw new Error('unreachable')
    expect(transaction.signature.signatures).toHaveLength(2)
  })

  test('example: fee sponsorship', async () => {
    const owner_1 = accounts[12]
    const owner_2 = accounts[13]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x10612a, { size: 32 }),
      threshold: 2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const pending = await sendTransactionSync(client, {
      account: account,
      feePayer: accounts[0],
      owner: owner_1,
      to: account.address,
      value: 0n,
    })
    expect(pending.status).toBe('pending')
    const success = await sendTransactionSync(client, {
      account,
      hash: pending.transactionHash,
      owner: owner_2,
    })

    const receipt = await getReceipt(success)
    expect(receipt.from).toBe(account.address.toLowerCase())
    expect(receipt.feePayer).toBe(accounts[0].address.toLowerCase())
  })

  test('example: initial config and immediate access key use', async () => {
    const owner_1 = accounts[18]
    const owner_2 = accounts[19]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x10612b, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account,
      accessKey,
    })
    const { receipt } = await Actions.token.transferSync(client, {
      account: accessKey,
      amount: 1n,
      keyAuthorization,
      to: accounts[20].address,
      token: feeToken,
    })

    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(account.address.toLowerCase())

    const transaction = await getTransaction(client, {
      hash: receipt.transactionHash,
    })
    expect(transaction.signature?.type).toBe('keychain')
    expect(transaction.keyAuthorization?.signature.type).toBe('configurable')
    if (transaction.keyAuthorization?.signature.type !== 'configurable')
      throw new Error('unreachable')
    expect(transaction.keyAuthorization.signature.config).toMatchObject({
      version: 0n,
    })
  })

  test('example: independent transaction and access key signatures', async () => {
    const owner_1 = accounts[19]
    const owner_2 = accounts[20]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x10612d, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account,
      accessKey,
    })
    const { receipt: initialReceipt } = await Actions.token.transferSync(
      client,
      {
        account,
        amount: 1n,
        keyAuthorization,
        to: accounts[20].address,
        token: feeToken,
      },
    )
    expect(initialReceipt.status).toBe('success')

    const initialResult = await getTransaction(client, {
      hash: initialReceipt.transactionHash,
    })
    expect(initialResult.signature?.type).toBe('configurable')
    if (initialResult.signature?.type !== 'configurable')
      throw new Error('unreachable')
    expect(initialResult.signature.config).toMatchObject({ version: 0n })
    expect(initialResult.keyAuthorization?.signature.type).toBe('configurable')
    if (initialResult.keyAuthorization?.signature.type !== 'configurable')
      throw new Error('unreachable')
    expect(initialResult.keyAuthorization.signature.config).toMatchObject({
      version: 0n,
    })

    const { receipt } = await Actions.token.transferSync(client, {
      account: accessKey,
      amount: 1n,
      to: accounts[20].address,
      token: feeToken,
    })
    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(account.address.toLowerCase())
  })

  test('example: configuration rotation', async () => {
    const owner_1 = accounts[14]
    const owner_2 = accounts[15]
    const owner_3 = accounts[16]
    const owner_4 = accounts[17]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x10612e, { size: 32 }),
      threshold: 2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const initialPending = await sendTransactionSync(client, {
      account: account,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: owner_1,
    })
    expect(initialPending.operation?.config.version).toBe(0n)
    expect(initialPending.status).toBe('pending')
    await expect(
      client.accounts.getConfig({ address: account.address }),
    ).resolves.toMatchInlineSnapshot(`
      {
        "owners": [
          {
            "owner": "0x59fc84c01c2317ccdda6be40ce1cff233215c84e",
            "weight": 1,
          },
          {
            "owner": "0x8e4d1a7b8c4f7f4204eb0643c85aa7656880e18b",
            "weight": 1,
          },
        ],
        "salt": "0x000000000000000000000000000000000000000000000000000000000010612e",
        "threshold": 2,
        "version": 0n,
      }
    `)
    const initialSuccess = await sendTransactionSync(client, {
      account,
      hash: initialPending.transactionHash,
      owner: owner_2,
    })
    assertSuccess(initialSuccess)
    expect(
      await Actions.accounts.getConfigCommitment(client, {
        account: account.address,
      }),
    ).toBe(AccountConfig.getCommitment(account.config))

    const { receipt: updatePending } = await Actions.accounts.updateConfigSync(
      client,
      {
        account: account,
        nextConfig: {
          owners: [
            { owner: owner_3.address, weight: 1 },
            { owner: owner_4.address, weight: 1 },
          ],
          threshold: 2,
        },
        owner: owner_1,
      },
    )
    expect(updatePending.operation?.account).toBe(account.address.toLowerCase())
    expect(updatePending.operation?.config.version).toBe(0n)
    expect(updatePending.status).toBe('pending')
    expect(
      (await client.accounts.getConfig({ address: account.address }))?.version,
    ).toMatchInlineSnapshot(`0n`)
    const updateSuccess = await sendTransactionSync(client, {
      account,
      hash: updatePending.transactionHash,
      owner: owner_2,
    })
    const updateReceipt = await getReceipt(updateSuccess)
    expect(
      Actions.accounts.updateConfig.extractEvent(updateReceipt.logs).args,
    ).toMatchObject({
      account: account.address,
      threshold: 2,
      owners: expect.arrayContaining([
        { owner: owner_3.address, weight: 1 },
        { owner: owner_4.address, weight: 1 },
      ]),
    })

    await expect(
      client.accounts.getConfig({ address: account.address }),
    ).resolves.toMatchInlineSnapshot(`
      {
        "owners": [
          {
            "owner": "0x2d6776fd5eA3C530b990268078Ac39aC2AE1E6A8",
            "weight": 1,
          },
          {
            "owner": "0x52FECfF3490ad3DAe2F9B2C0A600f53E7bcB86de",
            "weight": 1,
          },
        ],
        "salt": "0x000000000000000000000000000000000000000000000000000000000010612e",
        "threshold": 2,
        "version": 1n,
      }
    `)
    const currentAccount = Account.fromConfig(account.address)

    const pending = await sendTransactionSync(client, {
      account: currentAccount,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: owner_3,
    })
    expect(pending.operation?.config).toEqual({
      owners: expect.arrayContaining([
        { owner: owner_3.address.toLowerCase(), weight: 1 },
        { owner: owner_4.address.toLowerCase(), weight: 1 },
      ]),
      salt: expect.any(String),
      threshold: 2,
      version: 1n,
    })
    expect(pending.status).toBe('pending')
    const success = await sendTransactionSync(client, {
      account: currentAccount,
      hash: pending.transactionHash,
      owner: owner_4,
    })

    const receipt = await getReceipt(success)
    expect(receipt.from).toBe(currentAccount.address.toLowerCase())

    const { receipt: secondUpdatePending } =
      await Actions.accounts.updateConfigSync(client, {
        account: currentAccount,
        nextConfig: {
          owners: [
            { owner: owner_1.address, weight: 1 },
            { owner: owner_2.address, weight: 1 },
          ],
          threshold: 2,
        },
        owner: owner_3,
      })
    expect(secondUpdatePending.status).toMatchInlineSnapshot(`"pending"`)
    const secondUpdateSuccess = await sendTransactionSync(client, {
      account: currentAccount,
      hash: secondUpdatePending.transactionHash,
      owner: owner_4,
    })
    await getReceipt(secondUpdateSuccess)
    await expect(
      client.accounts.getConfig({ address: account.address }),
    ).resolves.toMatchInlineSnapshot(`
      {
        "owners": [
          {
            "owner": "0x59Fc84C01c2317cCDdA6Be40ce1cFf233215c84e",
            "weight": 1,
          },
          {
            "owner": "0x8e4D1a7b8c4f7F4204EB0643C85AA7656880E18b",
            "weight": 1,
          },
        ],
        "salt": "0x000000000000000000000000000000000000000000000000000000000010612e",
        "threshold": 2,
        "version": 2n,
      }
    `)
  })

  test('behavior: caches the config installed by an in-place upgrade', async () => {
    const root = Account.fromSecp256k1(generatePrivateKey())
    const owners = [{ owner: accounts[1].address, weight: 1 }]

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: root.address,
      token: feeToken,
    })
    // No Tempo-only fields: the upgrade must still be sent as a Tempo envelope.
    const { config } = await Actions.accounts.upgradeSync(client, {
      account: root,
      owners,
      threshold: 1,
    })

    const installed = Account.fromConfig(config).config
    expect(installed).toEqual(
      AccountConfig.fromUpgrade(root.address, { owners, threshold: 1 }),
    )
    expect(await client.accounts.getConfig({ address: root.address })).toEqual(
      installed,
    )
  })

  test('behavior: caches the config installed by a batched upgrade', async () => {
    const root = Account.fromSecp256k1(generatePrivateKey())
    const owners = [{ owner: accounts[1].address, weight: 1 }]

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: root.address,
      token: feeToken,
    })
    const receipt = await sendTransactionSync(client, {
      account: root,
      calls: [
        Actions.token.transfer.call(client, {
          amount: 1n,
          to: accounts[2].address,
          token: feeToken,
        }),
        Actions.accounts.upgrade.call({ owners, threshold: 1 }),
      ],
      type: 'tempo',
    })

    expect(receipt.status).toBe('success')
    expect(await client.accounts.getConfig({ address: root.address })).toEqual(
      AccountConfig.fromUpgrade(root.address, { owners, threshold: 1 }),
    )
  })

  test('behavior: rejects a JSON-RPC owner account', async () => {
    const owner = accounts[1]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner.address],
      salt: toHex(0x106139, { size: 32 }),
    })

    await expect(
      sendTransactionSync(client, {
        account: account,
        calls: [{ data: '0xdeadbeef', to: accounts[20].address }],
        owner: owner.address,
      } as never),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `
      [TransactionExecutionError: An error occurred.

      Request Arguments:
        from:  0x9bf99956E6Dd7E625322CC86dc5eCb6073404799

      Details: A local owner account is required to approve a configurable account transaction.
      Version: viem@x.y.z]
    `,
    )
  })

  test('behavior: rejects an access key owner account', async () => {
    const owner_1 = accounts[3]
    const owner_2 = accounts[4]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x10613c, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: owner_2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const pending = await sendTransactionSync(client, {
      account: account,
      calls: [{ data: '0xdeadbeef', to: accounts[20].address }],
      owner: owner_1,
    })

    await expect(
      sendTransactionSync(client, {
        account,
        hash: pending.transactionHash,
        owner: accessKey,
      } as never),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [TransactionExecutionError: An error occurred.

      Request Arguments:
        from:  0x3Fe8E47840E04B8d1f0cf9d83Fb0e7f54F51242D

      Details: A Tempo owner account is required to approve a stored configurable account transaction.
      Version: viem@x.y.z]
    `)

    const receipt = await sendTransactionSync(client, {
      account,
      hash: pending.transactionHash,
      owner: owner_2,
    })
    expect(receipt.status).toMatchInlineSnapshot(`"success"`)
  })

  test('behavior: 2-of-3 (M-of-N): threshold subset of owners approves', async () => {
    const owner_1 = accounts[3]
    const owner_2 = accounts[4]
    const owner_3 = accounts[5]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address, owner_3.address],
      salt: toHex(0x106122, { size: 32 }),
      threshold: 2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const pending = await sendTransactionSync(client, {
      account: account,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: owner_1,
    })
    expect(pending.status).toBe('pending')

    const success = await sendTransactionSync(client, {
      account,
      hash: pending.transactionHash,
      owner: owner_3,
    })
    const receipt = await getReceipt(success)
    expect(receipt.from).toBe(account.address.toLowerCase())
  })

  test('behavior: mixed owner key types', async () => {
    const owners = [
      Account.fromSecp256k1(generatePrivateKey()),
      Account.fromP256(P256.randomPrivateKey()),
      Account.fromHeadlessWebAuthn(P256.randomPrivateKey(), {
        origin: 'https://example.com',
        rpId: 'example.com',
      }),
      Account.fromWebCryptoP256(await WebCryptoP256.createKeyPair()),
    ]
    const account = Account.fromConfig({
      address: 'infer',
      owners,
      salt: toHex(0x106123, { size: 32 }),
      threshold: owners.length,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    for (let nonce = 0; nonce < 2; nonce++) {
      const pending = await sendTransactionSync(client, {
        account: account,
        calls: [{ to: accounts[20].address, value: 0n }],
        owner: owners[0],
      })
      for (const owner of owners.slice(1, -1)) {
        const operation = await sendTransactionSync(client, {
          account,
          hash: pending.transactionHash,
          owner: owner,
        })
        expect(operation.status).toBe('pending')
      }
      const success = await sendTransactionSync(client, {
        account,
        hash: pending.transactionHash,
        owner: owners[3],
      })

      assertSuccess(success)
      const transaction = await getTransaction(client, {
        hash: success.transactionHash,
      })
      expect(transaction.nonce).toBe(0n)
      expect(transaction.nonceKey).not.toBe(0n)
      expect(transaction.nonceKey).not.toBe(maxUint256)
      expect(transaction.signature?.type).toBe('configurable')
      if (transaction.signature?.type !== 'configurable')
        throw new Error('unreachable')
      expect(
        transaction.signature.signatures
          .map((signature) => signature.type)
          .sort(),
      ).toEqual(['p256', 'p256', 'secp256k1', 'webAuthn'])
      expect(
        transaction.signature.signatures
          .filter((signature) => signature.type === 'p256')
          .map((signature) => signature.prehash)
          .sort(),
      ).toEqual([false, true])
    }
  })

  test('behavior: mixed local and external owners', async () => {
    const localOwner = Account.fromSecp256k1(generatePrivateKey())
    const externalOwner = Account.fromSecp256k1(generatePrivateKey())
    const account = Account.fromConfig({
      address: 'infer',
      owners: [localOwner, externalOwner.address],
      salt: toHex(0x106124, { size: 32 }),
      threshold: 2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    for (let nonce = 0; nonce < 2; nonce++) {
      const pending = await sendTransactionSync(client, {
        account: account,
        calls: [{ to: accounts[20].address, value: 0n }],
        owner: externalOwner,
      })
      expect(pending.status).toBe('pending')
      const success = await sendTransactionSync(client, {
        account,
        hash: pending.transactionHash,
        owner: localOwner,
      })

      const receipt = await getReceipt(success)
      expect(receipt.from).toBe(account.address.toLowerCase())
      const transaction = await getTransaction(client, {
        hash: receipt.transactionHash,
      })
      expect(transaction.nonce).toBe(0n)
      expect(transaction.nonceKey).not.toBe(0n)
      expect(transaction.nonceKey).not.toBe(maxUint256)
      expect(transaction.signature?.type).toBe('configurable')
      if (transaction.signature?.type !== 'configurable')
        throw new Error('unreachable')
      expect(transaction.signature.signatures).toHaveLength(2)
    }
  })

  test('behavior: rejects a nested owner after configuration rotation', () => {
    const child = Account.fromConfig({ owners: [accounts[1]] })
    // @ts-expect-error Verify runtime rejection for untyped callers.
    expect(() => Account.fromConfig({ owners: [child] })).toThrow(
      'Configurable account owners must use primitive signatures.',
    )
  })

  test('behavior: allocates independent nonces for concurrent pending operations', async () => {
    const owner_1 = accounts[12]
    const owner_2 = accounts[13]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106138, { size: 32 }),
      threshold: 2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    await sendTransactionSync(client, {
      account,
      calls: [{ data: '0xdeadbeef', to: accounts[20].address }],
    })

    const [pending_1, pending_2] = await Promise.all([
      sendTransactionSync(client, {
        account: account,
        calls: [{ data: '0x01', to: accounts[20].address }],
        owner: owner_1,
      }),
      sendTransactionSync(client, {
        account: account,
        calls: [{ data: '0x02', to: accounts[20].address }],
        owner: owner_1,
      }),
    ])
    expect(pending_1.transactionHash).not.toBe(pending_2.transactionHash)

    const operation_1 = (
      await getTransaction(client, { hash: pending_1.transactionHash })
    ).operation
    const operation_2 = (
      await getTransaction(client, { hash: pending_2.transactionHash })
    ).operation
    if (!operation_1 || !operation_2)
      throw new Error('Expected account operations.')
    const transaction_1 = TxEnvelopeTempo.deserialize(
      operation_1.transaction as never,
    )
    const transaction_2 = TxEnvelopeTempo.deserialize(
      operation_2.transaction as never,
    )
    expect(transaction_1.nonceKey).not.toBe(maxUint256)
    expect(transaction_2.nonceKey).not.toBe(maxUint256)
    expect(transaction_1.nonceKey).not.toBe(transaction_2.nonceKey)
    expect(transaction_1.nonce).toBe(0n)
    expect(transaction_2.nonce).toBe(0n)
    expect(transaction_1.validAfter).toBeUndefined()
    expect(transaction_1.validBefore).toBeUndefined()
    expect(transaction_2.validAfter).toBeUndefined()
    expect(transaction_2.validBefore).toBeUndefined()

    const [success_1, success_2] = await Promise.all([
      sendTransactionSync(client, {
        account,
        hash: pending_1.transactionHash,
        owner: owner_2,
      }),
      sendTransactionSync(client, {
        account,
        hash: pending_2.transactionHash,
        owner: owner_2,
      }),
    ])
    expect(success_1.status).toBe('success')
    expect(success_2.status).toBe('success')
  })

  test('behavior: submits a complete local configurable account envelope', async () => {
    const owner_1 = accounts[8]
    const owner_2 = accounts[9]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106125, { size: 32 }),
      threshold: 2,
    })
    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const { receipt } = await Actions.token.transferSync(client, {
      account,
      amount: 1n,
      to: accounts[20].address,
      token: feeToken,
    })

    expect(receipt.from).toBe(account.address.toLowerCase())
  })

  test('behavior: address requires a cached config', async () => {
    const account = Account.fromConfig(accounts[0].address)

    await expect(
      sendTransactionSync(client, {
        account: account,
        calls: [{ to: accounts[20].address, value: 0n }],
        owner: accounts[0],
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `
      [TransactionExecutionError: An error occurred.

      Request Arguments:
        from:  0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266

      Details: No current account config is cached for account 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266. Provide the current config.
      Version: viem@x.y.z]
    `,
    )
  })

  test('behavior: an owner account approves a stored operation by hash (initial config)', async () => {
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x106140, { size: 32 }),
      threshold: 2,
    })
    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const pending = await sendTransactionSync(client, {
      account,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: owner_1,
    })
    const success = await sendTransactionSync(client, {
      account: owner_2,
      hash: pending.transactionHash,
    })

    expect(pending.operation?.config.version).toBe(0n)
    expect(success.from).toBe(account.address.toLowerCase())
    expect({
      operation: {
        status: success.operation?.status,
        threshold: success.operation?.threshold,
        weight: success.operation?.weight,
      },
      status: success.status,
    }).toMatchInlineSnapshot(`
      {
        "operation": {
          "status": "success",
          "threshold": 2,
          "weight": 2,
        },
        "status": "success",
      }
    `)
  })

  test('behavior: an owner account approves a stored operation by hash (current config)', async () => {
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]
    const owner_3 = accounts[3]
    const transport = withRelay(http(), {
      plugins: [Relay.accounts({ store: Store.memory() })],
    })
    const client = createClient({
      chain: tempoLocalnet,
      tokens: tokens,
      transport,
    })
    // The owner is the client's account, so a hash approval takes no parameters besides `hash`.
    const client_owner = createClient({
      account: owner_3,
      chain: tempoLocalnet,
      tokens: tokens,
      transport,
    })
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x106141, { size: 32 }),
      threshold: 2,
    })
    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const { receipt: update } = await Actions.accounts.updateConfigSync(
      client,
      {
        account,
        nextConfig: {
          owners: [
            { owner: owner_1.address, weight: 1 },
            { owner: owner_3.address, weight: 1 },
          ],
          threshold: 2,
        },
        owner: owner_1,
      },
    )
    assertSuccess(
      await sendTransactionSync(client, {
        account: owner_2,
        hash: update.transactionHash,
      }),
    )

    const pending = await sendTransactionSync(client, {
      account: Account.fromConfig(account.address),
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: owner_1,
    })
    const success = await sendTransactionSync(client_owner, {
      hash: pending.transactionHash,
    })

    expect(pending.operation?.config.version).toBe(1n)
    expect(success.from).toBe(account.address.toLowerCase())
    expect({
      operation: {
        status: success.operation?.status,
        threshold: success.operation?.threshold,
        weight: success.operation?.weight,
      },
      status: success.status,
    }).toMatchInlineSnapshot(`
      {
        "operation": {
          "status": "success",
          "threshold": 2,
          "weight": 2,
        },
        "status": "success",
      }
    `)
  })

  test('behavior: rejects a hash approval from an account that does not own the operation', async () => {
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x106142, { size: 32 }),
      threshold: 2,
    })
    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const pending = await sendTransactionSync(client, {
      account,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: owner_1,
    })

    await expect(
      sendTransactionSync(client, {
        account: accounts[3],
        hash: pending.transactionHash,
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [TransactionExecutionError: An error occurred.

      Request Arguments:
        from:  0xCB9fA1eA9b8A3bf422a8639f23Df77ea66020eC2

      Details: Owner account is not an owner of the stored account operation.
      Version: viem@x.y.z]
    `)
  })

  test('behavior: a prepared hash approval signs as the owner account', async () => {
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x106143, { size: 32 }),
      threshold: 2,
    })
    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const pending = await sendTransactionSync(client, {
      account,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: owner_1,
    })

    const request = await prepareTransactionRequest(client, {
      account: owner_2,
      hash: pending.transactionHash,
    })
    const approval = await signTransaction(client, request as never)

    // An owner approval is a signature envelope, not a serialized transaction.
    expect(SignatureEnvelope.deserialize(approval).type).toMatchInlineSnapshot(
      `"secp256k1"`,
    )
  })

  test('behavior: an owner account approves a stored access key operation by hash', async () => {
    const parent = accounts[0]
    const owner_1 = accounts[4]
    const owner_2 = accounts[5]
    const accessKey = Account.fromConfig(
      {
        owners: [owner_1.address, owner_2.address],
        salt: toHex(0x106144, { size: 32 }),
        threshold: 2,
      },
      { access: parent },
    )
    await Actions.accessKey.authorizeSync(client, {
      account: parent,
      accessKey,
      feeToken: feeToken,
    })
    const pending = await sendTransactionSync(client, {
      account: accessKey,
      calls: [{ to: accounts[20].address, value: 0n }],
      feeToken: feeToken,
      owner: owner_1,
    })

    const success = await sendTransactionSync(client, {
      account: owner_2,
      hash: pending.transactionHash,
    })

    expect(pending.operation?.userAddress).toBe(parent.address.toLowerCase())
    expect(success.from).toBe(parent.address.toLowerCase())
    expect(success.status).toMatchInlineSnapshot(`"success"`)
  })

  test('behavior: coordinates access key authorization approvals', async () => {
    const owner_1 = accounts[18]
    const owner_2 = accounts[19]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x10612c, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const pending = await Actions.accessKey.signAuthorization(client, {
      accessKey,
      account: account,
      owner: owner_1,
    })
    expect(pending).toMatchInlineSnapshot(
      {
        address: expect.any(String),
        hash: expect.any(String),
        operation: {
          approvals: [expect.any(String)],
          createdAt: expect.any(Number),
          hash: expect.any(String),
          keyAuthorization: expect.any(String),
          updatedAt: expect.any(Number),
        },
        signature: expect.anything(),
      },
      `
      {
        "account": "0x66dc65480d8c4fcfa52a751db40c78163bdcb62f",
        "address": Any<String>,
        "chainId": 1337n,
        "hash": Any<String>,
        "operation": {
          "account": "0x66dc65480d8c4fcfa52a751db40c78163bdcb62f",
          "approvals": [
            Any<String>,
          ],
          "config": {
            "owners": [
              {
                "owner": "0x1e2a9422ebcf2bb0f435d624910ee5086e523248",
                "weight": 1,
              },
              {
                "owner": "0x8d610d35f9c616b6accba492eae3e83724b300a4",
                "weight": 1,
              },
            ],
            "salt": "0x000000000000000000000000000000000000000000000000000000000010612c",
            "threshold": 2,
            "version": 0n,
          },
          "createdAt": Any<Number>,
          "hash": Any<String>,
          "keyAuthorization": Any<String>,
          "signatureCount": 1,
          "status": "pending",
          "threshold": 2,
          "type": "keyAuthorization",
          "updatedAt": Any<Number>,
          "weight": 1,
        },
        "signature": Anything,
        "status": "pending",
        "type": "secp256k1",
      }
    `,
    )
    await expect(
      client.accounts.getOperation({ hash: pending.hash }),
    ).resolves.toStrictEqual(pending.operation)

    const duplicate = await client.accessKey.signAuthorization({
      hash: pending.hash,
      owner: owner_1,
    })
    expect(duplicate.operation).toStrictEqual(pending.operation)

    const { receipt: unrelatedReceipt } = await Actions.token.transferSync(
      client,
      {
        account,
        amount: 1n,
        to: accounts[20].address,
        token: feeToken,
      },
    )
    expect(unrelatedReceipt.status).toMatchInlineSnapshot(`"success"`)

    const success = await client.accessKey.signAuthorization({
      hash: pending.hash,
      owner: owner_2,
    })
    expect(success).toMatchInlineSnapshot(
      {
        address: expect.any(String),
        hash: expect.any(String),
        operation: {
          approvals: [expect.any(String), expect.any(String)],
          createdAt: expect.any(Number),
          hash: expect.any(String),
          keyAuthorization: expect.any(String),
          updatedAt: expect.any(Number),
        },
        signature: expect.anything(),
      },
      `
      {
        "account": "0x66dc65480d8c4fcfa52a751db40c78163bdcb62f",
        "address": Any<String>,
        "chainId": 1337n,
        "hash": Any<String>,
        "operation": {
          "account": "0x66dc65480d8c4fcfa52a751db40c78163bdcb62f",
          "approvals": [
            Any<String>,
            Any<String>,
          ],
          "config": {
            "owners": [
              {
                "owner": "0x1e2a9422ebcf2bb0f435d624910ee5086e523248",
                "weight": 1,
              },
              {
                "owner": "0x8d610d35f9c616b6accba492eae3e83724b300a4",
                "weight": 1,
              },
            ],
            "salt": "0x000000000000000000000000000000000000000000000000000000000010612c",
            "threshold": 2,
            "version": 0n,
          },
          "createdAt": Any<Number>,
          "hash": Any<String>,
          "keyAuthorization": Any<String>,
          "signatureCount": 2,
          "status": "success",
          "threshold": 2,
          "type": "keyAuthorization",
          "updatedAt": Any<Number>,
          "weight": 2,
        },
        "signature": Anything,
        "status": "success",
        "type": "secp256k1",
      }
    `,
    )
    await expect(
      client.accounts.getOperation({ hash: success.hash }),
    ).resolves.toStrictEqual(success.operation)
    await expect(
      client.accounts.getOperation({ hash: `0x${'ff'.repeat(32)}` }),
    ).resolves.toMatchInlineSnapshot(`null`)
    const { receipt } = await Actions.token.transferSync(client, {
      account: accessKey,
      amount: 1n,
      keyAuthorization: success,
      to: accounts[20].address,
      token: feeToken,
    })

    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(account.address.toLowerCase())
  })

  test('behavior: coordinates current-config access key authorization approvals', async () => {
    const owner_1 = accounts[4]
    const owner_2 = accounts[5]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106140, { size: 32 }),
      threshold: 2,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const { receipt: updatePending } = await Actions.accounts.updateConfigSync(
      client,
      {
        account: account,
        nextConfig: {
          owners: account.config.owners,
          threshold: account.config.threshold,
        },
        owner: owner_1,
      },
    )
    expect(updatePending.status).toMatchInlineSnapshot(`"pending"`)
    const updateSuccess = await sendTransactionSync(client, {
      account,
      hash: updatePending.transactionHash,
      owner: owner_2,
    })
    assertSuccess(updateSuccess)

    const config = await client.accounts.getConfig({ address: account.address })
    if (!config) throw new Error('Expected current account config.')
    expect(config.version).toMatchInlineSnapshot(`1n`)
    const currentAccount = Account.fromConfig({
      address: account.address,
      ...config,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: currentAccount,
    })

    const pending = await client.accessKey.signAuthorization({
      accessKey,
      account: currentAccount,
      owner: owner_1,
    })
    expect(pending.status).toMatchInlineSnapshot(`"pending"`)
    expect(pending.operation.config.version).toMatchInlineSnapshot(`1n`)

    const success = await client.accessKey.signAuthorization({
      hash: pending.hash,
      owner: owner_2,
    })
    expect(success.status).toMatchInlineSnapshot(`"success"`)
    expect(success.operation.config.version).toMatchInlineSnapshot(`1n`)

    const { receipt } = await Actions.token.transferSync(client, {
      account: accessKey,
      amount: 1n,
      keyAuthorization: success,
      to: accounts[20].address,
      token: feeToken,
    })
    expect(receipt.status).toMatchInlineSnapshot(`"success"`)
    expect(receipt.from).toBe(account.address.toLowerCase())

    await expect(
      sendTransactionSync(client, {
        account: accessKey,
        calls: [
          Actions.accounts.updateConfig.call({
            currentConfig: config,
            nextConfig: {
              owners: config.owners,
              threshold: config.threshold,
            },
          }),
        ],
      }),
    ).rejects.toThrowError(/Execution reverted/)
  })

  test('behavior: coordinates weighted access key authorization approvals', async () => {
    const [heavy, light_1, light_2] = [
      accounts[6],
      accounts[7],
      accounts[8],
    ].sort((a, b) => a.address.localeCompare(b.address))
    const account = Account.fromConfig({
      address: 'infer',
      owners: [
        { owner: heavy, weight: 2 },
        { owner: light_1, weight: 1 },
        { owner: light_2, weight: 1 },
      ],
      salt: toHex(0x106141, { size: 32 }),
      threshold: 3,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const pending = await client.accessKey.signAuthorization({
      accessKey,
      account: account,
      owner: heavy,
    })
    expect(pending.status).toMatchInlineSnapshot(`"pending"`)
    expect(pending.operation.weight).toMatchInlineSnapshot(`2`)

    const success = await client.accessKey.signAuthorization({
      hash: pending.hash,
      owner: light_1,
    })
    expect(success.status).toMatchInlineSnapshot(`"success"`)
    expect(success.operation.signatureCount).toMatchInlineSnapshot(`2`)
    expect(success.operation.weight).toMatchInlineSnapshot(`3`)

    const { receipt } = await Actions.token.transferSync(client, {
      account: accessKey,
      amount: 1n,
      keyAuthorization: success,
      to: accounts[20].address,
      token: feeToken,
    })
    expect(receipt.status).toMatchInlineSnapshot(`"success"`)
  })

  test('behavior: rejects nested access key authorization owners', () => {
    const child = Account.fromConfig({ owners: [accounts[1]] })
    // @ts-expect-error Verify runtime rejection for untyped callers.
    expect(() => Account.fromConfig({ owners: [child] })).toThrow(
      'Configurable account owners must use primitive signatures.',
    )
  })

  test('behavior: coordinates mixed-key access key authorization approvals', async () => {
    const owners = [
      Account.fromSecp256k1(generatePrivateKey()),
      Account.fromP256(P256.randomPrivateKey()),
      Account.fromHeadlessWebAuthn(P256.randomPrivateKey(), {
        origin: 'https://example.com',
        rpId: 'example.com',
      }),
    ]
    const account = Account.fromConfig({
      address: 'infer',
      owners,
      salt: toHex(0x106144, { size: 32 }),
      threshold: owners.length,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const pending = await client.accessKey.signAuthorization({
      accessKey,
      account: account,
      owner: owners[0],
    })
    const pending_2 = await client.accessKey.signAuthorization({
      hash: pending.hash,
      owner: owners[1],
    })
    expect(pending_2.status).toMatchInlineSnapshot(`"pending"`)
    const success = await client.accessKey.signAuthorization({
      hash: pending.hash,
      owner: owners[2],
    })
    expect(success.status).toMatchInlineSnapshot(`"success"`)
    if (success.signature.type !== 'configurable')
      throw new Error('unreachable')
    expect(
      success.signature.signatures.map((signature) => signature.type).sort(),
    ).toMatchInlineSnapshot(`
      [
        "p256",
        "secp256k1",
        "webAuthn",
      ]
    `)

    const { receipt } = await Actions.token.transferSync(client, {
      account: accessKey,
      amount: 1n,
      keyAuthorization: success,
      to: accounts[20].address,
      token: feeToken,
    })
    expect(receipt.status).toMatchInlineSnapshot(`"success"`)
  })

  test('behavior: accepts multiple access key approvals in one request', async () => {
    const owner_1 = accounts[11]
    const owner_2 = accounts[12]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106145, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const authorization = await Actions.accessKey.signAuthorization(client, {
      accessKey,
      account,
    })
    const operation = AccountOperation.fromRpc(
      (await client.request({
        method: 'account_approveKeyAuthorization',
        params: [{ keyAuthorization: KeyAuthorization.toRpc(authorization) }],
      } as never)) as AccountOperation.KeyAuthorizationRpc,
    )
    expect(operation.status).toMatchInlineSnapshot(`"success"`)
    expect(operation.signatureCount).toMatchInlineSnapshot(`2`)
    const keyAuthorization_ = KeyAuthorization.deserialize(
      operation.keyAuthorization,
    )
    if (!keyAuthorization_.signature)
      throw new Error('Expected signed key authorization.')
    const keyAuthorization = keyAuthorization_ as KeyAuthorization.Signed

    const { receipt } = await Actions.token.transferSync(client, {
      account: accessKey,
      amount: 1n,
      keyAuthorization,
      to: accounts[20].address,
      token: feeToken,
    })
    expect(receipt.status).toMatchInlineSnapshot(`"success"`)
  })

  test('behavior: invalidates a version-0 authorization after a config update', async () => {
    const owner_1 = accounts[13]
    const owner_2 = accounts[14]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106146, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const authorization = await client.accessKey.signAuthorization({
      accessKey,
      account: account,
      owner: owner_1,
    })
    expect(authorization.status).toMatchInlineSnapshot(`"pending"`)

    const { receipt: updatePending } = await Actions.accounts.updateConfigSync(
      client,
      {
        account: account,
        nextConfig: {
          owners: account.config.owners,
          threshold: account.config.threshold,
        },
        owner: owner_1,
      },
    )
    const updateSuccess = await sendTransactionSync(client, {
      account,
      hash: updatePending.transactionHash,
      owner: owner_2,
    })
    assertSuccess(updateSuccess)

    await expect(
      client.accessKey.signAuthorization({
        hash: authorization.hash,
        owner: owner_2,
      }),
    ).rejects.toThrowError(/Account config does not match account/)
    expect(
      (await client.accounts.getOperation({ hash: authorization.hash }))
        ?.status,
    ).toMatchInlineSnapshot(`"pending"`)
  })

  test('behavior: coordinates concurrent authorization quorum approvals', async () => {
    const owner_1 = accounts[15]
    const owner_2 = accounts[16]
    const owner_3 = accounts[17]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2, owner_3],
      salt: toHex(0x106147, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })

    const pending = await client.accessKey.signAuthorization({
      accessKey,
      account: account,
      owner: owner_1,
    })
    const [success_1, success_2] = await Promise.all([
      client.accessKey.signAuthorization({
        hash: pending.hash,
        owner: owner_2,
      }),
      client.accessKey.signAuthorization({
        hash: pending.hash,
        owner: owner_3,
      }),
    ])
    expect(success_1.operation).toStrictEqual(success_2.operation)
    expect(success_1.status).toMatchInlineSnapshot(`"success"`)
    expect(success_1.operation.signatureCount).toMatchInlineSnapshot(`2`)

    const { receipt } = await Actions.token.transferSync(client, {
      account: accessKey,
      amount: 1n,
      keyAuthorization: success_1,
      to: accounts[20].address,
      token: feeToken,
    })
    expect(receipt.status).toMatchInlineSnapshot(`"success"`)
  })

  test('behavior: rejects invalid authorization approvals', async () => {
    const owner_1 = accounts[18]
    const owner_2 = accounts[19]
    const outsider = accounts[20]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106148, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: account,
    })

    const pending = await client.accessKey.signAuthorization({
      accessKey,
      account: account,
      owner: owner_1,
    })
    await expect(
      client.accessKey.signAuthorization({
        hash: pending.hash,
        owner: outsider,
      }),
    ).rejects.toThrowError(/signature is from non-owner/)

    const signature = SignatureEnvelope.serialize(
      SignatureEnvelope.from(
        await owner_2.sign({ hash: toHex(1, { size: 32 }) }),
      ),
    )
    await expect(
      client.request({
        method: 'account_approveKeyAuthorization',
        params: [{ hash: pending.hash, signature }],
      } as never),
    ).rejects.toThrowError(/signature is from non-owner/)

    const authorization = await Actions.accessKey.signAuthorization(client, {
      accessKey,
      account,
    })
    await expect(
      client.request({
        method: 'account_approveKeyAuthorization',
        params: [
          {
            keyAuthorization: {
              ...KeyAuthorization.toRpc(authorization),
              account: outsider.address,
            },
          },
        ],
      } as never),
    ).rejects.toThrowError(
      /Configurable account key authorization account does not match its signature/,
    )
  })

  test('behavior: upgrades a 1-of-1 account to a passkey-compatible 1-of-2 account', async () => {
    const owner = accounts[18]
    const passkeyOwner = Account.fromP256(P256.randomPrivateKey())
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner],
      salt: toHex(0x106135, { size: 32 }),
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    await Actions.token.transferSync(client, {
      account,
      amount: 1n,
      to: accounts[20].address,
      token: feeToken,
    })
    const { receipt } = await Actions.accounts.updateConfigSync(client, {
      account,
      currentConfig: account.config,
      nextConfig: {
        owners: [
          { owner: owner.address, weight: 1 },
          { owner: passkeyOwner.address, weight: 1 },
        ],
        threshold: 1,
      },
    })

    expect(receipt.status).toBe('success')
    expect(
      await Actions.accounts.getConfigCommitment(client, {
        account: account.address,
      }),
    ).toBe(
      AccountConfig.getCommitment(
        AccountConfig.from({
          owners: [
            { owner: owner.address, weight: 1 },
            { owner: passkeyOwner.address, weight: 1 },
          ],
          salt: account.config.salt,
          threshold: 1,
          version: 1,
        }),
      ),
    )
  })

  test('behavior: broadcasts multiple approvals from one submission', async () => {
    const account = Account.fromConfig({
      address: 'infer',
      owners: [accounts[3], accounts[4]],
      salt: toHex(0x106121, { size: 32 }),
      threshold: 2,
    })
    const recipient = accounts[19].address

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const balance = await Actions.token.getBalance(client, {
      account: recipient,
      token: feeToken,
    })
    const { receipt } = await Actions.token.transferSync(client, {
      account,
      amount: 3n,
      to: recipient,
      token: feeToken,
    })
    expect(
      (
        await Actions.token.getBalance(client, {
          account: recipient,
          token: feeToken,
        })
      ).amount - balance.amount,
    ).toMatchInlineSnapshot(`3n`)
    const transaction = await getTransaction(client, {
      hash: receipt.transactionHash,
    })
    expect(transaction.signature).toMatchInlineSnapshot(
      {
        signatures: expect.any(Array),
      },
      `
      {
        "account": "0xe9a30b6ea676b6aa0aaa658d4c452ccfa14f79d8",
        "config": {
          "owners": [
            {
              "owner": "0xcb9fa1ea9b8a3bf422a8639f23df77ea66020ec2",
              "weight": 1,
            },
            {
              "owner": "0xefdd9ca0e063bd6974d8fa944a747620fe7032e3",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000106121",
          "threshold": 2,
          "version": 0n,
        },
        "signatures": Any<Array>,
        "type": "configurable",
      }
    `,
    )
  })

  test('behavior: serializes identical transactions when approvals cross quorum concurrently', async () => {
    const owner_1 = accounts[5]
    const owner_2 = accounts[6]
    const owner_3 = accounts[7]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2, owner_3],
      salt: toHex(0x10612f, { size: 32 }),
      threshold: 2,
    })
    const store = Store.memory()
    let collect = false
    const broadcast = withResolvers<void>()
    const release = withResolvers<void>()
    const baseTransport = http()
    const transport: Transport = (options) => {
      const value = baseTransport(options)
      return {
        ...value,
        request: async (request) => {
          if (collect && request.method === 'eth_sendRawTransactionSync') {
            broadcast.resolve()
            await release.promise
          }
          return await value.request(request as never)
        },
      }
    }
    const client = createClient({
      chain: tempoLocalnet,
      tokens: tokens,
      transport: withRelay(transport, {
        plugins: [Relay.accounts({ store })],
      }),
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const pending = await sendTransactionSync(client, {
      account: account,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: owner_1,
    })
    expect(pending.status).toBe('pending')

    collect = true
    const submission_1 = sendTransactionSync(client, {
      account,
      hash: pending.transactionHash,
      owner: owner_2,
      timeout: 60_000,
    })
    await broadcast.promise
    const submitting = (
      await getTransaction(client, { hash: pending.transactionHash })
    ).operation
    expect(submitting?.status).toMatchInlineSnapshot(`"submitting"`)
    if (submitting?.status !== 'submitting') throw new Error('unreachable')
    if (!submitting.submissionId) throw new Error('Expected submission ID.')
    expect(submitting.expiresAt).toBeGreaterThan(Date.now() + 60_000)

    const submission_2 = sendTransactionSync(client, {
      account,
      hash: pending.transactionHash,
      owner: owner_3,
    })
    await setTimeout(100)

    release.resolve()
    const [receipt_1, receipt_2] = await Promise.all([
      submission_1,
      submission_2,
    ])
    expect(receipt_1.status).toMatchInlineSnapshot(`"success"`)
    expect(receipt_2).toStrictEqual(receipt_1)
    const operation = (
      await getTransaction(client, { hash: pending.transactionHash })
    ).operation
    expect(operation?.status).toMatchInlineSnapshot(`"success"`)
    await expect(
      store.getItem(
        `configurableAccount:submission:${pending.transactionHash}:${submitting.submissionId}`,
      ),
    ).resolves.toMatchInlineSnapshot(`null`)
  })

  test('behavior: removes an expired submission before retrying', async () => {
    const owner_1 = accounts[14]
    const owner_2 = accounts[15]
    const account = Account.fromConfig({
      owners: [owner_1, owner_2],
      salt: toHex(0x10613d, { size: 32 }),
      threshold: 2,
    })
    const store = Store.memory()
    const client = createClient({
      chain: tempoLocalnet,
      tokens: tokens,
      transport: withRelay(http(), {
        plugins: [Relay.accounts({ store })],
      }),
    })
    const submissionId = `0x${'cc'.repeat(32)}` as const

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const pending = await sendTransactionSync(client, {
      account,
      calls: [{ data: '0xdeadbeef', to: accounts[20].address }],
      owner: owner_1,
    })
    const operation = await OperationStore.read(store, pending.transactionHash)
    if (operation?.type !== 'transaction' || operation.status !== 'pending')
      throw new Error('Expected pending transaction operation.')
    const approvals = await AccountOperation.selectApprovals({
      account: operation.account,
      approvals: [
        ...operation.approvals,
        SignatureEnvelope.serialize(
          SignatureEnvelope.from(await owner_2.sign({ hash: operation.hash })),
        ),
      ],
      config: operation.config,
      hash: operation.hash,
    })
    const submitting = AccountOperation.from({
      ...operation,
      approvals: approvals.approvals,
      expiresAt: 0,
      signatureCount: approvals.signatureCount,
      status: 'submitting',
      submissionId,
      updatedAt: Date.now(),
      weight: approvals.weight,
    })
    await OperationStore.writeSubmission(
      store,
      operation.hash,
      submissionId,
      AccountOperation.serializeTransaction(submitting, {
        approvals: approvals.selectedApprovals,
      }),
    )
    await OperationStore.update(store, operation.hash, (current) => {
      if (current?.type !== 'transaction')
        throw new Error('Expected transaction operation.')
      return submitting
    })
    const submissionKey = `configurableAccount:submission:${operation.hash}:${submissionId}`
    expect(await store.getItem(submissionKey)).toBeTypeOf('string')

    const receipt = await sendTransactionSync(client, {
      account,
      hash: operation.hash,
      owner: owner_2,
    })

    expect(receipt.status).toMatchInlineSnapshot(`"success"`)
    await expect(store.getItem(submissionKey)).resolves.toMatchInlineSnapshot(
      `null`,
    )
  })

  test('behavior: reconciles a successful broadcast after a transport error', async () => {
    const owner_1 = accounts[5]
    const owner_2 = accounts[6]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106134, { size: 32 }),
      threshold: 2,
    })
    const controller = new AbortController()
    const store = Store.memory()
    let abortResponse = false
    const baseTransport = http()
    const transport: Transport = (options) => {
      const value = baseTransport(options)
      return {
        ...value,
        request: async (request, requestOptions) => {
          if (
            abortResponse &&
            request.method === 'eth_sendRawTransactionSync'
          ) {
            if (!Array.isArray(request.params) || request.params[1] !== 5_000)
              throw new Error('Expected forwarded synchronous timeout.')
            abortResponse = false
            await value.request(request as never, requestOptions)
            controller.abort()
            throw controller.signal.reason
          }
          return await value.request(request as never, requestOptions)
        },
      }
    }
    const client = createClient({
      chain: tempoLocalnet,
      tokens: tokens,
      transport: withRelay(transport, {
        plugins: [Relay.accounts({ store })],
      }),
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const pending = await sendTransactionSync(client, {
      account: account,
      calls: [{ data: '0xdeadbeef', to: accounts[20].address }],
      owner: owner_1,
    })
    abortResponse = true
    const receipt = await sendTransactionSync(client, {
      account,
      hash: pending.transactionHash,
      owner: owner_2,
      timeout: 5_000,
    })
    expect(receipt.status).toMatchInlineSnapshot(`"success"`)

    const stored = (
      await getTransaction(client, { hash: pending.transactionHash })
    ).operation
    expect(stored?.status).toMatchInlineSnapshot(`"success"`)
  })

  test('behavior: ignores cleanup errors after a successful submission', async () => {
    const owner_1 = accounts[10]
    const owner_2 = accounts[11]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x10613b, { size: 32 }),
      threshold: 2,
    })
    const backing = Store.memory()
    const store: Store.Atomic = {
      compareAndSet(key, expected, value, options) {
        return backing.compareAndSet(key, expected, value, options)
      },
      getItem(key) {
        return backing.getItem(key)
      },
      removeItem() {
        throw new Error('Cleanup failed.')
      },
      setItem(key, value) {
        return backing.setItem(key, value)
      },
    }
    const broadcast = withResolvers<void>()
    const release = withResolvers<void>()
    let hold = false
    const baseTransport = http()
    const transport: Transport = (options) => {
      const value = baseTransport(options)
      return {
        ...value,
        request: async (request, requestOptions) => {
          if (hold && request.method === 'eth_sendRawTransactionSync') {
            hold = false
            const result = await value.request(request as never, requestOptions)
            broadcast.resolve()
            await release.promise
            return result as never
          }
          return await value.request(request as never, requestOptions)
        },
      }
    }
    const client = createClient({
      chain: tempoLocalnet,
      tokens: tokens,
      transport: withRelay(transport, {
        plugins: [Relay.accounts({ store })],
      }),
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const pending = await sendTransactionSync(client, {
      account: account,
      calls: [{ data: '0xdeadbeef', to: accounts[20].address }],
      owner: owner_1,
    })
    expect(pending.status).toMatchInlineSnapshot(`"pending"`)

    hold = true
    const submission = sendTransactionSync(client, {
      account,
      hash: pending.transactionHash,
      owner: owner_2,
    })
    await Promise.race([
      broadcast.promise,
      submission.then(() => {
        throw new Error('Expected blocked submission.')
      }),
    ])
    const transaction = await getTransaction(client, {
      hash: pending.transactionHash,
    })
    expect(transaction.operation?.status).toMatchInlineSnapshot(`"success"`)

    release.resolve()
    const receipt = await submission
    expect(receipt.status).toMatchInlineSnapshot(`"success"`)
  })

  test('behavior: does not settle a replaced submission', async () => {
    const owner_1 = accounts[12]
    const owner_2 = accounts[13]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x10613c, { size: 32 }),
      threshold: 2,
    })
    const store = Store.memory()
    const replacementId = `0x${'bb'.repeat(32)}` as const
    const broadcast = withResolvers<void>()
    const release = withResolvers<void>()
    let hold = false
    let operationHash: `0x${string}` | undefined
    let replaceSubmission = false
    const baseTransport = http()
    const transport: Transport = (options) => {
      const value = baseTransport(options)
      return {
        ...value,
        request: async (request, requestOptions) => {
          if (hold && request.method === 'eth_sendRawTransactionSync') {
            hold = false
            const result = await value.request(request as never, requestOptions)
            broadcast.resolve()
            await release.promise
            return result as never
          }
          if (
            replaceSubmission &&
            request.method === 'eth_getTransactionByHash'
          ) {
            replaceSubmission = false
            if (!operationHash) throw new Error('Expected operation hash.')
            await OperationStore.update(store, operationHash, (current) => {
              if (
                current?.type !== 'transaction' ||
                current.status !== 'submitting'
              )
                throw new Error('Expected submitting operation.')
              return AccountOperation.from({
                ...current,
                submissionId: replacementId,
                updatedAt: Date.now(),
              })
            })
          }
          return await value.request(request as never, requestOptions)
        },
      }
    }
    const client = createClient({
      chain: tempoLocalnet,
      tokens: tokens,
      transport: withRelay(transport, {
        plugins: [Relay.accounts({ store })],
      }),
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const pending = await sendTransactionSync(client, {
      account: account,
      calls: [{ data: '0xdeadbeef', to: accounts[20].address }],
      owner: owner_1,
    })
    expect(pending.status).toMatchInlineSnapshot(`"pending"`)
    operationHash = pending.transactionHash

    hold = true
    const submission = sendTransactionSync(client, {
      account,
      hash: pending.transactionHash,
      owner: owner_2,
    })
    await Promise.race([
      broadcast.promise,
      submission.then(() => {
        throw new Error('Expected blocked submission.')
      }),
    ])
    const submitting = await OperationStore.read(store, operationHash)
    if (
      submitting?.type !== 'transaction' ||
      submitting.status !== 'submitting'
    )
      throw new Error('Expected submitting operation.')

    replaceSubmission = true
    await expect(
      getTransaction(client, { hash: operationHash }),
    ).rejects.toThrowError(OperationStore.InvalidStoreValueError)
    const replaced = await OperationStore.read(store, operationHash)
    if (replaced?.type !== 'transaction' || replaced.status !== 'submitting')
      throw new Error('Expected submitting operation.')
    expect(replaced.submissionId).toMatchInlineSnapshot(`"${replacementId}"`)

    await OperationStore.update(store, operationHash, (current) => {
      if (current?.type !== 'transaction' || current.status !== 'submitting')
        throw new Error('Expected submitting operation.')
      return AccountOperation.from({
        ...current,
        submissionId: submitting.submissionId,
        updatedAt: Date.now(),
      })
    })
    release.resolve()
    const receipt = await submission
    expect(receipt.status).toMatchInlineSnapshot(`"success"`)
  })

  test('behavior: retries the same transaction after submission fails', async () => {
    const owner_1 = accounts[8]
    const owner_2 = accounts[9]
    const account = Account.fromConfig({
      address: 'infer',
      owners: [owner_1, owner_2],
      salt: toHex(0x106130, { size: 32 }),
      threshold: 2,
    })
    const store = Store.memory()
    let fail = false
    const broadcast = withResolvers<void>()
    const release = withResolvers<void>()
    const baseTransport = http()
    const transport: Transport = (options) => {
      const value = baseTransport(options)
      return {
        ...value,
        request: async (request, requestOptions) => {
          if (fail && request.method === 'eth_sendRawTransactionSync') {
            fail = false
            broadcast.resolve()
            await release.promise
            throw new Error('Submission failed.')
          }
          return await value.request(request as never, requestOptions)
        },
      }
    }
    const client = createClient({
      chain: tempoLocalnet,
      tokens: tokens,
      transport: withRelay(transport, {
        plugins: [Relay.accounts({ store })],
      }),
    })

    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '10000' },
      to: account.address,
      token: feeToken,
    })
    const pending = await sendTransactionSync(client, {
      account: account,
      calls: [{ to: accounts[20].address, value: 0n }],
      owner: owner_1,
    })
    expect(pending.status).toBe('pending')

    fail = true
    const failed = sendTransactionSync(client, {
      account,
      hash: pending.transactionHash,
      owner: owner_2,
    })
    await broadcast.promise
    const submitting = (
      await getTransaction(client, { hash: pending.transactionHash })
    ).operation
    expect(submitting?.status).toMatchInlineSnapshot(`"submitting"`)
    if (submitting?.status !== 'submitting' || !submitting.submissionId)
      throw new Error('Expected submitting operation.')
    release.resolve()
    await expect(failed).rejects.toThrowErrorMatchingInlineSnapshot(
      `
      [TransactionExecutionError: An error occurred.

      Request Arguments:
        from:  0x26b3E34671B65671e502c8fE2300B89B64d4c2A1

      Details: Internal error
      Version: viem@x.y.z]
    `,
    )
    const failedOperation = (
      await getTransaction(client, { hash: pending.transactionHash })
    ).operation
    expect(failedOperation?.status).toBe('pending')
    expect(failedOperation?.weight).toBe(2)
    await expect(
      store.getItem(
        `configurableAccount:submission:${pending.transactionHash}:${submitting.submissionId}`,
      ),
    ).resolves.toMatchInlineSnapshot(`null`)

    const success = await sendTransactionSync(client, {
      account,
      hash: pending.transactionHash,
      owner: owner_2,
    })
    assertSuccess(success)
    const operation = (
      await getTransaction(client, { hash: pending.transactionHash })
    ).operation
    expect(operation?.status).toBe('success')
    if (operation?.status !== 'success') throw new Error('unreachable')
    expect(operation.transactionHash).toBe(success.transactionHash)
  })
})

function assertSuccess(
  receipt: Transaction.TransactionReceipt,
): asserts receipt is Transaction.TransactionReceipt<
  bigint,
  number,
  'success'
> {
  if (receipt.status !== 'success') throw new Error('Expected success.')
}

async function getReceipt(
  receipt: Transaction.TransactionReceipt,
): Promise<Transaction.TransactionReceipt> {
  assertSuccess(receipt)
  return receipt
}

test.runIf(nodeEnv === 'localnet')(
  'infers the chain for independent owners through a Fetch relay',
  async () => {
    const resolver = createClientResolver({
      chains: [chain],
      transport: () => http(),
    })
    const relay = Relay.create({
      getClient: resolver.getClient,
      plugins: [Relay.accounts({ store: Store.memory() })],
    })
    const server = Http.createServer(createRequestListener(relay.fetch))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    try {
      const address = server.address()
      if (!address || typeof address === 'string')
        throw new Error('Expected TCP listener')
      const client = createClient({
        chain: chain,
        transport: withRelay(
          http(),
          viem_http(`http://127.0.0.1:${address.port}`),
        ),
      })
      const owner_1 = accounts[17]
      const owner_2 = accounts[18]
      const account = Account.fromConfig({
        address: 'infer',
        owners: [owner_1, owner_2],
        threshold: 2,
        salt: toHex(0x72656c6179, { size: 32 }),
      })
      await Actions.token.transferSync(getClient(), {
        account: accounts[0],
        amount: 10_000_000n,
        to: account.address,
        token: feeToken,
      })
      const pending = await sendTransactionSync(client, {
        account,
        calls: [
          Actions.token.transfer.call(client, {
            amount: 1n,
            to: accounts[19].address,
            token: feeToken,
          }),
        ],
        owner: owner_1,
      })
      expect(pending.status).toBe('pending')
      const receipt = await sendTransactionSync(client, {
        account,
        hash: pending.transactionHash,
        owner: owner_2,
      })
      expect(receipt.status).toBe('success')
      const transaction = await getTransaction(client, {
        hash: pending.transactionHash,
      })
      expect(transaction.operation?.transactionHash).toBe(
        receipt.transactionHash,
      )
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
    }
  },
)

test.runIf(nodeEnv === 'localnet')(
  'coordinates pending operations through an http transport to a Fetch relay',
  async () => {
    const relay = Relay.create({
      client: createClient({ chain: chain, transport: http() }),
      plugins: [Relay.accounts({ store: Store.memory() })],
    })
    const server = Http.createServer(createRequestListener(relay.fetch))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    try {
      const address = server.address()
      if (!address || typeof address === 'string')
        throw new Error('Expected TCP listener')
      const client = createClient({
        chain: chain,
        transport: viem_http(`http://127.0.0.1:${address.port}`),
      })
      const owner_1 = accounts[15]
      const owner_2 = accounts[16]
      const account = Account.fromConfig({
        address: 'infer',
        owners: [owner_1, owner_2],
        threshold: 2,
        salt: toHex(0x68747470, { size: 32 }),
      })
      await Actions.token.transferSync(getClient(), {
        account: accounts[0],
        amount: 10_000_000n,
        to: account.address,
        token: feeToken,
      })

      const pending_1 = await sendTransactionSync(client, {
        account,
        calls: [{ data: '0x01', to: accounts[19].address }],
        owner: owner_1,
      })
      // An address-only account loads its config from the relay.
      const pending_2 = await sendTransactionSync(client, {
        account: Account.fromConfig(account.address),
        calls: [{ data: '0x02', to: accounts[19].address }],
        owner: owner_1,
      })
      const [transaction_1, transaction_2] = await Promise.all(
        [pending_1, pending_2].map(async ({ transactionHash }) => {
          const { operation } = await getTransaction(client, {
            hash: transactionHash,
          })
          if (!operation) throw new Error('Expected an account operation.')
          return TxEnvelopeTempo.deserialize(operation.transaction as never)
        }),
      )
      expect(transaction_1!.nonceKey).not.toBe(0n)
      expect(transaction_2!.nonceKey).not.toBe(0n)
      expect(transaction_1!.nonceKey).not.toBe(transaction_2!.nonceKey)

      const success_1 = await sendTransactionSync(client, {
        account,
        hash: pending_1.transactionHash,
        owner: owner_2,
      })
      const success_2 = await sendTransactionSync(client, {
        account,
        hash: pending_2.transactionHash,
        owner: owner_2,
      })
      expect([success_1.status, success_2.status]).toMatchInlineSnapshot(`
      [
        "success",
        "success",
      ]
    `)
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
    }
  },
)

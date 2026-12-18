import * as Http from 'node:http'
import { setTimeout } from 'node:timers/promises'
import { createRequestListener } from '@remix-run/node-fetch-server'
import { Hex, RpcRequest, RpcResponse, Value, WebCryptoP256 } from 'ox'
import { AuthorizationTempo, Period, SignatureEnvelope } from 'ox/tempo'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import {
  fillTransaction,
  getCode,
  getTransaction,
  getTransactionCount,
  prepareTransactionRequest,
  sendRawTransaction,
  sendTransaction,
  sendTransactionSync,
  signTransaction,
  verifyHash,
  waitForTransactionReceipt,
} from 'viem/actions'
import {
  Account,
  Actions,
  MlDsa65,
  SlhDsaShake128s,
  Transaction,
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
} from '~test/tempo/config.js'
import * as Prool from '~test/tempo/prool.js'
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

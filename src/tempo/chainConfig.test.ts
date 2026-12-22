import { Signature } from 'ox'
import * as Hex from 'ox/Hex'
import {
  AccountConfig,
  KeyAuthorization,
  SignatureEnvelope,
  SignaturePreAuthorized,
} from 'ox/tempo'
import { getBlock, getBlockNumber } from 'viem/actions'
import { createSiweMessage, verifySiweMessage } from 'viem/siwe'
import { Actions, Transaction } from 'viem/tempo'
import { describe, expect, test, vi } from 'vitest'
import { accounts, feeToken, getClient } from '~test/tempo/config.js'
import { rpcUrl } from '~test/tempo/prool.js'
import { generatePrivateKey } from '../accounts/generatePrivateKey.js'
import { privateKeyToAccount } from '../accounts/privateKeyToAccount.js'
import {
  getTransaction,
  getTransactionReceipt,
  prepareTransactionRequest,
  sendTransactionSync,
  signTransaction,
  verifyHash,
  verifyMessage,
} from '../actions/index.js'
import { supportsFillTransaction } from '../actions/wallet/prepareTransactionRequest.js'
import { mainnet, tempoLocalnet } from '../chains/index.js'
import {
  ContractFunctionExecutionError,
  createClient,
  hexToBytes,
  http,
  parseSignature,
  toHex,
} from '../index.js'
import { defineChain } from '../utils/chain/defineChain.js'
import { hashMessage, keccak256 } from '../utils/index.js'
import { withResolvers } from '../utils/promise/withResolvers.js'
import type { RootAccount } from './Account.js'
import * as accessKeyActions from './actions/accessKey.js'
import { chainConfig } from './chainConfig.js'
import {
  Account,
  Addresses,
  KeyAuthorizationManager,
  P256,
  WebCryptoP256,
} from './index.js'

const client = getClient({
  account: accounts.at(0)!,
})

const maxUint256 = 2n ** 256n - 1n

describe('prepareTransactionRequest', () => {
  describe('behavior: expiring nonce discriminators', () => {
    test.each([
      { nonceKey: 'expiring' as const },
      { nonceKey: maxUint256 },
      { feePayer: true as const },
    ])(
      'preserves caller input in the preparation hook for %o',
      async (mode) => {
        const nonces = [undefined, 0, 42, Number.MAX_SAFE_INTEGER] as const
        const requests = await Promise.all(
          nonces.map((nonce) => {
            const request = { ...mode, nonce, chain: client.chain }
            return chainConfig.prepareTransactionRequest[0](request, {
              client,
              phase: 'beforeFillTransaction',
            })
          }),
        )

        const [random, ...explicit] = requests.map((request) => request?.nonce)
        expect(Number.isSafeInteger(random)).toBe(true)
        expect(explicit).toMatchInlineSnapshot(`
        [
          0,
          42,
          9007199254740991,
        ]
      `)
      },
    )

    test.each([
      { nonceKey: 'expiring' as const },
      { nonceKey: maxUint256 },
      { feePayer: true as const },
    ])('preserves caller input for %o', async (mode) => {
      const nonces = [undefined, 0, 42, Number.MAX_SAFE_INTEGER] as const
      const requests = await Promise.all(
        nonces.map((nonce) =>
          prepareTransactionRequest(client, {
            ...mode,
            nonce,
            parameters: [],
            validAfter: 1_800_000_000,
            validBefore: 1_800_000_025,
          }),
        ),
      )

      const [random, ...explicit] = requests.map((request) => request?.nonce)
      expect(Number.isSafeInteger(random)).toBe(true)
      expect(explicit).toMatchInlineSnapshot(`
        [
          0,
          42,
          9007199254740991,
        ]
      `)
      for (const request of requests) {
        expect(request.nonceKey).toBe(maxUint256)
        expect(request.validAfter).toBe(1_800_000_000)
        expect(request.validBefore).toBe(1_800_000_025)
      }
    })

    test('preserves caller input when concurrency enables expiring nonces', async () => {
      const requests = await Promise.all(
        [42, 43].map((nonce) =>
          prepareTransactionRequest(client, {
            nonce,
            parameters: ['nonce'],
          }),
        ),
      )

      expect(requests.map(({ nonce }) => nonce)).toMatchInlineSnapshot(`
        [
          42,
          43,
        ]
      `)
      for (const request of requests) expect(request.nonceKey).toBe(maxUint256)
    })

    test('preserves discriminators through signing and repeated preparation', async () => {
      const transaction = {
        chainId: client.chain.id,
        calls: [{ to: accounts[1].address }],
        gas: 100_000n,
        maxFeePerGas: 1n,
        maxPriorityFeePerGas: 0n,
        nonceKey: maxUint256,
        validAfter: 1_800_000_000,
        validBefore: 1_800_000_025,
      } as const
      const serialized = await Promise.all(
        [0, 42, Number.MAX_SAFE_INTEGER].map(async (nonce) => {
          const request = await prepareTransactionRequest(client, {
            ...transaction,
            nonce,
            parameters: ['nonce'],
          })
          const repeated = await prepareTransactionRequest(client, {
            ...request,
            parameters: ['nonce'],
          })

          expect(repeated).toEqual(request)

          const signed = await client.account.signTransaction({
            ...transaction,
            nonce: request.nonce,
          })

          expect(
            await client.account.signTransaction({
              ...transaction,
              nonce: repeated.nonce,
            }),
          ).toBe(signed)
          return signed
        }),
      )

      expect(
        serialized.map(
          (transaction) => Transaction.deserialize(transaction).nonce,
        ),
      ).toMatchInlineSnapshot(`
        [
          0,
          42,
          9007199254740991,
        ]
      `)
      expect(new Set(serialized).size).toBe(3)
    })
  })

  test('behavior: expiring nonces for feePayer transactions', async () => {
    const now = Math.floor(Date.now() / 1000)
    const requests = await Promise.all([
      prepareTransactionRequest(client, { feePayer: true }),
      prepareTransactionRequest(client, { feePayer: true }),
      prepareTransactionRequest(client, { feePayer: true }),
    ])

    // All feePayer transactions use expiring nonces (nonceKey = uint256.max)
    expect(requests[0]?.nonceKey).toBe(maxUint256)
    expect(requests[1]?.nonceKey).toBe(maxUint256)
    expect(requests[2]?.nonceKey).toBe(maxUint256)

    // Each gets a distinct nonce discriminator
    const nonces = requests.map((request) => request.nonce)
    expect(nonces.every((nonce) => Number.isSafeInteger(nonce))).toBe(true)
    expect(new Set(nonces).size).toBe(3)

    // All should be immediately valid
    expect(requests[0]?.validAfter).toBeUndefined()
    expect(requests[1]?.validAfter).toBeUndefined()
    expect(requests[2]?.validAfter).toBeUndefined()

    // All should have validBefore set 270 seconds ahead
    expect(requests[0]?.validBefore).toBeGreaterThanOrEqual(now + 270)
    expect(requests[0]?.validBefore).toBeLessThanOrEqual(now + 271)
  })

  test('behavior: explicit nonceKey overrides expiring nonce', async () => {
    const requests = await Promise.all([
      prepareTransactionRequest(client, {
        feePayer: true,
        nonceKey: 42n,
      }),
      prepareTransactionRequest(client, { feePayer: true }),
      prepareTransactionRequest(client, {
        feePayer: true,
        nonceKey: 100n,
      }),
    ])

    // Explicit nonceKey uses 2D nonce mode
    expect(requests[0]?.nonceKey).toBe(42n)
    expect(requests[0]?.validBefore).toBeUndefined()

    // Default feePayer uses expiring nonces
    expect(requests[1]?.nonceKey).toBe(maxUint256)
    expect(requests[1]?.validBefore).toBeDefined()

    expect(requests[2]?.nonceKey).toBe(100n)
    expect(requests[2]?.validBefore).toBeUndefined()
  })

  test('behavior: default nonceKey when feePayer is not set', async () => {
    const request = await prepareTransactionRequest(client, {})
    expect(request?.nonceKey).toBe(undefined)
    expect(request?.validBefore).toBeUndefined()
  })

  test('behavior: does not set gas when gas is not prepared', async () => {
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: accounts.at(0)!,
    })
    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      feePayer: true,
      parameters: [],
    })

    expect(request.gas).toBeUndefined()
  })

  test('behavior: bumps prepared gas for sponsored access keys', async () => {
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: accounts.at(0)!,
    })
    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      feePayer: true,
      gas: 33_000n,
      parameters: [],
    })

    // 5,000 for the fee payer's signature and fee token, plus 10,000 for the access-key signature.
    expect(request.gas).toBe(48_000n)
  })

  test('behavior: bumps prepared gas for sponsored transactions', async () => {
    const request = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(generatePrivateKey()),
      feePayer: true,
      gas: 33_000n,
      parameters: [],
    })

    expect(request.gas).toBe(38_000n)
  })

  test('behavior: nonceKey expiring uses expiring nonces', async () => {
    const now = Math.floor(Date.now() / 1000)
    const request = await prepareTransactionRequest(client, {
      nonceKey: 'expiring',
    })
    expect(request?.nonceKey).toBe(maxUint256)
    expect(Number.isSafeInteger(request?.nonce)).toBe(true)
    expect(request?.validBefore).toBeGreaterThanOrEqual(now + 270)
    expect(request?.validBefore).toBeLessThanOrEqual(now + 271)
  })

  test('behavior: numeric expiring nonce sentinel gets a validity window', async () => {
    const now = Math.floor(Date.now() / 1000)
    const request = await prepareTransactionRequest(client, {
      nonceKey: maxUint256,
      parameters: [],
    })

    expect(request.nonceKey).toBe(maxUint256)
    expect(Number.isSafeInteger(request.nonce)).toBe(true)
    expect(request.validBefore).toBeGreaterThanOrEqual(now + 270)
    expect(request.validBefore).toBeLessThanOrEqual(now + 271)
  })

  test('behavior: explicit validity window is preserved', async () => {
    const customValidAfter = Math.floor(Date.now() / 1000) - 15
    const customValidBefore = Math.floor(Date.now() / 1000) + 15
    const request = await prepareTransactionRequest(client, {
      feePayer: true,
      validAfter: customValidAfter,
      validBefore: customValidBefore,
    })
    expect(request?.nonceKey).toBe(maxUint256)
    expect(request?.validAfter).toBe(customValidAfter)
    expect(request?.validBefore).toBe(customValidBefore)
  })

  test('behavior: expiring nonces do not consume a sequential nonce', async () => {
    const consume = vi.fn(async () => 7)
    const request = await prepareTransactionRequest(client, {
      feePayer: true,
      nonceManager: {
        consume,
        get: vi.fn(async () => 7),
        increment: vi.fn(),
        reset: vi.fn(),
      },
      parameters: ['nonce'],
    })

    expect(consume).not.toHaveBeenCalled()
    expect(request.nonceKey).toBe(maxUint256)
    expect(Number.isSafeInteger(request.nonce)).toBe(true)
  })

  test('behavior: protocol nonce key consumes a sequential nonce', async () => {
    const consume = vi.fn(async () => 7)
    const nonceManager = {
      consume,
      get: vi.fn(async () => 7),
      increment: vi.fn(),
      reset: vi.fn(),
    }

    const protocol = await prepareTransactionRequest(client, {
      nonceKey: 0n,
      nonceManager,
      parameters: ['nonce'],
    })
    expect(protocol.nonceKey).toBe(0n)
    expect(protocol.nonce).toBe(7)
    expect(consume).toHaveBeenCalledTimes(1)

    const parallel = await prepareTransactionRequest(client, {
      nonceKey: 42n,
      nonceManager,
      parameters: ['nonce'],
    })
    expect(parallel.nonceKey).toBe(42n)
    expect(parallel.nonce).toBe(0)
    expect(consume).toHaveBeenCalledTimes(1)
  })

  test('behavior: detects concurrent JSON-RPC address accounts', async () => {
    const address = accounts.at(0)!.address
    const requests = await Promise.all([
      prepareTransactionRequest(client, {
        account: address,
        parameters: [],
      }),
      prepareTransactionRequest(client, {
        account: address.toLowerCase() as typeof address,
        parameters: [],
      }),
    ])

    expect(requests[0].nonceKey).toBe(maxUint256)
    expect(requests[1].nonceKey).toBe(maxUint256)
  })

  test('behavior: detects concurrency before asynchronous account preparation', async () => {
    let reads = 0
    let releaseSecondRead: (() => void) | undefined
    const secondRead = new Promise<undefined>((resolve) => {
      releaseSecondRead = () => resolve(undefined)
    })
    const keyAuthorizationManager = KeyAuthorizationManager.from({
      store: {
        getItem() {
          reads++
          if (reads === 1) return undefined
          return secondRead
        },
        removeItem() {},
        setItem() {},
      },
    })
    const account = Account.fromP256(generatePrivateKey(), {
      access: accounts.at(0)!,
      keyAuthorizationManager,
    })

    const firstPromise = prepareTransactionRequest(client, {
      account,
      parameters: [],
    })
    const secondPromise = prepareTransactionRequest(client, {
      account,
      parameters: [],
    })
    const first = await firstPromise
    releaseSecondRead?.()
    const second = await secondPromise

    expect(first.nonceKey).toBe(maxUint256)
    expect(second.nonceKey).toBe(maxUint256)
  })

  test('behavior: staggered requests use sequential nonces', async () => {
    const entered_1 = withResolvers<void>()
    const entered_2 = withResolvers<void>()
    const release = withResolvers<void>()
    let getCount = 0
    const keyAuthorizationManager = KeyAuthorizationManager.from({
      store: {
        async getItem() {
          getCount++
          if (getCount === 1) entered_1.resolve()
          if (getCount === 2) entered_2.resolve()
          await release.promise
          return undefined
        },
        removeItem() {},
        setItem() {},
      },
    })
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: accounts.at(0)!,
      keyAuthorizationManager,
    })
    let nonce = 7
    const consume = vi.fn(async () => nonce++)
    const nonceManager = {
      consume,
      get: vi.fn(async () => nonce),
      increment: vi.fn(),
      reset: vi.fn(),
    }

    const request_1 = prepareTransactionRequest(client, {
      account: accessKey,
      nonceManager,
      parameters: ['nonce'],
    })
    await entered_1.promise
    const request_2 = prepareTransactionRequest(client, {
      account: accessKey,
      nonceManager,
      parameters: ['nonce'],
    })
    await entered_2.promise
    release.resolve()

    const requests = await Promise.all([request_1, request_2])
    expect(requests.map((request) => request.nonce)).toEqual([7, 8])
    expect(requests.map((request) => request.nonceKey)).toEqual([
      undefined,
      undefined,
    ])
    expect(consume).toHaveBeenCalledTimes(2)
  })

  test('behavior: sendTransaction with expiring nonces', async () => {
    const receipts = await Promise.all([
      sendTransactionSync(client, {
        to: '0x0000000000000000000000000000000000000000',
      }),
      sendTransactionSync(client, {
        to: '0x0000000000000000000000000000000000000001',
      }),
      sendTransactionSync(client, {
        to: '0x0000000000000000000000000000000000000002',
      }),
    ])
    // biome-ignore lint/suspicious/noTsIgnore: previous versions of TS (in CI) mark this as infinite instantiation
    // @ts-ignore
    const transactions = await Promise.all([
      getTransaction(client, {
        hash: receipts[0].transactionHash,
      }),
      getTransaction(client, {
        hash: receipts[1].transactionHash,
      }),
      getTransaction(client, {
        hash: receipts[2].transactionHash,
      }),
    ])
    // Concurrent transactions automatically use expiring nonces
    expect(transactions[0].nonceKey).toBe(maxUint256)
    expect(transactions[1].nonceKey).toBe(maxUint256)
    expect(transactions[2].nonceKey).toBe(maxUint256)
  })

  test('behavior: feeToken from chain config', async () => {
    const chainWithFeeToken = defineChain({
      ...tempoLocalnet,
      feeToken,
    })
    const clientWithFeeToken = getClient({
      account: accounts.at(0)!,
      chain: chainWithFeeToken,
    })
    const request = await prepareTransactionRequest(clientWithFeeToken, {})
    expect(request.feeToken).toBe(feeToken)
  })

  test('behavior: keyAuthorizationManager attaches pending key authorization', async () => {
    const rootAccount = accounts.at(0)!
    const keyAuthorizationManager = KeyAuthorizationManager.memory()
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: rootAccount,
      keyAuthorizationManager,
    })
    const expiry = Math.floor((Date.now() + 30_000) / 1000)
    const keyAuthorization = await accessKeyActions.signAuthorization(client, {
      account: rootAccount,
      accessKey,
      expiry,
    })

    await keyAuthorizationManager.set(
      {
        address: accessKey.address,
        accessKey: accessKey.accessKeyAddress,
        chainId: client.chain.id,
      },
      keyAuthorization,
    )

    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      parameters: ['chainId'],
    })

    expect(request.keyAuthorization).toEqual(keyAuthorization)
  })

  test('behavior: keyAuthorizationManager reads metadata without client account', async () => {
    const rootAccount = accounts.at(0)!
    const keyAuthorizationManager = KeyAuthorizationManager.memory()
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: rootAccount,
      keyAuthorizationManager,
    })
    const accessKeyClient = getClient({
      account: accessKey,
    })
    const expiry = Math.floor((Date.now() + 30_000) / 1000)
    const keyAuthorization = await accessKeyActions.signAuthorization(client, {
      account: rootAccount,
      accessKey,
      expiry,
    })

    await keyAuthorizationManager.set(
      {
        address: accessKey.address,
        accessKey: accessKey.accessKeyAddress,
        chainId: accessKeyClient.chain.id,
      },
      keyAuthorization,
    )

    const requestSpy = vi.spyOn(accessKeyClient, 'request')
    const request = await prepareTransactionRequest(accessKeyClient, {
      parameters: ['chainId'],
    })
    const requestCalls = requestSpy.mock.calls as [
      { method: string; params?: readonly unknown[] },
    ][]
    const metadataCall = requestCalls.find(([request]) => {
      if (request.method !== 'eth_call') return false
      const call = request.params?.[0] as { to?: string } | undefined
      return call?.to?.toLowerCase() === Addresses.accountKeychain.toLowerCase()
    })
    const call = metadataCall?.[0].params?.[0] as
      | { from?: string | undefined }
      | undefined

    expect(request.keyAuthorization).toEqual(keyAuthorization)
    expect(call?.from).toBeUndefined()
  })

  test('behavior: keyAuthorizationManager removes authorization for authorized key', async () => {
    const rootAccount = accounts.at(0)!
    const keyAuthorizationManager = KeyAuthorizationManager.memory()
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: rootAccount,
      keyAuthorizationManager,
    })
    const expiry = Math.floor((Date.now() + 30_000) / 1000)
    const key = {
      address: accessKey.address,
      accessKey: accessKey.accessKeyAddress,
      chainId: client.chain.id,
    }
    const keyAuthorization = await accessKeyActions.signAuthorization(client, {
      account: rootAccount,
      accessKey,
      expiry,
    })

    await accessKeyActions.authorizeSync(client, { accessKey, expiry })
    await keyAuthorizationManager.set(key, keyAuthorization)

    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      parameters: ['chainId'],
    })

    expect(request.keyAuthorization).toBeUndefined()
    expect(await keyAuthorizationManager.get(key)).toBeUndefined()
  })

  test('behavior: keyAuthorizationManager sends a fresh authorization without reading the key', async () => {
    const rootAccount = accounts.at(0)!
    const privateKey = generatePrivateKey()
    const expiry = Math.floor((Date.now() + 30_000) / 1000)
    const keyAuthorization = await accessKeyActions.signAuthorization(client, {
      account: rootAccount,
      accessKey: Account.fromP256(privateKey, { access: rootAccount }),
      expiry,
    })
    const accessKey = Account.fromP256(privateKey, {
      access: rootAccount,
      keyAuthorization,
    })
    const methods: string[] = []
    const accessKeyClient = getClient({
      account: accessKey,
      transport: http(rpcUrl, {
        onFetchRequest(_request, init) {
          methods.push(JSON.parse(init.body as string).method)
        },
      }),
    })
    const to = '0x0000000000000000000000000000000000000000'

    await sendTransactionSync(accessKeyClient, { to })
    const first = methods.splice(0)
    await sendTransactionSync(accessKeyClient, { to })
    const second = methods.splice(0)
    await sendTransactionSync(accessKeyClient, { to })
    const third = methods.splice(0)

    expect({ first, second, third }).toMatchInlineSnapshot(`
      {
        "first": [
          "eth_fillTransaction",
          "eth_sendRawTransactionSync",
        ],
        "second": [
          "eth_fillTransaction",
          "eth_fillTransaction",
          "eth_sendRawTransactionSync",
        ],
        "third": [
          "eth_fillTransaction",
          "eth_sendRawTransactionSync",
        ],
      }
    `)
    expect(
      await accessKey.keyAuthorizationManager?.get({
        address: accessKey.address,
        accessKey: accessKey.accessKeyAddress,
        chainId: client.chain.id,
      }),
    ).toBeUndefined()
  })

  test('behavior: keyAuthorizationManager reads the key when the fill does not run', async () => {
    const rootAccount = accounts.at(0)!
    const keyAuthorizationManager = KeyAuthorizationManager.memory()
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: rootAccount,
      keyAuthorizationManager,
    })
    const expiry = Math.floor((Date.now() + 30_000) / 1000)
    const key = {
      address: accessKey.address,
      accessKey: accessKey.accessKeyAddress,
      chainId: client.chain.id,
    }
    const keyAuthorization = await accessKeyActions.signAuthorization(client, {
      account: rootAccount,
      accessKey,
      expiry,
    })
    await accessKeyActions.authorizeSync(client, { accessKey, expiry })
    await keyAuthorizationManager.set(key, keyAuthorization)
    const methods: string[] = []
    const accessKeyClient = getClient({
      account: accessKey,
      transport: http(rpcUrl, {
        onFetchRequest(_request, init) {
          methods.push(JSON.parse(init.body as string).method)
        },
      }),
    })
    supportsFillTransaction.set(accessKeyClient.uid, false)

    const request = await prepareTransactionRequest(accessKeyClient, {
      to: '0x0000000000000000000000000000000000000000',
    })

    expect(request.keyAuthorization).toBeUndefined()
    expect(await keyAuthorizationManager.get(key)).toBeUndefined()
    expect(methods).toMatchInlineSnapshot(`
      [
        "eth_call",
        "eth_getTransactionCount",
        "eth_getBlockByNumber",
        "eth_maxPriorityFeePerGas",
        "eth_estimateGas",
      ]
    `)
  })
})

const expiringNonceTransaction = {
  accessList: [],
  aaAuthorizationList: [],
  blockHash:
    '0x2a1be7bdf66a1d611af5af52d961261bd8f2f49fd6131ec00d702b585dca6f45',
  blockNumber: '0x2c052d2',
  blockTimestamp: '0x6ae0cad2',
  calls: [
    {
      data: null,
      input:
        '0xa9059cbb0000000000000000000000004c2c0f0bb2631b02ac9299c59690914ee7a200b8000000000000000000000000000000000000000000000000000000000052b3e0',
      to: '0x20c0000000000000000000006a37da5c996874be',
      value: '0x0',
    },
  ],
  chainId: '0x1079',
  feePayerSignature: {
    r: '0x7c4ef2a5e8e020d72493c05b7973ebcef0d67229042de01a0a07d64933f8880f',
    s: '0x2298cf0122f6e8e6cd9d6bec68a06e75176f0e8231b81ad35430065b49323bc9',
    v: '0x0',
    yParity: '0x0',
  },
  feeToken: '0x20c0000000000000000000000000000000000000',
  from: '0xec069186420e91902de5343393503d635ea90382',
  gas: '0x916d2',
  gasPrice: '0x23c34600',
  hash: '0x3ca9e5ecdbaba0f924a21c5f232410a002173abb1d23f44661fe0bed1ad56239',
  keyAuthorization: null,
  maxFeePerGas: '0x47868c00',
  maxPriorityFeePerGas: '0x0',
  nonce: '0xe723b82c0de6fb54',
  nonceKey:
    '0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
  signature: {
    r: '0x20b5df0d1c766184d8d3867f4322fc6980bd6c8cf3cd41ceb4620fafb7e9f7fd',
    s: '0x567734f30f9b8e9cbf71eb2be871a3a5eecf773da2feb74eda0fe82d52d83813',
    type: 'secp256k1',
    v: '0x0',
    yParity: '0x0',
  },
  transactionIndex: '0x0',
  type: '0x76',
  validAfter: null,
  validBefore: '0x6ae0cb0d',
} as const

describe('formatters', () => {
  test('transaction formatter (getTransaction)', async () => {
    const receipt = await sendTransactionSync(client, {
      to: '0x0000000000000000000000000000000000000000',
      feeToken,
    })
    const transaction = await getTransaction(client, {
      hash: receipt.transactionHash,
    })
    expect(transaction.hash).toBe(receipt.transactionHash)
    expect(transaction.blockTimestamp).toBeTypeOf('bigint')
    expect(transaction.type).toBe('tempo')
    expect(transaction.calls).toBeDefined()
    expect(transaction.signature).toBeDefined()
    expect(transaction.feeToken).toBe(feeToken)
  })

  test('behavior: transaction formatter accepts expiring nonces above 2^53', () => {
    const transaction = chainConfig.formatters.transaction.format(
      expiringNonceTransaction as never,
    )

    expect(transaction.type).toBe('tempo')
    expect(transaction.nonce).toBe(0xe723b82c0de6fb54n)
    expect(transaction.nonceKey).toBe(
      0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffn,
    )
    expect(transaction.gasPrice).toBe(0x23c34600n)
    expect('aaAuthorizationList' in transaction).toBe(false)
  })

  test('behavior: serializes formatted expiring nonces exactly', async () => {
    const transaction = chainConfig.formatters.transaction.format(
      expiringNonceTransaction as never,
    )

    const serialized = await Transaction.serialize(transaction as never)

    expect(keccak256(serialized)).toBe(expiringNonceTransaction.hash)
  })

  test('behavior: block formatter formats Tempo transactions', () => {
    const block = chainConfig.formatters.block.format({
      number: '0x2c052d2',
      transactions: [expiringNonceTransaction],
    } as never)

    const [transaction] =
      block.transactions as readonly Transaction.Transaction[]
    expect(block.number).toBe(0x2c052d2n)
    expect(transaction?.type).toBe('tempo')
    expect(transaction?.nonce).toBe(0xe723b82c0de6fb54n)
    expect(transaction && 'aaAuthorizationList' in transaction).toBe(false)
  })

  test('transactionReceipt formatter (getTransactionReceipt)', async () => {
    const feePayerClient = getClient({
      account: accounts.at(1)!,
    })
    const receipt = await sendTransactionSync(feePayerClient, {
      to: '0x0000000000000000000000000000000000000000',
      feePayer: accounts.at(0)!,
    })
    const fullReceipt = await getTransactionReceipt(client, {
      hash: receipt.transactionHash,
    })
    expect(fullReceipt.transactionHash).toBe(receipt.transactionHash)
    expect(fullReceipt.feePayer?.toLowerCase()).toBe(
      accounts.at(0)!.address.toLowerCase(),
    )
  })
})

describe('serializers', () => {
  test('transaction serializer (signTransaction)', async () => {
    const request = await prepareTransactionRequest(client, {
      feeToken,
      to: '0x0000000000000000000000000000000000000000',
    })
    const serialized = await signTransaction(client, request as never)
    expect(serialized).toBeDefined()
    expect(typeof serialized).toBe('string')
    expect(serialized.startsWith('0x76')).toBe(true)
  })
})

describe('verifyHash', () => {
  test('p256: valid signature', async () => {
    const privateKey = P256.randomPrivateKey()
    const account = Account.fromP256(privateKey)

    const hash = hashMessage('hello world')
    const signature = await account.sign({ hash })

    expect(
      await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      }),
    ).toBe(true)
  })

  test('p256: invalid signature returns false', async () => {
    const privateKey = P256.randomPrivateKey()
    const account = Account.fromP256(privateKey)

    const hash = hashMessage('hello world')
    const wrongHash = hashMessage('wrong message')
    const signature = await account.sign({ hash })

    expect(
      await verifyHash(client, {
        address: account.address,
        hash: wrongHash,
        signature,
      }),
    ).toBe(false)
  })

  test('webCrypto: valid signature', async () => {
    const keyPair = await WebCryptoP256.createKeyPair()
    const account = Account.fromWebCryptoP256(keyPair)

    const hash = hashMessage('hello world')
    const signature = await account.sign({ hash })

    expect(
      await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      }),
    ).toBe(true)
  })

  test('webCrypto: invalid signature returns false', async () => {
    const keyPair = await WebCryptoP256.createKeyPair()
    const account = Account.fromWebCryptoP256(keyPair)

    const hash = hashMessage('hello world')
    const wrongHash = hashMessage('wrong message')
    const signature = await account.sign({ hash })

    expect(
      await verifyHash(client, {
        address: account.address,
        hash: wrongHash,
        signature,
      }),
    ).toBe(false)
  })

  test('headlessWebAuthn: valid signature', async () => {
    const privateKey = P256.randomPrivateKey()
    const account = Account.fromHeadlessWebAuthn(privateKey, {
      rpId: 'example.com',
      origin: 'https://example.com',
    })

    const hash = hashMessage('hello world')
    const signature = await account.sign({ hash })

    expect(
      await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      }),
    ).toBe(true)
  })

  test('headlessWebAuthn: invalid signature returns false', async () => {
    const privateKey = P256.randomPrivateKey()
    const account = Account.fromHeadlessWebAuthn(privateKey, {
      rpId: 'example.com',
      origin: 'https://example.com',
    })

    const hash = hashMessage('hello world')
    const wrongHash = hashMessage('wrong message')
    const signature = await account.sign({ hash })

    expect(
      await verifyHash(client, {
        address: account.address,
        hash: wrongHash,
        signature,
      }),
    ).toBe(false)
  })

  test('p256: wrong address returns false', async () => {
    const privateKey = P256.randomPrivateKey()
    const account = Account.fromP256(privateKey)

    // Create a different account to use as the wrong address
    const wrongAccount = Account.fromP256(P256.randomPrivateKey())

    const hash = hashMessage('hello world')
    const signature = await account.sign({ hash })

    // Try to verify the signature with the wrong address - should fail
    expect(
      await verifyHash(client, {
        address: wrongAccount.address,
        hash,
        signature,
      }),
    ).toBe(false)
  })

  test('webCrypto: wrong address returns false', async () => {
    const keyPair = await WebCryptoP256.createKeyPair()
    const account = Account.fromWebCryptoP256(keyPair)

    // Create a different account to use as the wrong address
    const wrongKeyPair = await WebCryptoP256.createKeyPair()
    const wrongAccount = Account.fromWebCryptoP256(wrongKeyPair)

    const hash = hashMessage('hello world')
    const signature = await account.sign({ hash })

    // Try to verify the signature with the wrong address - should fail
    expect(
      await verifyHash(client, {
        address: wrongAccount.address,
        hash,
        signature,
      }),
    ).toBe(false)
  })

  test('headlessWebAuthn: wrong address returns false', async () => {
    const privateKey = P256.randomPrivateKey()
    const account = Account.fromHeadlessWebAuthn(privateKey, {
      rpId: 'example.com',
      origin: 'https://example.com',
    })

    // Create a different account to use as the wrong address
    const wrongAccount = Account.fromHeadlessWebAuthn(P256.randomPrivateKey(), {
      rpId: 'example.com',
      origin: 'https://example.com',
    })

    const hash = hashMessage('hello world')
    const signature = await account.sign({ hash })

    // Try to verify the signature with the wrong address - should fail
    expect(
      await verifyHash(client, {
        address: wrongAccount.address,
        hash,
        signature,
      }),
    ).toBe(false)
  })

  test('accessKey: valid signature', async () => {
    const rootAccount = accounts.at(0)!
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: rootAccount,
    })

    await accessKeyActions.authorizeSync(client, {
      accessKey,
      expiry: Math.floor((Date.now() + 30_000) / 1000),
    })

    const hash = hashMessage('hello world')
    const signature = await accessKey.sign({ hash })

    expect(
      await verifyHash(client, {
        address: accessKey.address,
        hash,
        signature,
        mode: 'allowAccessKey',
      }),
    ).toBe(true)
  })

  test('accessKey: secp256k1 valid signature', async () => {
    const rootAccount = accounts.at(0)!
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: rootAccount,
    })

    await accessKeyActions.authorizeSync(client, {
      accessKey,
      expiry: Math.floor((Date.now() + 30_000) / 1000),
    })

    const hash = hashMessage('hello world')
    const signature = await accessKey.sign({ hash })

    expect(
      await verifyHash(client, {
        address: accessKey.address,
        hash,
        signature,
        mode: 'allowAccessKey',
      }),
    ).toBe(true)
  })

  test('accessKey: invalid signature returns false', async () => {
    const rootAccount = accounts.at(0)!
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: rootAccount,
    })

    await accessKeyActions.authorizeSync(client, {
      accessKey,
      expiry: Math.floor((Date.now() + 30_000) / 1000),
    })

    const hash = hashMessage('hello world')
    const wrongHash = hashMessage('wrong message')
    const signature = await accessKey.sign({ hash })

    expect(
      await verifyHash(client, {
        address: accessKey.address,
        hash: wrongHash,
        signature,
        mode: 'allowAccessKey',
      }),
    ).toBe(false)
  })

  test('accessKey: revoked key returns false', async () => {
    const rootAccount = accounts.at(0)!
    const accessKey = Account.fromP256(generatePrivateKey(), {
      access: rootAccount,
    })

    await accessKeyActions.authorizeSync(client, {
      accessKey,
      expiry: Math.floor((Date.now() + 30_000) / 1000),
    })

    const hash = hashMessage('hello world')
    const signature = await accessKey.sign({ hash })

    // Revoke the key
    await accessKeyActions.revokeSync(client, { accessKey })

    expect(
      await verifyHash(client, {
        address: accessKey.address,
        hash,
        signature,
        mode: 'allowAccessKey',
      }),
    ).toBe(false)
  })

  test('secp256k1: valid signature', async () => {
    const account = Account.fromSecp256k1(generatePrivateKey())
    const { address } = account

    const hash = hashMessage('hello world')
    const signature = await account.sign({ hash })

    expect({
      auto: await verifyHash(client, { address, hash, signature }),
      eoa: await verifyHash(client, { address, hash, mode: 'eoa', signature }),
    }).toMatchInlineSnapshot(`
      {
        "auto": true,
        "eoa": true,
      }
    `)
  })

  test('secp256k1: invalid signature returns false', async () => {
    const account = Account.fromSecp256k1(generatePrivateKey())
    const { address } = account

    const hash = hashMessage('wrong message')
    const signature = await account.sign({ hash: hashMessage('hello world') })

    expect({
      auto: await verifyHash(client, { address, hash, signature }),
      eoa: await verifyHash(client, { address, hash, mode: 'eoa', signature }),
    }).toMatchInlineSnapshot(`
      {
        "auto": false,
        "eoa": false,
      }
    `)
  })

  test('secp256k1: failed commitment read rejects', async () => {
    const account = Account.fromSecp256k1(generatePrivateKey())

    const hash = hashMessage('hello world')
    const signature = await account.sign({ hash })

    await expect(
      verifyHash(client, {
        address: account.address,
        blockNumber: 2n ** 62n,
        hash,
        mode: 'eoa',
        signature,
      }),
    ).rejects.toThrow(ContractFunctionExecutionError)
  })

  test('behavior: non-tempo chain', async () => {
    const privateKey = P256.randomPrivateKey()
    const account = Account.fromP256(privateKey)

    const hash = hashMessage('hello world')
    const signature = await account.sign({ hash })

    expect(
      await verifyHash(client, {
        address: account.address,
        chain: mainnet,
        hash,
        signature,
      }),
    ).toBe(false)
  })

  test('behavior: non-tempo chain (client)', async () => {
    const client = createClient({
      chain: mainnet,
      transport: http('https://eth.drpc.org'),
    })

    const privateKey = P256.randomPrivateKey()
    const account = Account.fromP256(privateKey)

    const hash = hashMessage('hello world')
    const signature = await account.sign({ hash })

    expect(
      await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      }),
    ).toBe(false)
  })
})

describe('verifyHash: pre-authorized signature', () => {
  const root = accounts.at(0)!
  const hash = hashMessage('hello world')
  const now = () => Math.floor(Date.now() / 1000)

  /** Signs a key authorization for an access key with the root key, and returns the access key account. */
  async function setup(
    parameters: Partial<KeyAuthorization.KeyAuthorization> & {
      signer?: Account.RootAccount | undefined
    } = {},
  ) {
    const { signer = root, ...rest } = parameters
    const privateKey = generatePrivateKey()
    const key = Account.fromSecp256k1(privateKey, { access: root })
    const authorization = KeyAuthorization.from({
      address: key.accessKeyAddress,
      chainId: BigInt(client.chain.id),
      expiry: now() + 3_600,
      type: 'secp256k1',
      ...rest,
    } as KeyAuthorization.KeyAuthorization)
    const keyAuthorization = KeyAuthorization.from(authorization, {
      signature: SignatureEnvelope.from(
        await signer.sign({
          hash: KeyAuthorization.getSignPayload(authorization),
        }),
      ) as KeyAuthorization.Signature,
    }) as KeyAuthorization.Signed
    const account = Account.fromSecp256k1(privateKey, {
      access: root,
      keyAuthorization,
    })
    return { account, keyAuthorization }
  }

  // The node's clock can differ from the local clock, so expiries follow the chain.
  async function blockTimestamp() {
    return Number((await getBlock(client)).timestamp)
  }

  async function waitForTimestamp(timestamp: number) {
    while ((await blockTimestamp()) <= timestamp)
      await new Promise((resolve) => setTimeout(resolve, 100))
  }

  async function verify(signature: Hex.Hex, address = root.address) {
    return await verifyHash(client, {
      address,
      hash,
      signature,
      mode: 'allowAccessKey',
    })
  }

  test('behavior: unregistered access key', async () => {
    const { account } = await setup({
      limits: [{ limit: 1_000_000n, token: feeToken }],
      witness: keccak256('0x01'),
    })

    const signature = await account.sign({ hash })

    expect(SignaturePreAuthorized.validate(signature)).toBe(true)
    expect(await verify(signature)).toBe(true)
    expect(
      await verifyHash(client, { address: root.address, hash, signature }),
    ).toBe(false)
  })

  test('behavior: verifyMessage', async () => {
    const { account } = await setup()

    const signature = await account.signMessage({ message: 'hello world' })

    expect(await verify(signature)).toBe(true)
  })

  test('behavior: registered access key', async () => {
    const { account } = await setup()
    const signature = await account.sign({ hash })

    await sendTransactionSync(client, {
      account,
      to: '0x0000000000000000000000000000000000000000',
    })

    expect(await verify(signature)).toBe(true)
  })

  test('behavior: registered access key with an unrelated authorization', async () => {
    const key = Account.fromSecp256k1(generatePrivateKey(), { access: root })
    await accessKeyActions.authorizeSync(client, {
      accessKey: key,
      expiry: now() + 3_600,
    })
    // The chain would refuse this authorization: it is for another chain.
    const keyAuthorization = await root.signKeyAuthorization(key, {
      chainId: 1n,
    })

    const signature = SignaturePreAuthorized.wrap({
      keyAuthorization,
      signature: SignatureEnvelope.from(
        await key.sign({ hash }),
      ) as SignatureEnvelope.Keychain,
    })

    expect(await verify(signature)).toBe(true)
  })

  test('behavior: plain keychain signature is unchanged', async () => {
    const key = Account.fromSecp256k1(generatePrivateKey(), { access: root })
    const signature = await key.sign({ hash })

    expect(SignaturePreAuthorized.validate(signature)).toBe(false)
    expect(await verify(signature)).toBe(false)

    await accessKeyActions.authorizeSync(client, {
      accessKey: key,
      expiry: now() + 3_600,
    })

    expect(await verify(signature)).toBe(true)
  })

  test('behavior: revoked access key', async () => {
    const { account } = await setup()
    const signature = await account.sign({ hash })
    await sendTransactionSync(client, {
      account,
      to: '0x0000000000000000000000000000000000000000',
    })

    await accessKeyActions.revokeSync(client, { accessKey: account })

    expect(await verify(signature)).toBe(false)
  })

  test('behavior: registered access key that expired', async () => {
    const expiry = (await blockTimestamp()) + 5
    const { account } = await setup({ expiry })
    const signature = await account.sign({ hash })
    await sendTransactionSync(client, {
      account,
      to: '0x0000000000000000000000000000000000000000',
    })

    await waitForTimestamp(expiry)

    expect(await verify(signature)).toBe(false)
  }, 20_000)

  test('behavior: burned witness', async () => {
    const witness = keccak256(generatePrivateKey())
    const { account } = await setup({ witness })
    const signature = await account.sign({ hash })

    expect(await verify(signature)).toBe(true)

    await accessKeyActions.burnWitnessSync(client, { witness })

    expect(await verify(signature)).toBe(false)
  })

  test('behavior: expired authorization', async () => {
    const { account } = await setup({ expiry: now() - 60 })

    expect(await verify(await account.sign({ hash }))).toBe(false)
  })

  test('behavior: reference block before the authorization expires', async () => {
    const expiry = (await blockTimestamp()) + 5
    const { account } = await setup({ expiry })
    const signature = await account.sign({ hash })
    const blockNumber = await getBlockNumber(client)

    await waitForTimestamp(expiry)

    expect(await verify(signature)).toBe(false)
    expect(
      await verifyHash(client, {
        address: root.address,
        blockNumber,
        hash,
        signature,
        mode: 'allowAccessKey',
      }),
    ).toBe(true)
  }, 20_000)

  test('behavior: wrong chain', async () => {
    const { account } = await setup({ chainId: 1n })

    expect(await verify(await account.sign({ hash }))).toBe(false)
  })

  test('behavior: account mismatch', async () => {
    const { account } = await setup()
    const signature = await account.sign({ hash })

    expect(await verify(signature, accounts.at(1)!.address)).toBe(false)
  })

  test('behavior: bound to another account', async () => {
    const bound = await setup({ account: root.address })
    const other = await setup({ account: accounts.at(1)!.address })

    expect(await verify(await bound.account.sign({ hash }))).toBe(true)
    expect(await verify(await other.account.sign({ hash }))).toBe(false)
  })

  test('behavior: signed by a key other than the root', async () => {
    const { account } = await setup({ signer: accounts.at(1)! })

    expect(await verify(await account.sign({ hash }))).toBe(false)
  })

  test('behavior: admin authorization', async () => {
    const { account } = await setup({ isAdmin: true })

    expect(await verify(await account.sign({ hash }))).toBe(false)
  })

  test('behavior: key type mismatch', async () => {
    const { account } = await setup({ type: 'p256' })

    expect(await verify(await account.sign({ hash }))).toBe(false)
  })

  test('behavior: wrong hash', async () => {
    const { account } = await setup()
    const signature = await account.sign({ hash: hashMessage('other') })

    expect(await verify(signature)).toBe(false)
  })

  test('behavior: invalid call scope', async () => {
    const { account } = await setup({
      scopes: [
        {
          address: '0x0000000000000000000000000000000000000001',
          recipients: [accounts.at(1)!.address],
          selector: '0xa9059cbb',
        },
      ],
    })

    expect(await verify(await account.sign({ hash }))).toBe(false)
  })

  test('behavior: malformed signature', async () => {
    const { account } = await setup()
    const signature = await account.sign({ hash })

    expect(
      await verify(
        Hex.concat('0xc0', SignaturePreAuthorized.magicBytes) as Hex.Hex,
      ),
    ).toBe(false)
    expect(
      await verify(
        Hex.concat(
          Hex.slice(signature, 0, -32),
          '0x00',
          SignaturePreAuthorized.magicBytes,
        ) as Hex.Hex,
      ),
    ).toBe(false)
  })
})

describe('prepareTransactionRequest', () => {
  test('behavior: derives a account simulation', async () => {
    const config = AccountConfig.from({
      owners: [
        { owner: accounts[1].address, weight: 1 },
        { owner: accounts[2].address, weight: 1 },
        { owner: accounts[3].address, weight: 1 },
      ],
      threshold: 2,
    })

    const request = await prepareTransactionRequest(client, {
      account: Account.fromConfig({ address: 'infer', ...config }),
      parameters: ['chainId'],
    })

    expect(request.accountSimulation).toMatchInlineSnapshot(`
      {
        "approvals": [
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": "0x8C8d35429F74ec245F8Ef2f4Fd1e551cFF97d650",
          },
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": "0x98e503f35D0a019cB0a251aD243a4cCFCF371F46",
          },
        ],
        "config": {
          "owners": [
            {
              "owner": "0x8C8d35429F74ec245F8Ef2f4Fd1e551cFF97d650",
              "weight": 1,
            },
            {
              "owner": "0x98e503f35D0a019cB0a251aD243a4cCFCF371F46",
              "weight": 1,
            },
            {
              "owner": "0xCB9fA1eA9b8A3bf422a8639f23Df77ea66020eC2",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 2,
          "version": 0n,
        },
      }
    `)
  })

  test('behavior: bounds a sponsored configurable account transaction', async () => {
    const account = Account.fromConfig({
      address: 'infer',
      owners: [accounts[1].address, accounts[2].address],
      threshold: 2,
    })
    const now = Math.floor(Date.now() / 1000)

    const sponsored = await prepareTransactionRequest(client, {
      account,
      feePayer: true,
      parameters: ['chainId'],
    })
    const unsponsored = await prepareTransactionRequest(client, {
      account,
      parameters: ['chainId'],
    })
    const explicit = await prepareTransactionRequest(client, {
      account,
      feePayer: true,
      parameters: ['chainId'],
      validBefore: now + 600,
    })

    expect(sponsored.validBefore).toBeGreaterThan(now + 3_000)
    expect(sponsored.validBefore).toBeLessThanOrEqual(now + 3_600)
    expect(unsponsored.validBefore).toBeUndefined()
    expect(explicit.validBefore).toBe(now + 600)
  })

  test('behavior: selects a deterministic weighted quorum', async () => {
    const config = AccountConfig.from({
      owners: [
        { owner: accounts[1].address, weight: 1 },
        { owner: accounts[2].address, weight: 2 },
        { owner: accounts[3].address, weight: 1 },
      ],
      threshold: 2,
    })

    const request = await prepareTransactionRequest(client, {
      account: Account.fromConfig({ address: 'infer', ...config }),
      parameters: ['chainId'],
    })

    expect(request.accountSimulation?.approvals).toMatchInlineSnapshot(`
      [
        {
          "keyData": "0x0578",
          "keyType": "webAuthn",
          "owner": "0x98e503f35D0a019cB0a251aD243a4cCFCF371F46",
        },
      ]
    `)
  })

  test('behavior: models the owners the account signs with', async () => {
    const request = await prepareTransactionRequest(client, {
      account: Account.fromConfig({
        address: 'infer',
        owners: [accounts[1].address, accounts[3]],
        threshold: 1,
      }),
      parameters: ['chainId'],
    })

    expect(request.accountSimulation?.approvals).toMatchInlineSnapshot(`
      [
        {
          "keyType": "secp256k1",
          "owner": "0xCB9fA1eA9b8A3bf422a8639f23Df77ea66020eC2",
        },
      ]
    `)
  })

  test('behavior: models the explicit owner before other local owners', async () => {
    const request = await prepareTransactionRequest(client, {
      account: Account.fromConfig({
        address: 'infer',
        owners: [
          { owner: accounts[2], weight: 2 },
          { owner: accounts[3], weight: 1 },
        ],
        threshold: 1,
      }),
      owner: accounts[3],
      parameters: ['chainId'],
    })

    expect(request.accountSimulation?.approvals).toMatchInlineSnapshot(`
      [
        {
          "keyType": "secp256k1",
          "owner": "0xCB9fA1eA9b8A3bf422a8639f23Df77ea66020eC2",
        },
      ]
    `)
  })

  test('behavior: preserves a current config', async () => {
    const initial = AccountConfig.from({
      owners: [{ owner: accounts[1].address, weight: 1 }],
      threshold: 1,
    })
    const account = Account.fromConfig({
      address: AccountConfig.getAddress(initial),
      ...initial,
      version: 2n,
    })

    const request = await prepareTransactionRequest(client, {
      account,
      parameters: ['chainId'],
    })

    expect(request.accountSimulation).toMatchInlineSnapshot(`
      {
        "approvals": [
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": "0x8C8d35429F74ec245F8Ef2f4Fd1e551cFF97d650",
          },
        ],
        "config": {
          "owners": [
            {
              "owner": "0x8C8d35429F74ec245F8Ef2f4Fd1e551cFF97d650",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 1,
          "version": 2n,
        },
      }
    `)
  })

  test('behavior: simulates a configurable access key', async () => {
    const accessKey = Account.fromConfig(
      {
        owners: [accounts[1], accounts[2].address],
        threshold: 2,
      },
      { access: accounts[0] },
    )

    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      parameters: ['chainId'],
    })

    expect(request.accountSimulation).toMatchInlineSnapshot(`
      {
        "approvals": [
          {
            "keyType": "secp256k1",
            "owner": "0x8C8d35429F74ec245F8Ef2f4Fd1e551cFF97d650",
          },
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": "0x98e503f35D0a019cB0a251aD243a4cCFCF371F46",
          },
        ],
        "config": {
          "owners": [
            {
              "owner": "0x8C8d35429F74ec245F8Ef2f4Fd1e551cFF97d650",
              "weight": 1,
            },
            {
              "owner": "0x98e503f35D0a019cB0a251aD243a4cCFCF371F46",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 2,
          "version": 0n,
        },
        "signer": "0x6A5177760374661B6fb3Dd8445715b2ff417bc8d",
      }
    `)
  })

  test('behavior: simulates a key authorization below its quorum', async () => {
    const owner_1 = accounts[1]
    const owner_2 = accounts[2]
    const parent = Account.fromConfig({
      owners: [owner_1.address, owner_2.address],
      salt: toHex(0x111201, { size: 32 }),
      threshold: 2,
    })
    const accessKey = Account.fromSecp256k1(generatePrivateKey(), {
      access: parent,
    })
    await Actions.token.transferSync(client, {
      amount: { formatted: '100' },
      to: parent.address,
      token: feeToken,
    })

    const authorization = await Actions.accessKey.prepareAuthorization(client, {
      account: parent,
      accessKey,
    })
    const keyAuthorization = (approvals: readonly RootAccount[]) =>
      Promise.all(
        approvals.map((owner) =>
          owner.sign({ hash: authorization.signPayload }),
        ),
      ).then((signatures) =>
        KeyAuthorization.from({
          account: parent.address,
          address: accessKey.accessKeyAddress,
          chainId: BigInt(client.chain.id),
          signature: SignatureEnvelope.from({
            account: parent.address,
            config: parent.config,
            signatures: signatures.map((signature) => ({
              signature: Signature.from(signature),
              type: 'secp256k1' as const,
            })),
          }),
          type: 'secp256k1',
        } as never),
      )

    const pending = await prepareTransactionRequest(client, {
      account: accessKey,
      calls: [{ to: accounts[3].address }],
      feeToken,
      keyAuthorization: await keyAuthorization([owner_1]),
    })
    expect(pending.gas).toBeGreaterThan(0n)
    expect(pending.keyAuthorizationSimulation).toMatchInlineSnapshot(`
      {
        "approvals": [
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": "0x8C8d35429F74ec245F8Ef2f4Fd1e551cFF97d650",
          },
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": "0x98e503f35D0a019cB0a251aD243a4cCFCF371F46",
          },
        ],
        "config": {
          "owners": [
            {
              "owner": "0x8C8d35429F74ec245F8Ef2f4Fd1e551cFF97d650",
              "weight": 1,
            },
            {
              "owner": "0x98e503f35D0a019cB0a251aD243a4cCFCF371F46",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000111201",
          "threshold": 2,
          "version": 0n,
        },
        "signer": "0x099645877A63e30615684e184ba55a2AF86D890c",
      }
    `)

    const approved = await prepareTransactionRequest(client, {
      account: accessKey,
      calls: [{ to: accounts[3].address }],
      feeToken,
      keyAuthorization: await keyAuthorization([owner_1, owner_2]),
    })
    expect(approved.keyAuthorizationSimulation).toBeUndefined()
  })

  test('behavior: rejects nested account simulation', () => {
    const child = Account.fromConfig({ owners: [accounts[1]] })
    // @ts-expect-error Verify runtime rejection for untyped callers.
    expect(() => Account.fromConfig({ owners: [child] })).toThrow(
      'Configurable account owners must use primitive signatures.',
    )
  })

  test('error: rejects a generic local owner account', async () => {
    const owner = privateKeyToAccount(generatePrivateKey())
    const config = AccountConfig.from({
      owners: [{ owner: owner.address, weight: 1 }],
      threshold: 1,
    })

    await expect(
      prepareTransactionRequest(client, {
        account: Account.fromConfig({ address: 'infer', ...config }),
        owner,
        parameters: ['chainId'],
      } as never),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: A Tempo owner account is required to approve a configurable account transaction.]`,
    )
  })
})

describe('verifyHash', () => {
  const hash = hashMessage('hello world')

  /** Commits a config for the account, which retires its root key (TIP-1113). */
  async function retire(root: RootAccount) {
    await Actions.token.transferSync(client, {
      account: accounts[0],
      amount: { formatted: '100' },
      to: root.address,
      token: feeToken,
    })
    await Actions.accounts.upgradeSync(client, {
      account: root,
      feeToken,
      owners: [{ owner: accounts[1].address, weight: 1 }],
      threshold: 1,
    })
  }

  test('behavior: rejects a retired secp256k1 root key', async () => {
    const root = Account.fromSecp256k1(generatePrivateKey())
    const { address } = root
    const signature = await root.sign({ hash })
    const message = createSiweMessage({
      address,
      chainId: client.chain.id,
      domain: 'example.com',
      nonce: 'foobarbaz',
      uri: 'https://example.com/path',
      version: '1',
    })
    const siweSignature = await root.signMessage({ message })
    const verify = async () => ({
      allowAccessKey: await verifyHash(client, {
        address,
        hash,
        mode: 'allowAccessKey',
        signature,
      }),
      auto: await verifyHash(client, { address, hash, signature }),
      bytes: await verifyHash(client, {
        address,
        hash,
        mode: 'eoa',
        signature: hexToBytes(signature),
      }),
      eoa: await verifyHash(client, { address, hash, mode: 'eoa', signature }),
      object: await verifyHash(client, {
        address,
        hash,
        signature: parseSignature(signature),
      }),
      verifyMessage: await verifyMessage(client, {
        address,
        message: 'hello world',
        signature,
      }),
      verifySiweMessage: await verifySiweMessage(client, {
        message,
        signature: siweSignature,
      }),
    })

    const active = await verify()
    await retire(root)
    const retired = await verify()

    expect({ active, retired }).toMatchInlineSnapshot(`
      {
        "active": {
          "allowAccessKey": true,
          "auto": true,
          "bytes": true,
          "eoa": true,
          "object": true,
          "verifyMessage": true,
          "verifySiweMessage": true,
        },
        "retired": {
          "allowAccessKey": false,
          "auto": false,
          "bytes": false,
          "eoa": false,
          "object": false,
          "verifyMessage": false,
          "verifySiweMessage": false,
        },
      }
    `)
  })

  test.each([
    { name: 'p256', root: Account.fromP256(P256.randomPrivateKey()) },
    {
      name: 'webAuthn',
      root: Account.fromHeadlessWebAuthn(P256.randomPrivateKey(), {
        origin: 'https://example.com',
        rpId: 'example.com',
      }),
    },
  ])('behavior: rejects a retired $name root key', async ({ root }) => {
    const { address } = root
    const signature = await root.sign({ hash })
    const verify = async () => ({
      allowAccessKey: await verifyHash(client, {
        address,
        hash,
        mode: 'allowAccessKey',
        signature,
      }),
      auto: await verifyHash(client, { address, hash, signature }),
      eoa: await verifyHash(client, { address, hash, mode: 'eoa', signature }),
    })

    const active = await verify()
    await retire(root)
    const retired = await verify()

    expect({ active, retired }).toMatchInlineSnapshot(`
      {
        "active": {
          "allowAccessKey": true,
          "auto": true,
          "eoa": true,
        },
        "retired": {
          "allowAccessKey": false,
          "auto": false,
          "eoa": false,
        },
      }
    `)
  })
})

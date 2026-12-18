import { MlDsa65, SlhDsaShake128s } from 'ox'
import {
  AccountConfig,
  AuthorizationTempo,
  KeyAuthorization,
  SignatureEnvelope,
} from 'ox/tempo'
import { estimateGas, getTransaction, sendTransactionSync } from 'viem/actions'
import { Account, Formatters } from 'viem/tempo'
import { describe, expect, test } from 'vitest'
import { accounts, feeToken, getClient } from '~test/tempo/config.js'

const client = getClient({
  account: accounts.at(0)!,
})

describe('formatTransaction', () => {
  test('behavior: configurable account RPC signatures', () => {
    const transaction = Formatters.formatTransaction({
      accessList: [],
      blockHash:
        '0xc350d807505fb835650f0013632c5515592987ba169bbc6626d9fc54d91f0f0b',
      blockNumber: '0x12f296f',
      calls: [],
      chainId: '0x1',
      feeToken: '0x20c0000000000000000000000000000000000000',
      from: '0xc4a590afa7337e5cd5eb3aa60cacf91c5400044b',
      gas: '0x43f5d',
      hash: '0x353fdfc38a2f26115daadee9f5b8392ce62b84f410957967e2ed56b35338cdd0',
      keyAuthorization: {
        chainId: '0x1',
        expiry: null,
        keyId: '0xbe95c3f554e9fc85ec51be69a3d807a0d55bcf2c',
        keyType: 'secp256k1',
        signature:
          '0xf89794be95c3f554e9fc85ec51be69a3d807a0d55bcf2cf83ba000000000000000000000000000000000000000000000000000000000000000000101d7d694f39fd6e51aad88f6f4ce6ab8827279cfffb9226601f843b841fa78c5905fb0b9d6066ef531f962a62bc6ef0d5eb59ecb134056d206f75aaed7780926ff2601a935c2c79707d9e1799948c9f19dcdde1e090e903b19a07923d01c',
      },
      maxFeePerGas: '0x2',
      maxPriorityFeePerGas: '0x1',
      nonce: '0x357',
      signature:
        '0xf89794c4a590afa7337e5cd5eb3aa60cacf91c5400044bf83ba000000000000000000000000000000000000000000000000000000000000000008001d7d6947e5f4552091a69125d5dfcb7b8c2659029395bdf01f843b841869437e01f64bebeb78a8a6b30bfd3a993819c8cad82c807515d9b9e9b36f98535dfaa5eebc597715d05f6ce4927747f14fa4cd2acc717fdcd3877146437f8f41b',
      transactionIndex: '0x2',
      type: '0x76',
    } as never)

    expect(transaction.signature).toMatchInlineSnapshot(`
      {
        "account": "0xc4a590afa7337e5cd5eb3aa60cacf91c5400044b",
        "config": {
          "owners": [
            {
              "owner": "0x7e5f4552091a69125d5dfcb7b8c2659029395bdf",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 1,
          "version": 0n,
        },
        "signatures": [
          {
            "signature": {
              "r": 60871800714128149016591846789173983752390955456021923556141688418770269698437n,
              "s": 24367763726302312398084372528434045669788111037623467391175388828437596076276n,
              "yParity": 0,
            },
            "type": "secp256k1",
          },
        ],
        "type": "configurable",
      }
    `)
    expect(transaction.keyAuthorization?.signature).toMatchInlineSnapshot(`
      {
        "account": "0xbe95c3f554e9fc85ec51be69a3d807a0d55bcf2c",
        "config": {
          "owners": [
            {
              "owner": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 1,
          "version": 1n,
        },
        "signatures": [
          {
            "signature": {
              "r": 113291597329930009559670063131885256927775966057121513567941051428123344285399n,
              "s": 54293712598725100598138577281441749550405991478212695085505730636505228583888n,
              "yParity": 1,
            },
            "type": "secp256k1",
          },
        ],
        "type": "configurable",
      }
    `)
  })

  test('behavior: non-tempo transaction', async () => {
    const receipt = await sendTransactionSync(client, {
      to: '0x0000000000000000000000000000000000000000',
    })
    const transaction = await getTransaction(client, {
      hash: receipt.transactionHash,
    })
    expect(transaction.type).not.toBe('tempo')
  })

  test('behavior: tempo transaction', async () => {
    const feePayerClient = getClient({
      account: accounts.at(1)!,
    })
    const receipt = await sendTransactionSync(feePayerClient, {
      to: '0x0000000000000000000000000000000000000000',
      feePayer: accounts.at(0)!,
    })
    const transaction = await getTransaction(client, {
      hash: receipt.transactionHash,
    })
    expect(transaction.type).toBe('tempo')
  })
})

describe('formatTransactionReceipt', () => {
  test('behavior: mined receipt type', () => {
    const formatType = (type: '0x2' | '0x76') =>
      Formatters.formatTransactionReceipt({
        blockHash:
          '0x16e0c2c4b9b8058cebed67e6b8f0b609f07cf0d08e86779786ead0cfc8ad46d4',
        blockNumber: '0x3311413',
        contractAddress: null,
        cumulativeGasUsed: '0xe944',
        effectiveGasPrice: '0x23c34600',
        feePayer: '0x322ccbd2b3ec361ed63b3796ec6d9883f436a8a2',
        feeToken: '0x20c0000000000000000000000000000000000000',
        from: '0x322ccbd2b3ec361ed63b3796ec6d9883f436a8a2',
        gasUsed: '0xe944',
        logs: [],
        logsBloom: '0x0',
        status: '0x1',
        to: '0x20c0000000000000000000003158081efd85bfc2',
        transactionHash:
          '0xfd4d075d2f9787145f8e9feeb77cb3ccb842d9fbf067d6820a4ce7dbabc97918',
        transactionIndex: '0x0',
        type,
      } as never).type

    expect(formatType('0x76')).toMatchInlineSnapshot(`"tempo"`)
    expect(formatType('0x2')).toMatchInlineSnapshot(`"eip1559"`)
  })
})

describe('formatTransactionRequest', () => {
  test('behavior: account simulation', () => {
    const rpc = Formatters.formatTransactionRequest({
      accountSimulation: {
        approvals: [
          {
            keyType: 'secp256k1',
            owner: '0x1111111111111111111111111111111111111111',
          },
          {
            keyType: 'webAuthn',
            keyData: '0x0578',
            owner: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
          },
        ],
        config: AccountConfig.from({
          owners: [
            {
              owner: '0x1111111111111111111111111111111111111111',
              weight: 1,
            },
            {
              owner: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
              weight: 1,
            },
          ],
          salt: `0x${'11'.repeat(32)}`,
          threshold: 2,
        }),
      },
    } as never)

    expect(rpc.configurableAccountSimulation).toMatchInlineSnapshot(`
      {
        "approvals": [
          {
            "keyType": "secp256k1",
            "owner": "0x1111111111111111111111111111111111111111",
          },
          {
            "keyData": "0x0578",
            "keyType": "webAuthn",
            "owner": "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
          },
        ],
        "config": "0xf852a011111111111111111111111111111111111111111111111111111111111111118002eed694111111111111111111111111111111111111111101d694bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb01",
      }
    `)
  })

  test('behavior: webAuthn account populates keyType and keyData', async () => {
    const webAuthnAccount = Account.fromHeadlessWebAuthn(
      '0x5c878151adef73f88b1c360d33e9bf9dd1b6e2e0e07bc555fc33cb8cf6bc9b28',
      {
        rpId: 'localhost',
        origin: 'http://localhost',
      },
    )
    const webAuthnClient = getClient({
      account: webAuthnAccount,
    })
    const gas = await estimateGas(webAuthnClient, {
      to: '0x0000000000000000000000000000000000000000',
    })
    expect(gas).toBeGreaterThan(0n)
  })

  test('behavior: p256 account populates keyType', async () => {
    const p256Account = Account.fromP256(
      '0x5c878151adef73f88b1c360d33e9bf9dd1b6e2e0e07bc555fc33cb8cf6bc9b28',
    )
    const p256Client = getClient({
      account: p256Account,
    })
    const gas = await estimateGas(p256Client, {
      to: '0x0000000000000000000000000000000000000000',
    })
    expect(gas).toBeGreaterThan(0n)
  })

  test('behavior: estimateGas action clears fee fields', async () => {
    const rpc = Formatters.formatTransactionRequest(
      {
        chainId: 1,
        calls: [{ to: '0x0000000000000000000000000000000000000000' }],
        maxFeePerGas: 1000n,
        maxPriorityFeePerGas: 100n,
      } as never,
      'estimateGas',
    )
    expect(rpc.maxFeePerGas).toBeUndefined()
    expect(rpc.maxPriorityFeePerGas).toBeUndefined()
  })

  test('behavior: call action omits the access key', () => {
    const account = Account.fromP256(
      '0x5c878151adef73f88b1c360d33e9bf9dd1b6e2e0e07bc555fc33cb8cf6bc9b28',
      { access: accounts[0] },
    )
    const results = (['call', 'estimateGas', 'fillTransaction'] as const).map(
      (action) => {
        const { from, keyId, keyType } = Formatters.formatTransactionRequest(
          {
            account,
            calls: [{ to: '0x0000000000000000000000000000000000000000' }],
          } as never,
          action,
        ) as { from?: string; keyId?: string; keyType?: string }
        return { action, from, keyId, keyType }
      },
    )
    expect(results).toMatchInlineSnapshot(`
      [
        {
          "action": "call",
          "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "keyId": undefined,
          "keyType": undefined,
        },
        {
          "action": "estimateGas",
          "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "keyId": "0xc3cf8b814b729a1ad648b49fbbded3767bcd35fd",
          "keyType": "p256",
        },
        {
          "action": "fillTransaction",
          "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "keyId": "0xc3cf8b814b729a1ad648b49fbbded3767bcd35fd",
          "keyType": "p256",
        },
      ]
    `)
  })

  test('behavior: non-tempo fill requests keep relay capabilities', () => {
    const rpc = Formatters.formatTransactionRequest(
      {
        capabilities: { balanceDiffs: true, errors: true },
        data: '0x',
        to: '0x0000000000000000000000000000000000000001',
      } as never,
      'fillTransaction',
    )
    expect(
      (rpc as { capabilities?: unknown | undefined }).capabilities,
    ).toMatchInlineSnapshot(`
      {
        "balanceDiffs": true,
        "errors": true,
      }
    `)
  })

  test('error: JSON-RPC owner', () => {
    const config = AccountConfig.from({
      owners: [{ owner: accounts[1].address, weight: 1 }],
      threshold: 1,
    })
    expect(() =>
      Formatters.formatTransactionRequest({
        account: Account.fromConfig({ address: 'infer', ...config }),
        calls: [{ data: '0xdeadbeef', to: accounts[2].address }],
        chainId: 1,
        owner: accounts[1].address,
      } as never),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Error: A local owner account is required to approve a configurable account transaction.]`,
    )
  })

  test('behavior: configurable account key authorization', () => {
    const initialConfig = AccountConfig.from({
      threshold: 1,
      owners: [{ owner: accounts[1].address, weight: 1 }],
    })
    const account = AccountConfig.getAddress(initialConfig)
    const signature = SignatureEnvelope.from({
      account,
      config: initialConfig,
      signatures: [
        SignatureEnvelope.from({
          r: 1n,
          s: 1n,
          yParity: 0,
        }),
      ],
    })
    const keyAuthorization = KeyAuthorization.from(
      {
        account,
        address: accounts[2].address,
        chainId: 1n,
        isAdmin: false,
        type: 'secp256k1',
      },
      { signature },
    )

    const rpc = Formatters.formatTransactionRequest({
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      chainId: 1,
      keyAuthorization,
    } as never)

    expect(rpc.keyAuthorization?.account).toBe(account)
    expect(rpc.keyAuthorization?.signature).toMatchInlineSnapshot(
      `"0xf8979430f5940110c13d8bf22dcf15e9a6b0999ea741e9f83ba000000000000000000000000000000000000000000000000000000000000000008001d7d6948c8d35429f74ec245f8ef2f4fd1e551cff97d65001f843b841000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000011b"`,
    )
  })

  test('behavior: configurable access key populates keyType and keyId', () => {
    const accessKey = Account.fromConfig(
      { owners: [accounts[1]] },
      { access: accounts[0] },
    )

    const rpc = Formatters.formatTransactionRequest({
      account: accessKey,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      chainId: 1,
      owner: accounts[1],
    } as never) as Record<string, unknown>

    expect({
      from: rpc.from,
      keyData: rpc.keyData,
      keyId: rpc.keyId,
      keyType: rpc.keyType,
    }).toMatchInlineSnapshot(`
      {
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "keyData": undefined,
        "keyId": "0x30f5940110c13d8bf22dcf15e9A6b0999Ea741e9",
        "keyType": "configurableAccount",
      }
    `)
  })

  test('behavior: configurable keyType', () => {
    const rpc = Formatters.formatTransactionRequest({
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      chainId: 1,
      keyId: accounts[1].address,
      keyType: 'configurable',
    } as never) as Record<string, unknown>

    expect(rpc.keyType).toMatchInlineSnapshot(`"configurableAccount"`)
  })

  test('behavior: signing actions omit simulations', () => {
    const config = AccountConfig.from({
      owners: [{ owner: accounts[1].address, weight: 1 }],
      threshold: 1,
    })
    const simulation = {
      approvals: [{ keyType: 'secp256k1', owner: accounts[1].address }],
      config,
    } as const
    const request = {
      accountSimulation: simulation,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      chainId: 1,
      keyAuthorizationSimulation: simulation,
    } as never

    const simulations = (action?: string | undefined) => {
      const rpc = Formatters.formatTransactionRequest(request, action)
      return [
        typeof rpc.configurableAccountSimulation,
        typeof rpc.keyAuthorizationSimulation,
      ]
    }

    expect({
      estimateGas: simulations('estimateGas'),
      sendTransaction: simulations('sendTransaction'),
      signTransaction: simulations('signTransaction'),
    }).toMatchInlineSnapshot(`
      {
        "estimateGas": [
          "object",
          "object",
        ],
        "sendTransaction": [
          "undefined",
          "undefined",
        ],
        "signTransaction": [
          "undefined",
          "undefined",
        ],
      }
    `)
  })

  test('behavior: unknown account source returns no keyType', () => {
    const rpc = Formatters.formatTransactionRequest({
      chainId: 1,
      to: '0x0000000000000000000000000000000000000000',
      account: {
        address: '0x0000000000000000000000000000000000000000',
        type: 'local',
        source: 'unknown-source',
      },
    } as never)
    expect((rpc as Record<string, unknown>).keyType).toBeUndefined()
  })

  test('behavior: action without calls uses to/value/data', () => {
    const rpc = Formatters.formatTransactionRequest(
      {
        chainId: 1,
        to: '0x0000000000000000000000000000000000000001',
        value: 100n,
        data: '0xdeadbeef',
        feeToken,
      } as never,
      'sendTransaction',
    )
    expect(rpc.calls).toBeDefined()
    expect(rpc.calls?.[0]?.to).toBe(
      '0x0000000000000000000000000000000000000001',
    )
    expect(rpc.calls?.[0]?.value).toBe('0x64')
    expect(rpc.calls?.[0]?.data).toBe('0xdeadbeef')
  })

  test('behavior: action without `to` and `data` uses zero address', () => {
    const rpc = Formatters.formatTransactionRequest(
      {
        chainId: 1,
        feeToken,
      } as never,
      'sendTransaction',
    )
    expect(rpc.calls?.[0]?.to).toBe(
      '0x0000000000000000000000000000000000000000',
    )
  })

  test('behavior: action without `to`', () => {
    const rpc = Formatters.formatTransactionRequest(
      {
        chainId: 1,
        data: '0xdeadbeef',
        feeToken,
      } as never,
      'sendTransaction',
    )
    expect(rpc.calls?.[0]?.to).toBe(undefined)
  })

  test('behavior: feePayer: true deletes feeToken (no fee payer signature)', () => {
    const rpc = Formatters.formatTransactionRequest({
      chainId: 1,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      feePayer: true,
      feeToken,
    } as never)
    expect((rpc as Record<string, unknown>).feeToken).toBeUndefined()
    expect((rpc as Record<string, unknown>).feePayer).toBe(true)
  })

  test('behavior: feePayer: true preserves feeToken once feePayerSignature is set', () => {
    const rpc = Formatters.formatTransactionRequest({
      chainId: 1,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      feePayer: true,
      feeToken,
      feePayerSignature: {
        r: '0x0000000000000000000000000000000000000000000000000000000000000001',
        s: '0x0000000000000000000000000000000000000000000000000000000000000002',
        yParity: 0,
      },
    } as never)
    expect((rpc as Record<string, unknown>).feeToken).toBe(feeToken)
    expect((rpc as Record<string, unknown>).feePayer).toBe(true)
  })

  test('behavior: keyData >4 bytes is shimmed to length hint', () => {
    const rpc = Formatters.formatTransactionRequest({
      chainId: 1,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      keyType: 'webAuthn',
      keyData: `0x${'ff'.repeat(1400)}`,
    } as never)
    // 1400 = 0x0578 → 2-byte BE length hint
    expect((rpc as Record<string, unknown>).keyData).toBe('0x0578')
  })

  test('behavior: keyData ≤4 bytes passes through unchanged', () => {
    const rpc = Formatters.formatTransactionRequest({
      chainId: 1,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      keyType: 'webAuthn',
      keyData: '0x0578',
    } as never)
    expect((rpc as Record<string, unknown>).keyData).toBe('0x0578')
  })

  test('behavior: feePayer as object is parsed', () => {
    const rpc = Formatters.formatTransactionRequest({
      chainId: 1,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      feePayer: { address: '0x0000000000000000000000000000000000000001' },
    } as never)
    expect((rpc as Record<string, unknown>).feePayer).toBeDefined()
  })

  test('behavior: slhDsa128 account and keyType format as slhDsa128s', () => {
    const privateKey = SlhDsaShake128s.fromSeed(
      '0x101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f',
    )
    const slhAccount = Account.fromSlhDsa128(privateKey)
    const fromAccount = Formatters.formatTransactionRequest(
      {
        account: slhAccount,
        to: '0x0000000000000000000000000000000000000000',
      } as never,
      'estimateGas',
    ) as Record<string, unknown>
    expect(fromAccount.keyType).toBe('slhDsa128s')

    const fromKeyType = Formatters.formatTransactionRequest(
      {
        calls: [{ to: '0x0000000000000000000000000000000000000000' }],
        keyType: 'slhDsa128',
      } as never,
      'estimateGas',
    ) as Record<string, unknown>
    expect(fromKeyType.keyType).toBe('slhDsa128s')
  })

  test('behavior: mlDsa65 account and keyType format as mlDsa65', () => {
    const account = Account.fromMlDsa65(MlDsa65.randomPrivateKey())
    const fromAccount = Formatters.formatTransactionRequest(
      {
        account,
        to: '0x0000000000000000000000000000000000000000',
      } as never,
      'estimateGas',
    ) as Record<string, unknown>
    expect([fromAccount.keyType, fromAccount.keyData]).toEqual([
      'mlDsa65',
      undefined,
    ])

    const fromKeyType = Formatters.formatTransactionRequest(
      {
        calls: [{ to: '0x0000000000000000000000000000000000000000' }],
        keyType: 'mlDsa65',
      } as never,
      'estimateGas',
    ) as Record<string, unknown>
    expect(fromKeyType.keyType).toBe('mlDsa65')
  })

  test('behavior: tempo authorizationList formats as aaAuthorizationList', async () => {
    const signer = accounts.at(1)!
    const contractAddress =
      '0x0000000000000000000000000000000000000001' as const
    const viemAuth = await signer.signAuthorization({
      address: contractAddress,
      chainId: client.chain.id,
      nonce: 0,
    })

    const fromViemAuth = Formatters.formatTransactionRequest(
      {
        account: accounts.at(0)!,
        authorizationList: [viemAuth],
        calls: [{ to: '0x0000000000000000000000000000000000000000' }],
        feeToken,
      } as never,
      'estimateGas',
    ) as Record<string, unknown>
    expect(fromViemAuth.authorizationList).toBeUndefined()
    expect(fromViemAuth.aaAuthorizationList).toEqual([
      {
        address: contractAddress,
        chainId: `0x${client.chain.id.toString(16)}`,
        nonce: '0x0',
        signature: {
          r: viemAuth.r,
          s: viemAuth.s,
          type: 'secp256k1',
          yParity: `0x${viemAuth.yParity!.toString(16)}`,
        },
      },
    ])

    const tempoAuth = AuthorizationTempo.from(
      {
        address: contractAddress,
        chainId: client.chain.id,
        nonce: 0n,
      },
      {
        signature: SignatureEnvelope.from({
          r: BigInt(viemAuth.r),
          s: BigInt(viemAuth.s),
          yParity: viemAuth.yParity!,
        }),
      },
    )
    const fromTempoAuth = Formatters.formatTransactionRequest(
      {
        account: accounts.at(0)!,
        authorizationList: [tempoAuth],
        to: '0x0000000000000000000000000000000000000000',
      } as never,
      'estimateGas',
    ) as Record<string, unknown>
    expect(fromTempoAuth.authorizationList).toBeUndefined()
    expect(fromTempoAuth.aaAuthorizationList).toEqual(
      fromViemAuth.aaAuthorizationList,
    )

    // Standard EIP-7702 requests keep authorizationList.
    const eip7702 = Formatters.formatTransactionRequest(
      {
        account: accounts.at(0)!,
        authorizationList: [viemAuth],
        to: '0x0000000000000000000000000000000000000000',
      } as never,
      'estimateGas',
    ) as Record<string, unknown>
    expect(eip7702.aaAuthorizationList).toBeUndefined()
    expect(eip7702.authorizationList).toBeDefined()

    // Live node accepts aaAuthorizationList on Tempo eth_estimateGas.
    const gas = await estimateGas(client, {
      authorizationList: [viemAuth],
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      feeToken,
    })
    expect(gas).toBeGreaterThan(0n)
  })
})

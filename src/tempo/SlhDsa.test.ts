import * as Bytes from 'ox/Bytes'
import * as Hex from 'ox/Hex'
import * as Rlp from 'ox/Rlp'
import * as Secp256k1 from 'ox/Secp256k1'
import {
  AccountConfig,
  AccountOperation,
  KeyAuthorization,
  Transaction as OxTransaction,
  SignatureEnvelope,
  SignaturePreAuthorized,
  TxEnvelopeTempo,
} from 'ox/tempo'
import {
  createClient,
  custom,
  decodeAbiParameters,
  decodeFunctionData,
  deploylessCallViaBytecodeBytecode,
  encodeEventTopics,
  encodeFunctionData,
  encodeFunctionResult,
  keccak256,
  multicall3Abi,
  toEventHash,
  toFunctionSelector,
  toHex,
} from 'viem'
import { prepareTransactionRequest, verifyHash } from 'viem/actions'
import { tempoModerato } from 'viem/chains'
import {
  Abis,
  Account,
  Actions,
  Addresses,
  Relay,
  Selectors,
  SlhDsaSha2_128s,
  SlhDsaShake256s,
  Store,
  Transaction,
} from 'viem/tempo'
import { describe, expect, test } from 'vitest'

const seed128 =
  '0x101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f' as const
const seed256 =
  '0x303132333435363738393a3b3c3d3e3f404142434445464748494a4b4c4d4e4f' as const

const sk128 = SlhDsaSha2_128s.fromSeed(seed128)
const pk128 = SlhDsaSha2_128s.getPublicKey({
  privateKey: sk128,
})
const sk256 = SlhDsaShake256s.fromSeed(seed256)
const pk256 = SlhDsaShake256s.getPublicKey({
  privateKey: sk256,
})

const secpKey =
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const
const secpOwner = Account.fromSecp256k1(secpKey)
const slh128Owner = Account.fromSlhDsa128(sk128)
const slh256Owner = Account.fromSlhDsa256(sk256)

const testHash =
  '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' as const
const baseTx = {
  calls: [{ to: '0x1111111111111111111111111111111111111111' as const }],
  chainId: 42429,
  gas: 100_000n,
  maxFeePerGas: 1_000_000_000n,
  maxPriorityFeePerGas: 1_000_000_000n,
  nonce: 0,
  type: 'tempo' as const,
}

describe('TIP-1190 ABIs, Selectors, and V1 Precompile Actions', () => {
  test('matches exact TIP-1190 function selectors and event topic0 hashes', () => {
    expect(Selectors.configurableAccount.deriveAccountV1).toBe('0x9084d996')
    expect(Selectors.configurableAccount.updateConfigV1).toBe('0x7a34ce79')
    expect(Selectors.configurableAccount.upgradeAccountV1).toBe('0x2fbfa23c')
    expect(Selectors.signatureVerifier.recover32).toBe('0xaad90649')
    expect(Selectors.signatureVerifier.verify32).toBe('0x5599056e')

    for (const [name, expected] of [
      ['deriveAccountV1', '0x9084d996'],
      ['updateConfigV1', '0x7a34ce79'],
      ['upgradeAccountV1', '0x2fbfa23c'],
    ] as const) {
      const item = Abis.configurableAccount.find(
        (x) => x.type === 'function' && x.name === name,
      )!
      expect(toFunctionSelector(item as never)).toBe(expected)
    }

    const configV1Event = Abis.configurableAccount.find(
      (x) =>
        x.type === 'event' && x.name === 'ConfigurableAccountConfigV1Updated',
    )!
    const upgradeV1Event = Abis.configurableAccount.find(
      (x) => x.type === 'event' && x.name === 'AccountV1Upgraded',
    )!
    expect(toEventHash(configV1Event as never)).toBe(
      '0x12f8dd85f21a0b851a782a02f1c5834c842dba72b3cf34954d1bdaa3dde22664',
    )
    expect(toEventHash(upgradeV1Event as never)).toBe(
      '0x8ecbdf39dc4f91eb2fc216456ce7edc0874d1bed4fad751995cacfe33f218a26',
    )
  })

  test('routes deriveAccount, updateConfig, upgrade, recover32, and verify32 to V1 precompile methods', () => {
    const v1Config = AccountConfig.from({
      format: 1,
      owners: [
        { owner: AccountConfig.toOwnerId(secpOwner.address), weight: 1 },
        { owner: slh256Owner.ownerId, weight: 2 },
      ],
      threshold: 2,
    })

    const deriveCall = Actions.accounts.deriveAccount.call({
      format: 1,
      owners: v1Config.owners,
      salt: v1Config.salt,
      threshold: v1Config.threshold,
    })
    expect(deriveCall.functionName).toBe('deriveAccountV1')

    const updateCall = Actions.accounts.updateConfig.call({
      currentConfig: v1Config,
      nextConfig: {
        format: 1,
        owners: [{ owner: slh256Owner.ownerId, weight: 1 }],
        threshold: 1,
      },
    })
    expect(updateCall.functionName).toBe('updateConfigV1')
    expect(updateCall.args[0]).toBe(
      Rlp.fromHex(AccountConfig.toTuple(v1Config) as never),
    )

    const upgradeCall = Actions.accounts.upgrade.call({
      format: 1,
      owners: [{ owner: slh256Owner.ownerId, weight: 1 }],
      threshold: 1,
    })
    expect(upgradeCall.functionName).toBe('upgradeAccountV1')

    const recoverCall = Actions.accounts.recover32.call({
      hash: testHash,
      signature: '0x06',
    })
    expect(recoverCall.functionName).toBe('recover32')

    const verifyCall = Actions.accounts.verify32.call({
      hash: testHash,
      signature: '0x07',
      signer: slh256Owner.ownerId,
    })
    expect(verifyCall.functionName).toBe('verify32')
    expect(
      encodeEventTopics({
        abi: Abis.configurableAccount,
        eventName: 'AccountV1Upgraded',
      })[0],
    ).toBe('0x8ecbdf39dc4f91eb2fc216456ce7edc0874d1bed4fad751995cacfe33f218a26')
  })
})

describe('TIP-1190 SLH-DSA Accounts & All 11 Signing Roles', () => {
  test('Role 1, 5, 7/8: standalone 0x06 tx, keyAuthorization, and message signing', async () => {
    // Role 7/8: message
    const msgSigHex = await slh128Owner.sign({ hash: testHash })
    const msgEnv = SignatureEnvelope.deserialize(msgSigHex)
    expect(msgEnv.type).toBe('slhDsa128')
    expect(
      SignatureEnvelope.verify(msgEnv, {
        address: slh128Owner.address,
        context: SignatureEnvelope.slhDsaContext.message,
        payload: testHash,
      }),
    ).toBe(true)

    // Role 1: standalone 0x76 tx
    const signedTxHex = await slh128Owner.signTransaction(baseTx)
    const decodedTx = TxEnvelopeTempo.deserialize(signedTxHex as never)
    expect(decodedTx.signature?.type).toBe('slhDsa128')
    const S = TxEnvelopeTempo.getSignBytes(decodedTx)
    const role1 = SignatureEnvelope.getSlhDsaSignPayload({
      role: 'tx',
      transaction: S,
    })
    expect(
      SignatureEnvelope.verify(decodedTx.signature!, {
        address: slh128Owner.address,
        context: role1.context,
        payload: role1.payload,
      }),
    ).toBe(true)

    // Role 5: direct 0x06 root signs KeyAuthorization for a slhDsa128 access key
    const keyAuth = await slh128Owner.signKeyAuthorization(
      { publicKey: pk128, type: 'slhDsa128' },
      { chainId: 42429n },
    )
    expect(keyAuth.type).toBe('slhDsa128')
    expect(keyAuth.signature.type).toBe('slhDsa128')
    const K = KeyAuthorization.getSignBytes(keyAuth)
    const role5 = SignatureEnvelope.getSlhDsaSignPayload({
      keyAuthorization: K,
      role: 'keyAuthorization',
    })
    expect(
      SignatureEnvelope.verify(keyAuth.signature, {
        address: slh128Owner.address,
        context: role5.context,
        payload: role5.payload,
      }),
    ).toBe(true)
  }, 30_000)

  test('Role 3 & 10: Keychain V2 direct 0x06 access key tx & message signing', async () => {
    const accessKey = Account.fromSlhDsa128(sk128, {
      access: secpOwner.address,
    })
    expect(accessKey.keyType).toBe('slhDsa128')
    expect(accessKey.address.toLowerCase()).toBe(
      secpOwner.address.toLowerCase(),
    )
    expect(accessKey.accessKeyAddress.toLowerCase()).toBe(
      slh128Owner.address.toLowerCase(),
    )

    // Role 10: keychainMessage
    const kcMsgHex = await accessKey.sign({ hash: testHash })
    const kcMsgEnv = SignatureEnvelope.deserialize(kcMsgHex)
    expect(kcMsgEnv.type).toBe('keychain')
    if (kcMsgEnv.type !== 'keychain') throw new Error('expected keychain')
    expect(kcMsgEnv.version).toBe('v2')
    expect(kcMsgEnv.inner.type).toBe('slhDsa128')
    const role10 = SignatureEnvelope.getSlhDsaSignPayload({
      account: secpOwner.address,
      hash: testHash,
      role: 'keychainMessage',
    })
    expect(
      SignatureEnvelope.verify(kcMsgEnv.inner, {
        address: slh128Owner.address,
        context: role10.context,
        payload: role10.payload,
      }),
    ).toBe(true)

    // Role 3: keychainTx
    const kcTxHex = await accessKey.signTransaction(baseTx)
    const decodedTx = TxEnvelopeTempo.deserialize(kcTxHex as never)
    expect(decodedTx.signature?.type).toBe('keychain')
    if (decodedTx.signature?.type !== 'keychain')
      throw new Error('expected keychain')
    const S = TxEnvelopeTempo.getSignBytes(decodedTx)
    const role3 = SignatureEnvelope.getSlhDsaSignPayload({
      role: 'keychainTx',
      transaction: S,
      userAddress: secpOwner.address,
    })
    expect(
      SignatureEnvelope.verify(decodedTx.signature.inner, {
        address: slh128Owner.address,
        context: role3.context,
        payload: role3.payload,
      }),
    ).toBe(true)
  }, 30_000)

  test('Role 8: standalone 0x07 verify32/recover32 message signing', async () => {
    // Role 8: standalone 0x07 verify32/recover32 message
    const sig256Hex = await slh256Owner.sign({ hash: testHash })
    const sig256Env = SignatureEnvelope.deserialize(sig256Hex)
    expect(sig256Env.type).toBe('slhDsa256')
    expect(
      SignatureEnvelope.verify(sig256Env, {
        context: SignatureEnvelope.slhDsaContext.message,
        ownerId: slh256Owner.ownerId,
        payload: testHash,
      }),
    ).toBe(true)
  }, 180_000)

  test('Role 9: mixed classical + 0x06 + 0x07 configV1 message signing & serialize round-trip', async () => {
    // Mixed configV1 account: secp256k1 + slhDsa128 + slhDsa256, threshold 3
    const configurable = Account.fromConfig({
      owners: [secpOwner, slh128Owner, slh256Owner],
      threshold: 3,
    })
    expect(configurable.config.format).toBe(1)
    expect(configurable.config.owners).toHaveLength(3)

    // Serialize / deserialize round-trip preserves format: 1
    const roundTripped = Account.deserialize(Account.serialize(configurable))
    expect(roundTripped.address).toBe(configurable.address)
    expect(roundTripped.config?.format).toBe(1)

    // Role 9: configurableMessage
    const cfgMsgHex = await configurable.sign({ hash: testHash })
    const cfgMsgEnv = SignatureEnvelope.deserialize(cfgMsgHex)
    expect(cfgMsgEnv.type).toBe('configurable')
    if (cfgMsgEnv.type !== 'configurable')
      throw new Error('expected configurable')
    expect(cfgMsgEnv.signatures).toHaveLength(3)
    const digest9 = AccountConfig.getSignPayload({
      account: configurable.address,
      config: configurable.config,
      payload: testHash,
    })
    const role9 = SignatureEnvelope.getSlhDsaSignPayload({
      account: configurable.address,
      hash: testHash,
      role: 'configurableMessage',
      version: configurable.config.version,
    })
    for (const approval of cfgMsgEnv.signatures) {
      if (approval.type === 'secp256k1') {
        expect(
          SignatureEnvelope.verify(approval, {
            address: secpOwner.address,
            payload: digest9,
          }),
        ).toBe(true)
      } else if (approval.type === 'slhDsa128') {
        expect(
          SignatureEnvelope.verify(approval, {
            address: slh128Owner.address,
            context: role9.context,
            payload: role9.payload,
          }),
        ).toBe(true)
      } else if (approval.type === 'slhDsa256') {
        expect(
          SignatureEnvelope.verify(approval, {
            context: role9.context,
            ownerId: slh256Owner.ownerId,
            payload: role9.payload,
          }),
        ).toBe(true)
      }
    }
  }, 180_000)

  test('Role 2, 4, 6, 11: configV1 tx, keyAuthorization, and delegate access key', async () => {
    // Role 2: configurableTx (with threshold 2 using secp256k1 + slhDsa128 for fast CI, plus single 0x07 check via Role 4/6 below)
    const cfg128 = Account.fromConfig({
      format: 1,
      owners: [secpOwner, slh128Owner],
      threshold: 2,
    })
    const cfgTxHex = await cfg128.signTransaction({
      ...baseTx,
      from: cfg128.address,
    } as never)
    const decodedCfgTx = TxEnvelopeTempo.deserialize(cfgTxHex as never)
    expect(decodedCfgTx.signature?.type).toBe('configurable')
    if (decodedCfgTx.signature?.type !== 'configurable')
      throw new Error('expected configurable')
    const S2 = TxEnvelopeTempo.getSignBytes(decodedCfgTx)
    const role2 = SignatureEnvelope.getSlhDsaSignPayload({
      account: cfg128.address,
      role: 'configurableTx',
      transaction: S2,
      version: 0n,
    })
    const slh128Approval = decodedCfgTx.signature.signatures.find(
      (s) => s.type === 'slhDsa128',
    )!
    expect(
      SignatureEnvelope.verify(slh128Approval, {
        address: slh128Owner.address,
        context: role2.context,
        payload: role2.payload,
      }),
    ).toBe(true)

    // Role 6: configurableKeyAuthorization
    const cfgKeyAuth = await Account.signKeyAuthorization(cfg128, {
      chainId: 42429n,
      configurable: { config: cfg128.config },
      key: { publicKey: pk128, type: 'slhDsa128' },
    })
    expect(cfgKeyAuth.signature.type).toBe('configurable')
    if (cfgKeyAuth.signature.type !== 'configurable')
      throw new Error('expected configurable')
    const role6 = SignatureEnvelope.getSlhDsaSignPayload({
      account: cfg128.address,
      keyAuthorization: KeyAuthorization.getSignBytes(cfgKeyAuth),
      role: 'configurableKeyAuthorization',
      version: 0n,
    })
    expect(
      SignatureEnvelope.verify(
        cfgKeyAuth.signature.signatures.find((s) => s.type === 'slhDsa128')!,
        {
          address: slh128Owner.address,
          context: role6.context,
          payload: role6.payload,
        },
      ),
    ).toBe(true)

    // Role 4 & 11: configurable delegate access key (Keychain V2 wrapping configV1)
    const delegateAccessKey = Account.fromConfig(
      { format: 1, owners: [secpOwner, slh128Owner], threshold: 2 },
      { access: secpOwner.address },
    )
    const delegateMsgHex = await delegateAccessKey.sign({ hash: testHash })
    const delegateMsgEnv = SignatureEnvelope.deserialize(delegateMsgHex)
    expect(delegateMsgEnv.type).toBe('keychain')
    if (
      delegateMsgEnv.type !== 'keychain' ||
      delegateMsgEnv.inner.type !== 'configurable'
    )
      throw new Error('expected keychain(configurable)')
    const role11 = SignatureEnvelope.getSlhDsaSignPayload({
      account: secpOwner.address,
      delegateAccount: delegateAccessKey.accessKeyAddress,
      hash: testHash,
      role: 'configurableKeychainMessage',
      version: 0n,
    })
    expect(
      SignatureEnvelope.verify(
        delegateMsgEnv.inner.signatures.find((s) => s.type === 'slhDsa128')!,
        {
          address: slh128Owner.address,
          context: role11.context,
          payload: role11.payload,
        },
      ),
    ).toBe(true)

    const delegateTxHex = await delegateAccessKey.signTransaction({
      ...baseTx,
      from: secpOwner.address,
    } as never)
    const decodedDelegateTx = TxEnvelopeTempo.deserialize(
      delegateTxHex as never,
    )
    if (
      decodedDelegateTx.signature?.type !== 'keychain' ||
      decodedDelegateTx.signature.inner.type !== 'configurable'
    )
      throw new Error('expected keychain(configurable)')
    const S4 = TxEnvelopeTempo.getSignBytes(decodedDelegateTx)
    const role4 = SignatureEnvelope.getSlhDsaSignPayload({
      delegateAccount: delegateAccessKey.accessKeyAddress,
      role: 'configurableKeychainTx',
      transaction: S4,
      userAddress: secpOwner.address,
      version: 0n,
    })
    expect(
      SignatureEnvelope.verify(
        decodedDelegateTx.signature.inner.signatures.find(
          (s) => s.type === 'slhDsa128',
        )!,
        {
          address: slh128Owner.address,
          context: role4.context,
          payload: role4.payload,
        },
      ),
    ).toBe(true)

    // Also verify unused imports sanity
    expect(Bytes.fromHex(pk256).length).toBe(64)
    expect(Hex.size(keccak256(S4))).toBe(32)
    expect(Secp256k1.getPublicKey({ privateKey: secpKey })).toBeDefined()
    expect(typeof Transaction.serialize).toBe('function')
  }, 180_000)

  test('enforces TIP-1190 context confinement rules', async () => {
    await expect(
      slh128Owner.signAuthorization({
        address: '0x1111111111111111111111111111111111111111',
        chainId: 42429,
        nonce: 0,
      }),
    ).rejects.toThrow('tempo_authorization_list')

    await expect(
      slh128Owner.signVoucher({
        chainId: 42429,
        channel: testHash,
        cumulativeAmount: 1n,
      }),
    ).rejects.toThrow('vouchers')

    await expect(slh256Owner.signTransaction(baseTx)).rejects.toThrow(
      'SLH-DSA-256s cannot be a standalone transaction sender',
    )

    expect(() =>
      Account.fromSlhDsa128(sk128, {
        access: secpOwner.address,
        internal_version: 'v1',
      }),
    ).toThrow('keychain V2')

    expect(() =>
      Account.resolveAccessKey({
        publicKey: pk256,
        type: 'slhDsa256' as never,
      }),
    ).toThrow('SLH-DSA-256s cannot be a direct access key')
  })
})

describe('TIP-1190 chainConfig, preAuthorized, and Relay integration', () => {
  test('chainConfig.prepareTransactionRequest supports configV1 32-byte owner IDs and SlhDsa256 approvers', async () => {
    const configurable = Account.fromConfig({
      owners: [secpOwner, slh128Owner, slh256Owner],
      threshold: 3,
    })
    const storedUnsigned = TxEnvelopeTempo.serialize(
      TxEnvelopeTempo.from({
        calls: [{ to: '0x1111111111111111111111111111111111111111' }],
        chainId: tempoModerato.id,
        gas: 100_000n,
        maxFeePerGas: 1_000_000_000n,
        maxPriorityFeePerGas: 1_000_000_000n,
        nonce: 0n,
      }),
    )
    const opHash = AccountOperation.getHash({
      account: configurable.address,
      config: configurable.config,
      transaction: storedUnsigned,
      type: 'transaction',
    })
    const storedOperation = AccountOperation.toRpc(
      AccountOperation.from({
        account: configurable.address,
        approvals: [],
        config: configurable.config,
        createdAt: 1,
        hash: opHash,
        signatureCount: 0,
        status: 'pending',
        threshold: configurable.config.threshold,
        transaction: storedUnsigned,
        type: 'transaction',
        updatedAt: 1,
        weight: 0,
      }),
    )

    const mockClient = createClient({
      chain: tempoModerato,
      transport: custom({
        async request({ method }) {
          if (method === 'eth_chainId') return toHex(tempoModerato.id)
          if (method === 'eth_call')
            return '0x0000000000000000000000000000000000000000000000000000000000000000'
          if (method === 'eth_getTransactionByHash')
            return {
              ...OxTransaction.toRpc(
                {
                  ...TxEnvelopeTempo.deserialize(storedUnsigned),
                  blockHash: null,
                  blockNumber: null,
                  from: configurable.address,
                  hash: opHash,
                  transactionIndex: null,
                } as never,
                { pending: true },
              ),
              operation: storedOperation,
            }
          if (method === 'account_getOperation') return storedOperation
          throw new Error(`unexpected rpc method: ${method}`)
        },
      }),
    })

    // 1. Local configV1 preparation derives simulation with matched SLH-DSA keyTypes
    const prepared = await prepareTransactionRequest(mockClient, {
      account: configurable,
      parameters: ['chainId'],
    })
    expect(prepared.accountSimulation).toBeDefined()
    expect(
      prepared.accountSimulation!.approvals.map((a) => a.keyType).sort(),
    ).toEqual(['secp256k1', 'slhDsa128', 'slhDsa256'])

    // 2. Approving a stored configV1 operation with a SlhDsa256Account matches by 32-byte ownerId
    const approved = await prepareTransactionRequest(mockClient, {
      account: slh256Owner,
      hash: opHash,
      parameters: ['chainId'],
    })
    expect(approved.from?.toLowerCase()).toBe(
      configurable.address.toLowerCase(),
    )
  })

  test('verifyHash verifies pre-authorized SLH-DSA-128s signatures with TIP-1190 signing roles', async () => {
    const accessKeySk = SlhDsaSha2_128s.fromSeed(
      '0x909192939495969798999a9b9c9d9e9fa0a1a2a3a4a5a6a7a8a9aaabacadaeaf',
    )
    const accessKeyPk = SlhDsaSha2_128s.getPublicKey({
      privateKey: accessKeySk,
    })

    // Direct SLH-DSA-128s root authorizing an SLH-DSA-128s access key
    const keyAuth = await slh128Owner.signKeyAuthorization(
      { publicKey: accessKeyPk, type: 'slhDsa128' },
      { chainId: BigInt(tempoModerato.id) },
    )
    const accessKey = Account.fromSlhDsa128(accessKeySk, {
      access: slh128Owner.address,
      keyAuthorization: keyAuth,
    })
    const preAuthSig = await accessKey.sign({ hash: testHash })
    expect(SignaturePreAuthorized.validate(preAuthSig)).toBe(true)

    // Configurable V1 root (secp256k1 + slhDsa128) authorizing an SLH-DSA-128s access key
    const cfg128 = Account.fromConfig({
      format: 1,
      owners: [secpOwner, slh128Owner],
      threshold: 2,
    })
    const cfgKeyAuth = await Account.signKeyAuthorization(cfg128, {
      chainId: BigInt(tempoModerato.id),
      configurable: { config: cfg128.config },
      key: { publicKey: accessKeyPk, type: 'slhDsa128' },
    })
    const cfgAccessKey = Account.fromSlhDsa128(accessKeySk, {
      access: cfg128.address,
      keyAuthorization: cfgKeyAuth,
    })
    const cfgPreAuthSig = await cfgAccessKey.sign({ hash: testHash })

    const mockClient = createClient({
      chain: tempoModerato,
      transport: custom({
        async request({ method, params }) {
          if (method === 'eth_chainId') return toHex(tempoModerato.id)
          if (method === 'eth_getBlockByNumber')
            return {
              number: '0x1',
              timestamp: toHex(Math.floor(Date.now() / 1000)),
            }
          if (method === 'eth_call') {
            const [callReq] = params as [
              {
                to?: Hex.Hex
                data?: Hex.Hex
                calls?: readonly { to?: Hex.Hex; data?: Hex.Hex }[]
              },
            ]
            const handleCall = (to: Hex.Hex, data: Hex.Hex): Hex.Hex => {
              const toLower = to.toLowerCase()
              if (toLower === '0x5165300000000000000000000000000000000000') {
                return '0x0000000000000000000000000000000000000000000000000000000000000000'
              }
              if (toLower === Addresses.configurableAccount.toLowerCase()) {
                return encodeFunctionResult({
                  abi: Abis.configurableAccount,
                  functionName: 'getConfigCommitment',
                  result: AccountConfig.getCommitment(cfg128.config),
                })
              }
              if (toLower === Addresses.accountKeychain.toLowerCase()) {
                const decoded = decodeFunctionData({
                  abi: Abis.accountKeychain,
                  data,
                })
                if (decoded.functionName === 'getKey')
                  return encodeFunctionResult({
                    abi: Abis.accountKeychain,
                    functionName: 'getKey',
                    result: {
                      expiry: 0n,
                      enforceLimits: false,
                      isRevoked: false,
                      keyId: '0x0000000000000000000000000000000000000000',
                      signatureType: 0,
                    },
                  })
                if (decoded.functionName === 'isAdminKey')
                  return encodeFunctionResult({
                    abi: Abis.accountKeychain,
                    functionName: 'isAdminKey',
                    result: true,
                  })
                if (decoded.functionName === 'isKeyAuthorizationWitnessBurned')
                  return encodeFunctionResult({
                    abi: Abis.accountKeychain,
                    functionName: 'isKeyAuthorizationWitnessBurned',
                    result: false,
                  })
              }
              throw new Error(`unexpected eth_call target: ${to}`)
            }
            const to = callReq.to ?? callReq.calls?.[0]?.to
            const data = (callReq.data ?? callReq.calls?.[0]?.data)!
            if (!to && data.startsWith(deploylessCallViaBytecodeBytecode)) {
              const [, aggregateCalldata] = decodeAbiParameters(
                [{ type: 'bytes' }, { type: 'bytes' }],
                `0x${data.slice(deploylessCallViaBytecodeBytecode.length)}` as Hex.Hex,
              )
              const { args } = decodeFunctionData({
                abi: multicall3Abi,
                data: aggregateCalldata,
              })
              const calls = args[0] as readonly {
                target: Hex.Hex
                callData: Hex.Hex
              }[]
              return encodeFunctionResult({
                abi: multicall3Abi,
                functionName: 'aggregate3',
                result: calls.map((call) => ({
                  success: true,
                  returnData: handleCall(call.target, call.callData),
                })),
              })
            }
            if (to) return handleCall(to, data)
          }
          throw new Error(`unexpected rpc method: ${method}`)
        },
      }),
    })

    expect(
      await verifyHash(mockClient, {
        address: slh128Owner.address,
        hash: testHash,
        mode: 'allowAccessKey',
        signature: preAuthSig,
      }),
    ).toBe(true)

    expect(
      await verifyHash(mockClient, {
        address: cfg128.address,
        hash: testHash,
        mode: 'allowAccessKey',
        signature: cfgPreAuthSig,
      }),
    ).toBe(true)
  }, 180_000)

  test('Relay.feePayer verifies SLH-DSA-128s direct, access-key, and configV1 transactions', async () => {
    const feePayerAccount = Account.fromSecp256k1(
      '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d',
    )
    const mockClient = createClient({
      chain: tempoModerato,
      transport: custom({
        async request({ method, params }) {
          if (method === 'eth_chainId') return toHex(tempoModerato.id)
          if (method === 'eth_blockNumber') return '0x1'
          if (method === 'eth_call') {
            const [callReq] = params as [
              {
                to?: Hex.Hex
                data?: Hex.Hex
                calls?: readonly { to?: Hex.Hex; data?: Hex.Hex }[]
              },
            ]
            const handleCall = (to: Hex.Hex, data: Hex.Hex): Hex.Hex => {
              const toLower = to.toLowerCase()
              if (toLower === Addresses.configurableAccount.toLowerCase()) {
                return encodeFunctionResult({
                  abi: Abis.configurableAccount,
                  functionName: 'getConfigCommitment',
                  result:
                    '0x0000000000000000000000000000000000000000000000000000000000000000',
                })
              }
              if (toLower === Addresses.accountKeychain.toLowerCase()) {
                const decoded = decodeFunctionData({
                  abi: Abis.accountKeychain,
                  data,
                })
                if (decoded.functionName === 'getKey')
                  return encodeFunctionResult({
                    abi: Abis.accountKeychain,
                    functionName: 'getKey',
                    result: {
                      expiry: 0n,
                      enforceLimits: false,
                      isRevoked: false,
                      keyId: '0x0000000000000000000000000000000000000000',
                      signatureType: 0,
                    },
                  })
                if (decoded.functionName === 'isKeyAuthorizationWitnessBurned')
                  return encodeFunctionResult({
                    abi: Abis.accountKeychain,
                    functionName: 'isKeyAuthorizationWitnessBurned',
                    result: false,
                  })
              }
              throw new Error(`unexpected eth_call target: ${to}`)
            }
            const to = callReq.to ?? callReq.calls?.[0]?.to
            const data = (callReq.data ?? callReq.calls?.[0]?.data)!
            if (!to && data.startsWith(deploylessCallViaBytecodeBytecode)) {
              const [, aggregateCalldata] = decodeAbiParameters(
                [{ type: 'bytes' }, { type: 'bytes' }],
                `0x${data.slice(deploylessCallViaBytecodeBytecode.length)}` as Hex.Hex,
              )
              const { args } = decodeFunctionData({
                abi: multicall3Abi,
                data: aggregateCalldata,
              })
              const calls = args[0] as readonly {
                target: Hex.Hex
                callData: Hex.Hex
              }[]
              return encodeFunctionResult({
                abi: multicall3Abi,
                functionName: 'aggregate3',
                result: calls.map((call) => ({
                  success: true,
                  returnData: handleCall(call.target, call.callData),
                })),
              })
            }
            if (to) return handleCall(to, data)
          }
          throw new Error(`unexpected rpc method: ${method}`)
        },
      }),
    })

    const relay = Relay.create({
      client: mockClient,
      resolveTokens: () => [Addresses.pathUsd],
      plugins: [
        Relay.feePayer({
          account: feePayerAccount,
          feeToken: Addresses.pathUsd,
        }),
      ],
    })

    const validBefore = Math.floor(Date.now() / 1000) + 300

    // 1. Direct SLH-DSA-128s sponsored tx
    const directSigned = await slh128Owner.signTransaction({
      ...baseTx,
      chainId: tempoModerato.id,
      feePayer: true,
      validBefore,
    } as never)
    const directSponsored = (await relay.request({
      method: 'eth_signRawTransaction',
      params: [directSigned],
    })) as `0x76${string}`
    expect(Transaction.deserialize(directSponsored).from?.toLowerCase()).toBe(
      slh128Owner.address.toLowerCase(),
    )

    // 2. SLH-DSA-128s Keychain V2 access key with same-tx SLH-DSA-128s keyAuthorization
    const accessKeySk = SlhDsaSha2_128s.fromSeed(
      '0x909192939495969798999a9b9c9d9e9fa0a1a2a3a4a5a6a7a8a9aaabacadaeaf',
    )
    const accessKeyPk = SlhDsaSha2_128s.getPublicKey({
      privateKey: accessKeySk,
    })
    const keyAuth = await slh128Owner.signKeyAuthorization(
      { publicKey: accessKeyPk, type: 'slhDsa128' },
      { chainId: BigInt(tempoModerato.id) },
    )
    const accessKey = Account.fromSlhDsa128(accessKeySk, {
      access: slh128Owner.address,
    })
    const accessSigned = await accessKey.signTransaction({
      ...baseTx,
      chainId: tempoModerato.id,
      feePayer: true,
      keyAuthorization: keyAuth,
      validBefore,
    } as never)
    const accessSponsored = (await relay.request({
      method: 'eth_signRawTransaction',
      params: [accessSigned],
    })) as `0x76${string}`
    expect(Transaction.deserialize(accessSponsored).from?.toLowerCase()).toBe(
      slh128Owner.address.toLowerCase(),
    )

    // 3. ConfigV1 configurable account with secp256k1 + slhDsa128 owners
    const cfg128 = Account.fromConfig({
      format: 1,
      owners: [secpOwner, slh128Owner],
      threshold: 2,
    })
    const cfgSigned = await cfg128.signTransaction({
      ...baseTx,
      chainId: tempoModerato.id,
      feePayer: true,
      from: cfg128.address,
      validBefore,
    } as never)
    const cfgSponsored = (await relay.request({
      method: 'eth_signRawTransaction',
      params: [cfgSigned],
    })) as `0x76${string}`
    expect(Transaction.deserialize(cfgSponsored).from?.toLowerCase()).toBe(
      cfg128.address.toLowerCase(),
    )
  }, 180_000)

  test('Relay.accounts verifies SLH-DSA approvals and caches updateConfigV1 & upgradeAccountV1 configs', async () => {
    const store = Store.memory()
    const cfg128 = Account.fromConfig({
      format: 1,
      owners: [secpOwner, slh128Owner],
      threshold: 2,
    })
    const nextOwners = [
      { owner: slh256Owner.ownerId as `0x${string}`, weight: 1 },
    ]
    const expectedUpdatedConfig = AccountConfig.update(cfg128.config, {
      format: 1,
      owners: nextOwners,
      threshold: 1,
    })
    const expectedUpgradedConfig = AccountConfig.fromUpgrade(
      secpOwner.address,
      {
        format: 1,
        owners: nextOwners,
        threshold: 1,
      },
    )

    const commitments = new Map<string, Hex.Hex>([
      [
        cfg128.address.toLowerCase(),
        '0x0000000000000000000000000000000000000000000000000000000000000000',
      ],
    ])

    const mockClient = createClient({
      chain: tempoModerato,
      transport: custom({
        async request({ method, params }) {
          if (method === 'eth_chainId') return toHex(tempoModerato.id)
          if (method === 'eth_blockNumber') return '0x1'
          if (method === 'eth_sendRawTransaction') return testHash
          if (method === 'eth_call') {
            const [callReq] = params as [
              {
                to?: Hex.Hex
                data?: Hex.Hex
                calls?: readonly { to?: Hex.Hex; data?: Hex.Hex }[]
              },
            ]
            const to = (callReq.to ?? callReq.calls?.[0]?.to)!
            const data = (callReq.data ?? callReq.calls?.[0]?.data)!
            if (
              to.toLowerCase() === Addresses.configurableAccount.toLowerCase()
            ) {
              const decoded = decodeFunctionData({
                abi: Abis.configurableAccount,
                data,
              })
              if (decoded.functionName === 'getConfigCommitment') {
                const [addr] = decoded.args
                return encodeFunctionResult({
                  abi: Abis.configurableAccount,
                  functionName: 'getConfigCommitment',
                  result:
                    commitments.get(addr.toLowerCase()) ??
                    '0x0000000000000000000000000000000000000000000000000000000000000000',
                })
              }
            }
          }
          throw new Error(`unexpected rpc method: ${method}`)
        },
      }),
    })

    const relay = Relay.create({
      client: mockClient,
      plugins: [Relay.accounts({ store })],
    })

    // 1. Submit updateConfigV1 signed by secp256k1 + slhDsa128 owners via Relay.accounts
    const updateCall = Actions.accounts.updateConfig.call({
      currentConfig: cfg128.config,
      nextConfig: {
        format: 1,
        owners: nextOwners,
        threshold: 1,
      },
    })
    const updateTx = await cfg128.signTransaction({
      ...baseTx,
      calls: [
        {
          data: encodeFunctionData({
            abi: updateCall.abi,
            args: updateCall.args,
            functionName: updateCall.functionName,
          }),
          to: updateCall.to,
        },
      ],
      chainId: tempoModerato.id,
      from: cfg128.address,
    } as never)

    await relay.request({
      method: 'eth_sendRawTransaction',
      params: [updateTx],
    })

    // Simulate on-chain commitment advancing to expectedUpdatedConfig
    commitments.set(
      cfg128.address.toLowerCase(),
      AccountConfig.getCommitment(expectedUpdatedConfig),
    )
    const cachedUpdated = (await relay.request({
      method: 'account_getConfig',
      params: [{ address: cfg128.address }],
    })) as AccountConfig.Rpc
    expect(AccountConfig.fromRpc(cachedUpdated)).toEqual(expectedUpdatedConfig)

    // 2. Submit upgradeAccountV1 signed by EOA root via Relay.accounts
    const upgradeCall = Actions.accounts.upgrade.call({
      format: 1,
      owners: nextOwners,
      threshold: 1,
    })
    const upgradeTx = await secpOwner.signTransaction({
      ...baseTx,
      calls: [
        {
          data: encodeFunctionData({
            abi: upgradeCall.abi,
            args: upgradeCall.args,
            functionName: upgradeCall.functionName,
          }),
          to: upgradeCall.to,
        },
      ],
      chainId: tempoModerato.id,
    } as never)

    await relay.request({
      method: 'eth_sendRawTransaction',
      params: [upgradeTx],
    })

    commitments.set(
      secpOwner.address.toLowerCase(),
      AccountConfig.getCommitment(expectedUpgradedConfig),
    )
    const cachedUpgraded = (await relay.request({
      method: 'account_getConfig',
      params: [{ address: secpOwner.address }],
    })) as AccountConfig.Rpc
    expect(AccountConfig.fromRpc(cachedUpgraded)).toEqual(
      expectedUpgradedConfig,
    )
  }, 180_000)
})

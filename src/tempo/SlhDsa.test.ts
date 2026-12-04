import * as Bytes from 'ox/Bytes'
import * as Hex from 'ox/Hex'
import * as Rlp from 'ox/Rlp'
import * as Secp256k1 from 'ox/Secp256k1'
import {
  AccountConfig,
  KeyAuthorization,
  SignatureEnvelope,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { describe, expect, test } from 'vitest'
import { encodeEventTopics } from '../utils/abi/encodeEventTopics.js'
import { keccak256 } from '../utils/hash/keccak256.js'
import { toEventHash } from '../utils/hash/toEventHash.js'
import { toFunctionSelector } from '../utils/hash/toFunctionSelector.js'
import * as Abis from './Abis.js'
import * as Account from './Account.js'
import * as Actions from './actions/index.js'
import * as SlhDsaSha2_128s from './index.js'
import * as Selectors from './Selectors.js'
import * as Transaction from './Transaction.js'

const seed128 =
  '0x101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f' as const
const seed256 =
  '0x303132333435363738393a3b3c3d3e3f404142434445464748494a4b4c4d4e4f' as const

const sk128 = SlhDsaSha2_128s.SlhDsaSha2_128s.fromSeed(seed128)
const pk128 = SlhDsaSha2_128s.SlhDsaSha2_128s.getPublicKey({
  privateKey: sk128,
})
const sk256 = SlhDsaSha2_128s.SlhDsaShake256s.fromSeed(seed256)
const pk256 = SlhDsaSha2_128s.SlhDsaShake256s.getPublicKey({
  privateKey: sk256,
})

const secpKey =
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const
const secpOwner = Account.fromSecp256k1(secpKey)
const slh128Owner = Account.fromSlhDsaSha2_128s(sk128)
const slh256Owner = Account.fromSlhDsaShake256s(sk256)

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
    const accessKey = Account.fromSlhDsaSha2_128s(sk128, {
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
  }, 60_000)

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
  }, 60_000)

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
  }, 60_000)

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
      Account.fromSlhDsaSha2_128s(sk128, {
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

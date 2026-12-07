import type * as Hex from 'ox/Hex'
import {
  AccountConfig,
  type AccountOperation,
  KeyAuthorization,
  SignatureEnvelope,
  SignaturePreAuthorized,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { keccak256, toHex } from 'viem'
import { generatePrivateKey } from 'viem/accounts'
import {
  estimateGas,
  getBlock,
  prepareTransactionRequest,
  verifyHash,
} from 'viem/actions'
import {
  Account,
  Actions,
  Relay,
  SlhDsaShake128s,
  Store,
  Transaction,
} from 'viem/tempo'
import { describe, expect, test } from 'vitest'
import * as Tempo from '~test/tempo/config.js'

const seed128 =
  '0x101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f' as const

const sk128 = SlhDsaShake128s.fromSeed(seed128)
const pk128 = SlhDsaShake128s.getPublicKey({
  privateKey: sk128,
})

const secpKey =
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const
const secpOwner = Account.fromSecp256k1(secpKey)
const slh128Owner = Account.fromSlhDsa128(sk128)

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

describe('fromSlhDsa128 with a signer', () => {
  test('signs like the private key and owns no key lifetime', async () => {
    const signer = SlhDsaShake128s.createSigner({ seed: seed128 })
    try {
      const account = Account.fromSlhDsa128(signer)
      expect(account.address).toBe(slh128Owner.address)
      expect(account.publicKey).toBe(slh128Owner.publicKey)

      expect(await account.sign({ hash: testHash })).toBe(
        await slh128Owner.sign({ hash: testHash }),
      )
      expect(await account.signTransaction(baseTx)).toBe(
        await slh128Owner.signTransaction(baseTx),
      )

      const signerFromKey = SlhDsaShake128s.createSigner({ privateKey: sk128 })
      try {
        expect(
          await Account.fromSlhDsa128(signerFromKey).signMessage({
            message: 'hello',
          }),
        ).toBe(await slh128Owner.signMessage({ message: 'hello' }))
      } finally {
        signerFromKey.close()
      }
    } finally {
      signer.close()
    }

    await expect(
      Account.fromSlhDsa128(signer).sign({ hash: testHash }),
    ).rejects.toThrow('Signer is closed.')
  }, 300_000)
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
  }, 300_000)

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
  }, 300_000)

  test('Role 9: mixed classical + 0x06 configV0 message signing & serialize round-trip', async () => {
    const configurable = Account.fromConfig({
      owners: [secpOwner, slh128Owner],
      threshold: 2,
    })
    expect(configurable.config.owners).toHaveLength(2)

    const roundTripped = Account.deserialize(Account.serialize(configurable))
    expect(roundTripped.address).toBe(configurable.address)

    // Role 9: configurableMessage
    const cfgMsgHex = await configurable.sign({ hash: testHash })
    const cfgMsgEnv = SignatureEnvelope.deserialize(cfgMsgHex)
    expect(cfgMsgEnv.type).toBe('configurable')
    if (cfgMsgEnv.type !== 'configurable')
      throw new Error('expected configurable')
    expect(cfgMsgEnv.signatures).toHaveLength(2)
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
      }
    }
  }, 180_000)

  test('Role 2, 4, 6, 11: configV0 tx, keyAuthorization, and delegate access key', async () => {
    // Role 2: configurableTx
    const cfg128 = Account.fromConfig({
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

    // Role 4 & 11: configurable delegate access key (Keychain V2 wrapping configV0)
    const delegateAccessKey = Account.fromConfig(
      { owners: [secpOwner, slh128Owner], threshold: 2 },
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
  }, 300_000)

  test('enforces TIP-1190 context confinement rules', async () => {
    await expect(
      slh128Owner.signAuthorization({
        address: '0x1111111111111111111111111111111111111111',
        chainId: 42429,
        nonce: 0,
      }),
    ).rejects.toThrow('tempo_authorization_list')

    const slh128AccessKey = Account.fromSlhDsa128(sk128, {
      access: secpOwner.address,
    })
    const voucherParams = {
      chainId: 42429,
      channel: testHash,
      cumulativeAmount: 1n,
    }
    const client = Tempo.getClient({ chain: Tempo.chain })

    for (const account of [slh128Owner, slh128AccessKey]) {
      await expect(account.signVoucher(voucherParams)).rejects.toThrow(
        'vouchers',
      )
      await expect(Account.signVoucher(account, voucherParams)).rejects.toThrow(
        'vouchers',
      )
      await expect(
        Actions.channel.signVoucher(client, {
          ...voucherParams,
          account,
        }),
      ).rejects.toThrow('vouchers')
    }

    expect(() =>
      Account.fromSlhDsa128(sk128, {
        access: secpOwner.address,
        internal_version: 'v1',
      }),
    ).toThrow('keychain V2')
  })
})

describe.skipIf(!Tempo.configurableAccounts)(
  'TIP-1190 chainConfig, preAuthorized, and Relay integration',
  () => {
    const caller = Tempo.getClient({ chain: Tempo.chain })

    test('chainConfig.prepareTransactionRequest budgets local and external SLH-DSA owners', async () => {
      const configurable = Account.fromConfig({
        owners: [secpOwner, slh128Owner],
        threshold: 2,
      })

      // 1. Local preparation derives simulation with matched SLH-DSA keyTypes
      const prepared = await prepareTransactionRequest(caller, {
        account: configurable,
        parameters: ['chainId'],
      })
      expect(prepared.accountSimulation).toBeDefined()
      expect(
        prepared.accountSimulation!.approvals.map((a) => a.keyType).sort(),
      ).toEqual(['secp256k1', 'slhDsa128'])

      // 2. External owners budget conservative bounds and carry approver metadata
      const externalConfig = Account.fromConfig({
        owners: [secpOwner.address, slh128Owner.address],
        threshold: 2,
      })
      const preparedExternal = await prepareTransactionRequest(caller, {
        account: externalConfig,
        parameters: ['chainId'],
      })
      expect(
        preparedExternal
          .accountSimulation!.approvals.map((a) => a.keyType)
          .sort(),
      ).toEqual(['webAuthn', 'webAuthn'])

      const preparedWithApprover = await prepareTransactionRequest(caller, {
        account: externalConfig,
        owner: secpOwner,
        parameters: ['chainId'],
      })
      expect(
        preparedWithApprover
          .accountSimulation!.approvals.map((a) => a.keyType)
          .sort(),
      ).toEqual(['secp256k1', 'webAuthn'])
    }, 180_000)

    test('verifyHash verifies pre-authorized SLH-DSA-128s access-key signatures', async () => {
      const accessKeySk = SlhDsaShake128s.fromSeed(
        '0x909192939495969798999a9b9c9d9e9fa0a1a2a3a4a5a6a7a8a9aaabacadaeaf',
      )
      const accessKeyPk = SlhDsaShake128s.getPublicKey({
        privateKey: accessKeySk,
      })

      // 1. Direct SLH-DSA-128s root authorizing an SLH-DSA-128s access key
      const keyAuth = await slh128Owner.signKeyAuthorization(
        { publicKey: accessKeyPk, type: 'slhDsa128' },
        { chainId: BigInt(Tempo.chain.id) },
      )
      const accessKey = Account.fromSlhDsa128(accessKeySk, {
        access: slh128Owner.address,
        keyAuthorization: keyAuth,
      })
      const preAuthSig = await accessKey.sign({ hash: testHash })
      expect(SignaturePreAuthorized.validate(preAuthSig)).toBe(true)
      expect(
        await verifyHash(caller, {
          address: slh128Owner.address,
          hash: testHash,
          mode: 'allowAccessKey',
          signature: preAuthSig,
        }),
      ).toBe(true)

      // 2. Configurable root (secp256k1 + slhDsa128) authorizing an SLH-DSA-128s access key
      const cfg128 = Account.fromConfig({
        owners: [secpOwner, slh128Owner],
        threshold: 2,
      })
      const cfgKeyAuth = await Account.signKeyAuthorization(cfg128, {
        chainId: BigInt(Tempo.chain.id),
        configurable: { config: cfg128.config },
        key: { publicKey: accessKeyPk, type: 'slhDsa128' },
      })
      const cfgAccessKey = Account.fromSlhDsa128(accessKeySk, {
        access: cfg128.address,
        keyAuthorization: cfgKeyAuth,
      })
      const cfgPreAuthSig = await cfgAccessKey.sign({ hash: testHash })
      expect(
        await verifyHash(caller, {
          address: cfg128.address,
          hash: testHash,
          mode: 'allowAccessKey',
          signature: cfgPreAuthSig,
        }),
      ).toBe(true)
    }, 180_000)

    test.skipIf(!Tempo.slhDsa)(
      'estimateGas succeeds for standalone SLH-DSA-128s sender',
      async () => {
        const slhClient = Tempo.getClient({ account: slh128Owner })
        const gas = await estimateGas(slhClient, {
          to: '0x0000000000000000000000000000000000000000',
        })
        expect(gas).toBeGreaterThan(0n)
      },
    )

    test.skipIf(!Tempo.slhDsa)(
      'verifyHash verifies on-chain authorized configurable SLH-DSA delegate signatures',
      async () => {
        // On-chain authorized configurable delegate with SLH-DSA-128s owner
        const parent = Account.fromSecp256k1(generatePrivateKey())
        await Actions.token.transferSync(caller, {
          account: Tempo.accounts[0]!,
          amount: { formatted: '100' },
          to: parent.address,
          token: Tempo.feeToken,
        })
        const delegate = Account.fromConfig(
          {
            owners: [secpOwner, slh128Owner],
            threshold: 2,
          },
          { access: parent.address },
        )
        await Actions.accessKey.authorizeSync(caller, {
          account: parent,
          accessKey: delegate,
          feeToken: Tempo.feeToken,
        })
        const delegateSig = await delegate.sign({ hash: testHash })
        expect(
          await verifyHash(caller, {
            address: parent.address,
            hash: testHash,
            mode: 'allowAccessKey',
            signature: delegateSig,
          }),
        ).toBe(true)
        expect(
          await verifyHash(caller, {
            address: parent.address,
            hash: keccak256('0xdeadbeef'),
            mode: 'allowAccessKey',
            signature: delegateSig,
          }),
        ).toBe(false)

        // An SLH-DSA owner approval for another message does not reach the quorum.
        const swapSlhDsaApproval = (signature: Hex.Hex, from: Hex.Hex) => {
          const envelope = SignatureEnvelope.deserialize(signature)
          const other = SignatureEnvelope.deserialize(from)
          if (
            envelope.type !== 'keychain' ||
            envelope.inner.type !== 'configurable' ||
            other.type !== 'keychain' ||
            other.inner.type !== 'configurable'
          )
            throw new Error('expected a configurable keychain signature')
          const approval = other.inner.signatures.find(
            (s) => s.type === 'slhDsa128',
          )!
          return SignatureEnvelope.serialize({
            ...envelope,
            inner: {
              ...envelope.inner,
              signatures: envelope.inner.signatures.map((s) =>
                s.type === 'slhDsa128' ? approval : s,
              ),
            },
          })
        }
        const otherSig = await delegate.sign({ hash: keccak256('0xdeadbeef') })
        expect(
          await verifyHash(caller, {
            address: parent.address,
            hash: testHash,
            mode: 'allowAccessKey',
            signature: swapSlhDsaApproval(delegateSig, otherSig),
          }),
        ).toBe(false)
      },
      180_000,
    )

    test('Relay.feePayer verifies SLH-DSA-128s direct, access-key, and configurable transactions', async () => {
      const relay = Relay.create({
        client: caller,
        plugins: [
          Relay.feePayer({
            account: Tempo.accounts[0]!,
            feeToken: Tempo.feeToken,
          }),
        ],
      })

      const validBefore = Number((await getBlock(caller)).timestamp) + 300

      // 1. Direct SLH-DSA-128s sponsored tx
      const directSigned = await slh128Owner.signTransaction({
        ...baseTx,
        chainId: Tempo.chain.id,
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
      const accessKeySk = SlhDsaShake128s.fromSeed(
        '0x909192939495969798999a9b9c9d9e9fa0a1a2a3a4a5a6a7a8a9aaabacadaeaf',
      )
      const accessKeyPk = SlhDsaShake128s.getPublicKey({
        privateKey: accessKeySk,
      })
      const keyAuth = await slh128Owner.signKeyAuthorization(
        { publicKey: accessKeyPk, type: 'slhDsa128' },
        { chainId: BigInt(Tempo.chain.id) },
      )
      const accessKey = Account.fromSlhDsa128(accessKeySk, {
        access: slh128Owner.address,
      })
      const accessSigned = await accessKey.signTransaction({
        ...baseTx,
        chainId: Tempo.chain.id,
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

      // 3. Configurable account with secp256k1 + slhDsa128 owners
      const cfg128 = Account.fromConfig({
        owners: [secpOwner, slh128Owner],
        threshold: 2,
      })
      const cfgSigned = await cfg128.signTransaction({
        ...baseTx,
        chainId: Tempo.chain.id,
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

    test('Relay.accounts verifies and stores partial SLH-DSA configurable operations', async () => {
      const store = Store.memory()
      const relay = Relay.create({
        client: caller,
        plugins: [Relay.accounts({ store })],
      })
      const partialSlh128 = Account.fromConfig({
        owners: [secpOwner.address, slh128Owner],
        salt: toHex(0x119001, { size: 32 }),
        threshold: 2,
      })
      const partialUnsigned = {
        ...baseTx,
        chainId: Tempo.chain.id,
        from: partialSlh128.address,
      }
      const partialPresign = await Transaction.serialize(
        partialUnsigned as never,
      )
      const slhApproval = SignatureEnvelope.from({
        publicKey: pk128,
        signature: SlhDsaShake128s.sign({
          ...SignatureEnvelope.getSlhDsaSignPayload({
            account: partialSlh128.address,
            role: 'configurableTx',
            transaction: partialPresign,
            version: partialSlh128.config!.version,
          }),
          prehash: 'shake256',
          privateKey: sk128,
        }),
        type: 'slhDsa128',
      })
      const partialTx = await Transaction.serialize(
        partialUnsigned as never,
        SignatureEnvelope.from({
          account: partialSlh128.address,
          config: partialSlh128.config,
          signatures: [slhApproval],
        }) as never,
      )

      const opHash = (await relay.request({
        method: 'eth_sendRawTransaction',
        params: [partialTx],
      })) as Hex.Hex

      const op = (await relay.request({
        method: 'account_getOperation',
        params: [opHash],
      })) as AccountOperation.Rpc
      expect(op.status).toBe('pending')
      expect(Number(op.weight)).toBe(1)
      expect(op.signatureCount).toBe(1)
      expect(Number(op.threshold)).toBe(2)
    }, 600_000)
  },
)

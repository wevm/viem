import type * as Hex from 'ox/Hex'
import {
  type AccountOperation,
  SignatureEnvelope,
  SignaturePreAuthorized,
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

describe('TIP-1190 chainConfig, preAuthorized, and Relay integration', () => {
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
    const partialPresign = await Transaction.serialize(partialUnsigned as never)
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
})

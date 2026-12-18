import * as Hash from 'ox/Hash'
import * as Hex from 'ox/Hex'
import {
  AccountConfig,
  AuthorizationTempo,
  Channel,
  KeyAuthorization,
  SignatureEnvelope,
  SignaturePreAuthorized,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { keccak256 } from 'viem'
import { generatePrivateKey } from 'viem/accounts'
import { prepareTransactionRequest, verifyHash } from 'viem/actions'
import { Account, Actions, MlDsa65 } from 'viem/tempo'
import { describe, expect, test } from 'vitest'
import * as Tempo from '~test/tempo/config.js'

const seed =
  '0x0707070707070707070707070707070707070707070707070707070707070707' as const
const accessKeySeed =
  '0x0808080808080808080808080808080808080808080808080808080808080808' as const

const secpKey =
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const
const secpOwner = Account.fromSecp256k1(secpKey)
const mlDsaOwner = Account.fromMlDsa65(seed)
const accessKeyPublicKey = MlDsa65.getPublicKey({ privateKey: accessKeySeed })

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

// TIP-1193: a 0x0a signature signs the same 32-byte digest a classical signature signs in its role.
function verifyMlDsa(
  signature: SignatureEnvelope.SignatureEnvelope,
  payload: Hex.Hex,
) {
  return SignatureEnvelope.verify(signature, {
    address: mlDsaOwner.address,
    payload,
  })
}

function keychainDigest(hash: Hex.Hex, userAddress: Hex.Hex) {
  return Hash.keccak256(Hex.concat('0x04', hash, userAddress))
}

test('signs a standalone 0x0a transaction as ox encodes it', async () => {
  const sign = (payload: Hex.Hex) =>
    SignatureEnvelope.from({
      publicKey: mlDsaOwner.publicKey,
      signature: MlDsa65.sign({ payload, privateKey: seed }),
      type: 'mlDsa65',
    })
  expect(mlDsaOwner.address.toLowerCase()).toBe(
    SignatureEnvelope.deriveMlDsa65Address(mlDsaOwner.publicKey),
  )

  const keyAuthorization = await mlDsaOwner.signKeyAuthorization(
    { publicKey: accessKeyPublicKey, type: 'mlDsa65' },
    { chainId: 42431n },
  )
  const expectedKeyAuthorization = KeyAuthorization.from({
    address: SignatureEnvelope.deriveMlDsa65Address(accessKeyPublicKey),
    chainId: 42431n,
    type: 'mlDsa65',
  })
  expect(KeyAuthorization.serialize(keyAuthorization)).toBe(
    KeyAuthorization.serialize(
      KeyAuthorization.from(expectedKeyAuthorization, {
        signature: sign(
          KeyAuthorization.getSignPayload(expectedKeyAuthorization),
        ),
      }),
    ),
  )

  const authorization = AuthorizationTempo.from({
    address: '0x4444444444444444444444444444444444444444',
    chainId: 42431,
    nonce: 0n,
  })
  const signedAuthorization = AuthorizationTempo.from(authorization, {
    signature: SignatureEnvelope.from(
      await mlDsaOwner.sign({
        hash: AuthorizationTempo.getSignPayload(authorization),
      }),
    ),
  })
  const tx = {
    calls: [
      {
        data: '0xdeadbeef',
        to: '0x4242424242424242424242424242424242424242',
        value: 1n,
      },
    ],
    chainId: 42431,
    gas: 1_000_000n,
    maxFeePerGas: 20_000_000_000n,
    maxPriorityFeePerGas: 1_000_000_000n,
  } as const
  const serialized = await mlDsaOwner.signTransaction({
    ...tx,
    authorizationList: [signedAuthorization],
    keyAuthorization,
    nonce: 3,
    type: 'tempo',
  } as never)

  const unsigned = TxEnvelopeTempo.from({
    ...tx,
    authorizationList: [signedAuthorization],
    keyAuthorization,
    nonce: 3n,
  })
  expect(serialized).toBe(
    TxEnvelopeTempo.serialize(
      TxEnvelopeTempo.from(unsigned, {
        signature: sign(TxEnvelopeTempo.getSignPayload(unsigned)),
      }),
    ),
  )
})

describe('TIP-1193 ML-DSA accounts sign each role digest', () => {
  test('standalone 0x0a tx, keyAuthorization, and message signing', async () => {
    const message = SignatureEnvelope.deserialize(
      await mlDsaOwner.sign({ hash: testHash }),
    )
    expect(message.type).toBe('mlDsa65')
    expect(verifyMlDsa(message, testHash)).toBe(true)
    // Signing a further hash of the digest does not verify.
    expect(verifyMlDsa(message, Hash.keccak256(testHash))).toBe(false)

    const tx = TxEnvelopeTempo.deserialize(
      (await mlDsaOwner.signTransaction(baseTx)) as never,
    )
    expect(tx.signature?.type).toBe('mlDsa65')
    expect(verifyMlDsa(tx.signature!, TxEnvelopeTempo.getSignPayload(tx))).toBe(
      true,
    )

    const keyAuthorization = await mlDsaOwner.signKeyAuthorization(
      { publicKey: mlDsaOwner.publicKey, type: 'mlDsa65' },
      { chainId: 42429n },
    )
    expect(keyAuthorization.address).toBe(mlDsaOwner.address.toLowerCase())
    expect(keyAuthorization.type).toBe('mlDsa65')
    expect(
      verifyMlDsa(
        keyAuthorization.signature,
        KeyAuthorization.getSignPayload(keyAuthorization),
      ),
    ).toBe(true)
  })

  test('Keychain V2 direct 0x0a access key tx & message signing', async () => {
    const accessKey = Account.fromMlDsa65(seed, { access: secpOwner.address })
    expect([
      accessKey.address,
      accessKey.accessKeyAddress,
      accessKey.keyType,
    ]).toEqual([secpOwner.address, mlDsaOwner.address.toLowerCase(), 'mlDsa65'])

    const message = SignatureEnvelope.deserialize(
      await accessKey.sign({ hash: testHash }),
    )
    if (message.type !== 'keychain') throw new Error('expected keychain')
    expect(message.version).toBe('v2')
    expect(message.inner.type).toBe('mlDsa65')
    expect(
      verifyMlDsa(message.inner, keychainDigest(testHash, secpOwner.address)),
    ).toBe(true)

    const tx = TxEnvelopeTempo.deserialize(
      (await accessKey.signTransaction(baseTx)) as never,
    )
    if (tx.signature?.type !== 'keychain') throw new Error('expected keychain')
    expect(
      verifyMlDsa(
        tx.signature.inner,
        keychainDigest(TxEnvelopeTempo.getSignPayload(tx), secpOwner.address),
      ),
    ).toBe(true)

    expect(() =>
      Account.fromMlDsa65(seed, {
        access: secpOwner.address,
        internal_version: 'v1',
      }),
    ).toThrow('keychain V2')
  })

  test('mixed classical + 0x0a configV0 approvals sign one digest', async () => {
    const configurable = Account.fromConfig({
      owners: [secpOwner, mlDsaOwner],
      threshold: 2,
    })

    const digest = (payload: Hex.Hex, account = configurable.address) =>
      AccountConfig.getSignPayload({
        account,
        config: configurable.config,
        payload,
      })
    const verifyAll = (
      envelope: SignatureEnvelope.SignatureEnvelope,
      payload: Hex.Hex,
    ) => {
      const inner = envelope.type === 'keychain' ? envelope.inner : envelope
      if (inner.type !== 'configurable')
        throw new Error('expected configurable')
      return inner.signatures.map((approval) => [
        approval.type,
        SignatureEnvelope.verify(approval, {
          address:
            approval.type === 'mlDsa65'
              ? mlDsaOwner.address
              : secpOwner.address,
          payload,
        }),
      ])
    }
    // Approvals sort by owner address.
    const expected = [
      ['mlDsa65', true],
      ['secp256k1', true],
    ]

    const message = SignatureEnvelope.deserialize(
      await configurable.sign({ hash: testHash }),
    )
    expect(verifyAll(message, digest(testHash))).toEqual(expected)

    const tx = TxEnvelopeTempo.deserialize(
      (await configurable.signTransaction({
        ...baseTx,
        from: configurable.address,
      } as never)) as never,
    )
    expect(
      verifyAll(tx.signature!, digest(TxEnvelopeTempo.getSignPayload(tx))),
    ).toEqual(expected)

    const keyAuthorization = await Account.signKeyAuthorization(configurable, {
      chainId: 42429n,
      configurable: { config: configurable.config },
      key: { publicKey: mlDsaOwner.publicKey, type: 'mlDsa65' },
    })
    expect(
      verifyAll(
        keyAuthorization.signature,
        digest(KeyAuthorization.getSignPayload(keyAuthorization)),
      ),
    ).toEqual(expected)

    const delegate = Account.fromConfig(
      { owners: [secpOwner, mlDsaOwner], threshold: 2 },
      { access: secpOwner.address },
    )
    const delegateMessage = SignatureEnvelope.deserialize(
      await delegate.sign({ hash: testHash }),
    )
    expect(
      verifyAll(
        delegateMessage,
        digest(
          keychainDigest(testHash, secpOwner.address),
          delegate.accessKeyAddress,
        ),
      ),
    ).toEqual(expected)
  })

  test('signs payment-channel vouchers over the voucher digest', async () => {
    const voucher = {
      chainId: 42429,
      channel: testHash,
      cumulativeAmount: 1n,
    }
    const signature = await Account.signVoucher(mlDsaOwner, voucher)
    expect(signature).toBe(await mlDsaOwner.signVoucher(voucher))
    expect(
      verifyMlDsa(
        SignatureEnvelope.deserialize(signature),
        Channel.getVoucherSignPayload({
          chainId: voucher.chainId,
          channelId: voucher.channel,
          cumulativeAmount: voucher.cumulativeAmount,
        }),
      ),
    ).toBe(true)
  })
})

describe('TIP-1193 chainConfig and preAuthorized integration', () => {
  const caller = Tempo.getClient({ chain: Tempo.chain })

  test('chainConfig.prepareTransactionRequest budgets local ML-DSA owners', async () => {
    const configurable = Account.fromConfig({
      owners: [secpOwner, mlDsaOwner],
      threshold: 2,
    })

    const prepared = await prepareTransactionRequest(caller, {
      account: configurable,
      parameters: ['chainId'],
    })
    expect(
      prepared.accountSimulation!.approvals.map((a) => a.keyType).sort(),
    ).toEqual(['mlDsa65', 'secp256k1'])
  })

  test.skipIf(!Tempo.mlDsa)(
    'verifyHash verifies pre-authorized ML-DSA-65 access-key signatures',
    async () => {
      // 1. Direct ML-DSA-65 root authorizing an ML-DSA-65 access key
      const keyAuthorization = await mlDsaOwner.signKeyAuthorization(
        { publicKey: accessKeyPublicKey, type: 'mlDsa65' },
        { chainId: BigInt(Tempo.chain.id) },
      )
      const accessKey = Account.fromMlDsa65(accessKeySeed, {
        access: mlDsaOwner.address,
        keyAuthorization,
      })
      const signature = await accessKey.sign({ hash: testHash })
      expect(SignaturePreAuthorized.validate(signature)).toBe(true)
      expect(
        await verifyHash(caller, {
          address: mlDsaOwner.address,
          hash: testHash,
          mode: 'allowAccessKey',
          signature,
        }),
      ).toBe(true)
      expect(
        await verifyHash(caller, {
          address: mlDsaOwner.address,
          hash: keccak256(testHash),
          mode: 'allowAccessKey',
          signature,
        }),
      ).toBe(false)

      // 2. Configurable root (secp256k1 + mlDsa65) authorizing an ML-DSA-65 access key
      const configurable = Account.fromConfig({
        owners: [secpOwner, mlDsaOwner],
        threshold: 2,
      })
      const configurableKeyAuthorization = await Account.signKeyAuthorization(
        configurable,
        {
          chainId: BigInt(Tempo.chain.id),
          configurable: { config: configurable.config },
          key: { publicKey: accessKeyPublicKey, type: 'mlDsa65' },
        },
      )
      const configurableAccessKey = Account.fromMlDsa65(accessKeySeed, {
        access: configurable.address,
        keyAuthorization: configurableKeyAuthorization,
      })
      expect(
        await verifyHash(caller, {
          address: configurable.address,
          hash: testHash,
          mode: 'allowAccessKey',
          signature: await configurableAccessKey.sign({ hash: testHash }),
        }),
      ).toBe(true)
    },
  )

  test.skipIf(!Tempo.mlDsa)(
    'verifyHash checks on-chain authorized configurable ML-DSA delegate approvals',
    async () => {
      const parent = Account.fromSecp256k1(generatePrivateKey())
      await Actions.token.transferSync(caller, {
        account: Tempo.accounts[0]!,
        amount: { formatted: '100' },
        to: parent.address,
        token: Tempo.feeToken,
      })
      const delegate = Account.fromConfig(
        { owners: [secpOwner, mlDsaOwner], threshold: 2 },
        { access: parent.address },
      )
      await Actions.accessKey.authorizeSync(caller, {
        account: parent,
        accessKey: delegate,
        feeToken: Tempo.feeToken,
      })

      // An ML-DSA owner approval for another message does not reach the quorum.
      const swapMlDsaApproval = (signature: Hex.Hex, from: Hex.Hex) => {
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
          (s) => s.type === 'mlDsa65',
        )!
        return SignatureEnvelope.serialize({
          ...envelope,
          inner: {
            ...envelope.inner,
            signatures: envelope.inner.signatures.map((s) =>
              s.type === 'mlDsa65' ? approval : s,
            ),
          },
        })
      }
      const signature = await delegate.sign({ hash: testHash })
      const other = await delegate.sign({ hash: keccak256('0xdeadbeef') })
      const verify = (signature: Hex.Hex) =>
        verifyHash(caller, {
          address: parent.address,
          hash: testHash,
          mode: 'allowAccessKey',
          signature,
        })
      expect([
        await verify(signature),
        await verify(swapMlDsaApproval(signature, other)),
      ]).toEqual([true, false])
    },
  )
})

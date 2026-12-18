import * as Hash from 'ox/Hash'
import * as Hex from 'ox/Hex'
import {
  AccountConfig,
  AuthorizationTempo,
  Channel,
  KeyAuthorization,
  SignatureEnvelope,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { Account, MlDsa65 } from 'viem/tempo'
import { describe, expect, test } from 'vitest'

// Keys of the Tempo node's deterministic `post_quantum_test_utils` signer (seeds `[7; 32]` and `[8; 32]`).
const seed =
  '0x0707070707070707070707070707070707070707070707070707070707070707' as const
const accessKeySeed =
  '0x0808080808080808080808080808080808080808080808080808080808080808' as const

const secpKey =
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' as const
const secpOwner = Account.fromSecp256k1(secpKey)
const mlDsaOwner = Account.fromMlDsa65(seed)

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

test('reproduces the Tempo node standalone 0x0a transaction', async () => {
  const accessKeyPublicKey = MlDsa65.getPublicKey({ privateKey: accessKeySeed })
  expect([
    mlDsaOwner.address,
    mlDsaOwner.keyType,
    SignatureEnvelope.deriveMlDsa65Address(accessKeyPublicKey),
  ]).toMatchInlineSnapshot(`
    [
      "0x495F51F350528de569de0D9bB769820441eED62A",
      "mlDsa65",
      "0xa7e313a970d49435f31f5a7e1d48e1843bd75f1f",
    ]
  `)

  const keyAuthorization = await mlDsaOwner.signKeyAuthorization(
    { publicKey: accessKeyPublicKey, type: 'mlDsa65' },
    { chainId: 42431n },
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
  const serialized = await mlDsaOwner.signTransaction({
    authorizationList: [signedAuthorization],
    calls: [
      {
        data: '0xdeadbeef',
        to: '0x4242424242424242424242424242424242424242',
        value: 1n,
      },
    ],
    chainId: 42431,
    gas: 1_000_000n,
    keyAuthorization,
    maxFeePerGas: 20_000_000_000n,
    maxPriorityFeePerGas: 1_000_000_000n,
    nonce: 3,
    type: 'tempo',
  } as never)

  // Transaction hash the node computed for its own signed transaction.
  expect(Hash.keccak256(serialized)).toMatchInlineSnapshot(
    `"0x40a2d6a2a78c5e35034aa470bd75211c31cdc4dbf2de051d11a7575c7e48ebbc"`,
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

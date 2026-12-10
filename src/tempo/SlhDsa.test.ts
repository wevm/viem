import * as Hash from 'ox/Hash'
import * as Hex from 'ox/Hex'
import {
  AccountConfig,
  Channel,
  KeyAuthorization,
  SignatureEnvelope,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { SlhDsaShake128s as WasmSlhDsaShake128s } from 'ox/wasm'
import { Account, SlhDsaShake128s } from 'viem/tempo'
import { beforeAll, describe, expect, test } from 'vitest'

// The WASM engine signs about 20x faster than the default and produces the
// same deterministic signatures, which keeps this file within the CI timeout.
beforeAll(() => WasmSlhDsaShake128s.install())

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

// TIP-1190: a 0x06 signature signs the same 32-byte digest a classical signature signs in its role.
function verifySlh(
  signature: SignatureEnvelope.SignatureEnvelope,
  payload: Hex.Hex,
) {
  return SignatureEnvelope.verify(signature, {
    address: slh128Owner.address,
    payload,
  })
}

function keychainDigest(hash: Hex.Hex, userAddress: Hex.Hex) {
  return Hash.keccak256(Hex.concat('0x04', hash, userAddress))
}

describe('TIP-1190 SLH-DSA accounts sign each role digest', () => {
  test('standalone 0x06 tx, keyAuthorization, and message signing', async () => {
    const msgEnv = SignatureEnvelope.deserialize(
      await slh128Owner.sign({ hash: testHash }),
    )
    expect(msgEnv.type).toBe('slhDsa128')
    expect(verifySlh(msgEnv, testHash)).toBe(true)
    // Signing a further hash of the digest does not verify.
    expect(verifySlh(msgEnv, Hash.keccak256(testHash))).toBe(false)

    const signedTxHex = await slh128Owner.signTransaction(baseTx)
    const decodedTx = TxEnvelopeTempo.deserialize(signedTxHex as never)
    expect(decodedTx.signature?.type).toBe('slhDsa128')
    expect(
      verifySlh(
        decodedTx.signature!,
        TxEnvelopeTempo.getSignPayload(decodedTx),
      ),
    ).toBe(true)

    const keyAuth = await slh128Owner.signKeyAuthorization(
      { publicKey: pk128, type: 'slhDsa128' },
      { chainId: 42429n },
    )
    expect(keyAuth.type).toBe('slhDsa128')
    expect(keyAuth.signature.type).toBe('slhDsa128')
    expect(
      verifySlh(keyAuth.signature, KeyAuthorization.getSignPayload(keyAuth)),
    ).toBe(true)
  }, 300_000)

  test('Keychain V2 direct 0x06 access key tx & message signing', async () => {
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

    const kcMsgEnv = SignatureEnvelope.deserialize(
      await accessKey.sign({ hash: testHash }),
    )
    if (kcMsgEnv.type !== 'keychain') throw new Error('expected keychain')
    expect(kcMsgEnv.version).toBe('v2')
    expect(kcMsgEnv.inner.type).toBe('slhDsa128')
    expect(
      verifySlh(kcMsgEnv.inner, keychainDigest(testHash, secpOwner.address)),
    ).toBe(true)

    const kcTxHex = await accessKey.signTransaction(baseTx)
    const decodedTx = TxEnvelopeTempo.deserialize(kcTxHex as never)
    if (decodedTx.signature?.type !== 'keychain')
      throw new Error('expected keychain')
    expect(
      verifySlh(
        decodedTx.signature.inner,
        keychainDigest(
          TxEnvelopeTempo.getSignPayload(decodedTx),
          secpOwner.address,
        ),
      ),
    ).toBe(true)
  }, 300_000)

  test('mixed classical + 0x06 configV0 approvals sign one digest', async () => {
    const configurable = Account.fromConfig({
      owners: [secpOwner, slh128Owner],
      threshold: 2,
    })
    const roundTripped = Account.deserialize(Account.serialize(configurable))
    expect(roundTripped.address).toBe(configurable.address)

    const digest = (payload: Hex.Hex, account = configurable.address) =>
      AccountConfig.getSignPayload({
        account,
        config: configurable.config,
        payload,
      })
    const approvals = (envelope: SignatureEnvelope.SignatureEnvelope) => {
      const inner = envelope.type === 'keychain' ? envelope.inner : envelope
      if (inner.type !== 'configurable')
        throw new Error('expected configurable')
      expect(inner.signatures).toHaveLength(2)
      return inner.signatures
    }
    // Both owners verify over the same digest.
    const verifyAll = (
      signatures: readonly SignatureEnvelope.SignatureEnvelope[],
      payload: Hex.Hex,
    ) =>
      signatures.map((approval) =>
        SignatureEnvelope.verify(approval, {
          address:
            approval.type === 'slhDsa128'
              ? slh128Owner.address
              : secpOwner.address,
          payload,
        }),
      )

    const message = SignatureEnvelope.deserialize(
      await configurable.sign({ hash: testHash }),
    )
    expect(verifyAll(approvals(message), digest(testHash))).toEqual([
      true,
      true,
    ])

    const tx = TxEnvelopeTempo.deserialize(
      (await configurable.signTransaction({
        ...baseTx,
        from: configurable.address,
      } as never)) as never,
    )
    expect(
      verifyAll(
        approvals(tx.signature!),
        digest(TxEnvelopeTempo.getSignPayload(tx)),
      ),
    ).toEqual([true, true])

    const keyAuth = await Account.signKeyAuthorization(configurable, {
      chainId: 42429n,
      configurable: { config: configurable.config },
      key: { publicKey: pk128, type: 'slhDsa128' },
    })
    expect(
      verifyAll(
        approvals(keyAuth.signature),
        digest(KeyAuthorization.getSignPayload(keyAuth)),
      ),
    ).toEqual([true, true])

    const delegate = Account.fromConfig(
      { owners: [secpOwner, slh128Owner], threshold: 2 },
      { access: secpOwner.address },
    )
    const delegateMsg = SignatureEnvelope.deserialize(
      await delegate.sign({ hash: testHash }),
    )
    expect(
      verifyAll(
        approvals(delegateMsg),
        digest(
          keychainDigest(testHash, secpOwner.address),
          delegate.accessKeyAddress,
        ),
      ),
    ).toEqual([true, true])

    const delegateTx = TxEnvelopeTempo.deserialize(
      (await delegate.signTransaction({
        ...baseTx,
        from: secpOwner.address,
      } as never)) as never,
    )
    expect(
      verifyAll(
        approvals(delegateTx.signature!),
        digest(
          keychainDigest(
            TxEnvelopeTempo.getSignPayload(delegateTx),
            secpOwner.address,
          ),
          delegate.accessKeyAddress,
        ),
      ),
    ).toEqual([true, true])
  }, 600_000)

  test('signs payment-channel vouchers over the voucher digest', async () => {
    const voucher = {
      chainId: 42429,
      channel: testHash,
      cumulativeAmount: 1n,
    }
    const signature = await Account.signVoucher(slh128Owner, voucher)
    expect(signature).toBe(await slh128Owner.signVoucher(voucher))
    expect(
      verifySlh(
        SignatureEnvelope.deserialize(signature),
        Channel.getVoucherSignPayload({
          chainId: voucher.chainId,
          channelId: voucher.channel,
          cumulativeAmount: voucher.cumulativeAmount,
        }),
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

    expect(() =>
      Account.fromSlhDsa128(sk128, {
        access: secpOwner.address,
        internal_version: 'v1',
      }),
    ).toThrow('keychain V2')
  })
})

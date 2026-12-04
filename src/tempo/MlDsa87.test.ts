import {
  AccountConfig,
  KeyAuthorization,
  SignatureEnvelope,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { verifyHash, verifyMessage } from 'viem/actions'
import { Account, Actions, MlDsa87 } from 'viem/tempo'
import { describe, expect, test } from 'vitest'
import * as Tempo from '~test/tempo/config.js'

const privateKey =
  '0x0707070707070707070707070707070707070707070707070707070707070707' as const
const publicKey = MlDsa87.getPublicKey({ privateKey })

const secpOwner = Account.fromSecp256k1(
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
)
const mlOwner = Account.fromMlDsa87(privateKey)

const hash =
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

describe('fromMlDsa87', () => {
  test('default', () => {
    const { address, keyType, source, type } = mlOwner

    expect({ address, keyType, source, type }).toMatchInlineSnapshot(`
      {
        "address": "0xDE12ea8d985871cc98883b2765D1630c614132Ff",
        "keyType": "mlDsa87",
        "source": "root",
        "type": "local",
      }
    `)
    expect(mlOwner.publicKey).toBe(publicKey)
  })

  test('behavior: message, transaction, and key authorization roles', async () => {
    const signature = await mlOwner.sign({ hash })
    const envelope = SignatureEnvelope.deserialize(signature)

    expect(envelope.type).toBe('mlDsa87')
    expect(
      SignatureEnvelope.verify(envelope, {
        address: mlOwner.address,
        payload: hash,
      }),
    ).toBe(true)

    const serialized = await mlOwner.signTransaction(baseTx)
    const transaction = TxEnvelopeTempo.deserialize(serialized as never)
    const tx = SignatureEnvelope.getSlhDsaSignPayload({
      role: 'tx',
      transaction: TxEnvelopeTempo.getSignBytes(transaction),
    })

    expect(transaction.signature?.type).toBe('mlDsa87')
    expect(transaction.from).toBe(mlOwner.address.toLowerCase())
    expect(
      SignatureEnvelope.verify(transaction.signature!, {
        address: mlOwner.address,
        context: tx.context,
        payload: tx.payload,
      }),
    ).toBe(true)

    const authorization = await mlOwner.signKeyAuthorization(
      { publicKey, type: 'mlDsa87' },
      { chainId: 42429n },
    )
    const keyAuthorization = SignatureEnvelope.getSlhDsaSignPayload({
      keyAuthorization: KeyAuthorization.getSignBytes(authorization),
      role: 'keyAuthorization',
    })

    expect(authorization.type).toBe('mlDsa87')
    expect(authorization.address).toBe(mlOwner.address.toLowerCase())
    expect(KeyAuthorization.toTuple(authorization)[0][1]).toBe('0x05')
    expect(
      SignatureEnvelope.verify(authorization.signature, {
        address: mlOwner.address,
        context: keyAuthorization.context,
        payload: keyAuthorization.payload,
      }),
    ).toBe(true)
  })

  test('behavior: Keychain V2 access key', async () => {
    const accessKey = Account.fromMlDsa87(privateKey, {
      access: secpOwner.address,
    })

    expect(accessKey.keyType).toBe('mlDsa87')
    expect(accessKey.accessKeyAddress).toBe(mlOwner.address)

    const signature = await accessKey.sign({ hash })
    const envelope = SignatureEnvelope.deserialize(signature)
    if (envelope.type !== 'keychain') throw new Error('expected keychain')
    const message = SignatureEnvelope.getSlhDsaSignPayload({
      account: secpOwner.address,
      hash,
      role: 'keychainMessage',
    })

    expect(envelope.version).toBe('v2')
    expect(
      SignatureEnvelope.verify(envelope.inner, {
        address: mlOwner.address,
        context: message.context,
        payload: message.payload,
      }),
    ).toBe(true)

    const serialized = await accessKey.signTransaction(baseTx)
    const transaction = TxEnvelopeTempo.deserialize(serialized as never)
    if (transaction.signature?.type !== 'keychain')
      throw new Error('expected keychain')
    const tx = SignatureEnvelope.getSlhDsaSignPayload({
      role: 'keychainTx',
      transaction: TxEnvelopeTempo.getSignBytes(transaction),
      userAddress: secpOwner.address,
    })

    expect(
      SignatureEnvelope.verify(transaction.signature.inner, {
        address: mlOwner.address,
        context: tx.context,
        payload: tx.payload,
      }),
    ).toBe(true)
  })

  test('behavior: configV0 owner approval', async () => {
    const configurable = Account.fromConfig({
      owners: [secpOwner, mlOwner],
      threshold: 2,
    })

    const signature = await configurable.sign({ hash })
    const envelope = SignatureEnvelope.deserialize(signature)
    if (envelope.type !== 'configurable')
      throw new Error('expected configurable')
    const digest = AccountConfig.getSignPayload({
      account: configurable.address,
      config: configurable.config,
      payload: hash,
    })
    const message = SignatureEnvelope.getSlhDsaSignPayload({
      account: configurable.address,
      hash,
      role: 'configurableMessage',
      version: configurable.config.version,
    })
    const verified = envelope.signatures.map((approval) =>
      approval.type === 'mlDsa87'
        ? SignatureEnvelope.verify(approval, {
            address: mlOwner.address,
            context: message.context,
            payload: message.payload,
          })
        : SignatureEnvelope.verify(approval, {
            address: secpOwner.address,
            payload: digest,
          }),
    )

    expect(
      envelope.signatures.map((approval) => approval.type).sort(),
    ).toMatchInlineSnapshot(`
      [
        "mlDsa87",
        "secp256k1",
      ]
    `)
    expect(verified).toEqual([true, true])
  })

  test('error: Keychain V1 access key', () => {
    expect(() =>
      Account.fromMlDsa87(privateKey, {
        access: secpOwner.address,
        internal_version: 'v1',
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Error: ML-DSA-87 access keys require keychain V2 (TIP-1193).]`,
    )
  })

  test('error: authorization list and vouchers', async () => {
    await expect(
      mlOwner.signAuthorization({
        address: secpOwner.address,
        chainId: 1,
        nonce: 0,
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: ML-DSA-87 signatures are not allowed in tempo_authorization_list (TIP-1193).]`,
    )
    await expect(
      Account.signVoucher(mlOwner, {
        chainId: 1,
        channel: hash,
        cumulativeAmount: 1n,
      } as never),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `[Error: ML-DSA-87 signatures are not supported for payment-channel vouchers (TIP-1193).]`,
    )
  })
})

describe('verifyHash', () => {
  const client = Tempo.getClient({ chain: Tempo.chain })

  test('behavior: verifies a standalone ML-DSA-87 signature locally', async () => {
    const account = Account.fromMlDsa87(MlDsa87.randomPrivateKey())
    const other = Account.fromMlDsa87(MlDsa87.randomPrivateKey())
    const signature = await account.sign({ hash })
    const messageSignature = await account.signMessage({ message: 'hello' })

    const result = {
      isRootKeyRetired: await Actions.accounts.isRootKeyRetired(client, {
        account: account.address,
      }),
      other: await verifyHash(client, {
        address: other.address,
        hash,
        signature,
      }),
      verifyHash: await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      }),
      verifyMessage: await verifyMessage(client, {
        address: account.address,
        message: 'hello',
        signature: messageSignature,
      }),
    }

    expect(result).toMatchInlineSnapshot(`
      {
        "isRootKeyRetired": false,
        "other": false,
        "verifyHash": true,
        "verifyMessage": true,
      }
    `)
  })
})

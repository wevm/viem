import type * as Hex from 'ox/Hex'
import {
  AccountConfig,
  type AccountOperation,
  SignatureEnvelope,
  SignaturePreAuthorized,
} from 'ox/tempo'
import { keccak256, toHex } from 'viem'
import { generatePrivateKey } from 'viem/accounts'
import { getBlock, prepareTransactionRequest, verifyHash } from 'viem/actions'
import {
  Account,
  Actions,
  MlDsa65,
  Relay,
  Store,
  Transaction,
} from 'viem/tempo'
import { describe, expect, test } from 'vitest'
import * as Tempo from '~test/tempo/config.js'

const seed =
  '0x0707070707070707070707070707070707070707070707070707070707070707' as const
const accessKeySeed =
  '0x0808080808080808080808080808080808080808080808080808080808080808' as const

const secpOwner = Account.fromSecp256k1(
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
)
const mlDsaOwner = Account.fromMlDsa65(seed)
const accessKeyPublicKey = MlDsa65.getPublicKey({ privateKey: accessKeySeed })

const testHash =
  '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' as const
const baseTx = {
  calls: [{ to: '0x1111111111111111111111111111111111111111' as const }],
  gas: 100_000n,
  maxFeePerGas: 1_000_000_000n,
  maxPriorityFeePerGas: 1_000_000_000n,
  nonce: 0,
  type: 'tempo' as const,
}

describe('TIP-1193 chainConfig, preAuthorized, and Relay integration', () => {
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

  test('Relay.feePayer verifies ML-DSA-65 direct, access-key, and configurable transactions', async () => {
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
    const sponsor = async (
      account: { signTransaction: (transaction: never) => Promise<Hex.Hex> },
      extra = {},
    ) => {
      const signed = await account.signTransaction({
        ...baseTx,
        chainId: Tempo.chain.id,
        feePayer: true,
        validBefore,
        ...extra,
      } as never)
      const sponsored = (await relay.request({
        method: 'eth_signRawTransaction',
        params: [signed],
      })) as `0x76${string}`
      return Transaction.deserialize(sponsored).from?.toLowerCase()
    }

    // 1. Direct ML-DSA-65 sponsored tx
    expect(await sponsor(mlDsaOwner)).toBe(mlDsaOwner.address.toLowerCase())

    // 2. ML-DSA-65 Keychain V2 access key with a same-tx ML-DSA-65 keyAuthorization
    const keyAuthorization = await mlDsaOwner.signKeyAuthorization(
      { publicKey: accessKeyPublicKey, type: 'mlDsa65' },
      { chainId: BigInt(Tempo.chain.id) },
    )
    const accessKey = Account.fromMlDsa65(accessKeySeed, {
      access: mlDsaOwner.address,
    })
    expect(await sponsor(accessKey, { keyAuthorization })).toBe(
      mlDsaOwner.address.toLowerCase(),
    )

    // 3. Configurable account with secp256k1 + mlDsa65 owners
    const configurable = Account.fromConfig({
      owners: [secpOwner, mlDsaOwner],
      threshold: 2,
    })
    expect(await sponsor(configurable, { from: configurable.address })).toBe(
      configurable.address.toLowerCase(),
    )
  })

  test('Relay.accounts verifies and stores partial ML-DSA configurable operations', async () => {
    const relay = Relay.create({
      client: caller,
      plugins: [Relay.accounts({ store: Store.memory() })],
    })
    const partial = Account.fromConfig({
      owners: [secpOwner.address, mlDsaOwner],
      salt: toHex(0x119301, { size: 32 }),
      threshold: 2,
    })
    const unsigned = {
      ...baseTx,
      chainId: Tempo.chain.id,
      from: partial.address,
    }
    const presign = await Transaction.serialize(unsigned as never)
    const approval = SignatureEnvelope.from({
      publicKey: mlDsaOwner.publicKey,
      signature: MlDsa65.sign({
        payload: AccountConfig.getSignPayload({
          account: partial.address,
          config: partial.config!,
          payload: keccak256(presign),
        }),
        privateKey: seed,
      }),
      type: 'mlDsa65',
    })
    const tx = await Transaction.serialize(
      unsigned as never,
      SignatureEnvelope.from({
        account: partial.address,
        config: partial.config,
        signatures: [approval],
      }) as never,
    )

    const hash = (await relay.request({
      method: 'eth_sendRawTransaction',
      params: [tx],
    })) as Hex.Hex
    const { status, signatureCount, threshold, weight } = (await relay.request({
      method: 'account_getOperation',
      params: [hash],
    })) as AccountOperation.Rpc
    expect({
      status,
      signatureCount,
      threshold,
      weight,
    }).toMatchInlineSnapshot(`
      {
        "signatureCount": 1,
        "status": "pending",
        "threshold": 2,
        "weight": 1,
      }
    `)
  })
})

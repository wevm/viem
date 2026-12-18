import { Value, WebCryptoP256 } from 'ox'
import * as Address from 'ox/Address'
import * as Hex from 'ox/Hex'
import * as P256 from 'ox/P256'
import * as PublicKey from 'ox/PublicKey'
import * as Secp256k1 from 'ox/Secp256k1'
import {
  AccountConfig,
  Channel,
  KeyAuthorization,
  Period,
  SignatureEnvelope,
  SignaturePreAuthorized,
} from 'ox/tempo'
import { hashMessage, toHex } from 'viem'
import {
  generatePrivateKey,
  privateKeyToAccount,
  toAccount,
} from 'viem/accounts'
import {
  getTransaction,
  prepareTransactionRequest,
  sendRawTransactionSync,
  sendTransactionSync,
  signTransaction,
} from 'viem/actions'
import { Actions, KeyAuthorizationManager } from 'viem/tempo'
import { describe, expect, test } from 'vitest'
import * as tempo from '~test/tempo/config.js'
import { verifyHash, verifyMessage, verifyTypedData } from '../actions/index.js'
import { keccak256 } from '../utils/hash/keccak256.js'
import { parseGwei } from '../utils/index.js'
import * as Account from './Account.js'
import * as Scopes from './Scopes.js'
import * as Transaction from './Transaction.js'

const client = tempo.getClient()
const { accounts, feeToken } = tempo
const to = '0x0000000000000000000000000000000000000001'

const privateKey_secp256k1 =
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'
const privateKey_p256 =
  '0x5c878151adef73f88b1c360d33e9bf9dd1b6e2e0e07bc555fc33cb8cf6bc9b28'

describe('fromConfig', () => {
  test('behavior: custom local owner', async () => {
    const owner = privateKeyToAccount(privateKey_secp256k1)
    const customOwner = toAccount(owner)
    const account = Account.fromConfig({
      owners: [{ owner: customOwner, weight: 2 }],
      threshold: 2,
    })
    const payload = keccak256('0x1234')
    const signature = SignatureEnvelope.from(
      await account.sign({ hash: payload }),
    )

    expect(customOwner.source).toBe('custom')
    expect(signature.type).toBe('configurable')
    if (signature.type !== 'configurable')
      throw new Error('Expected configurable account signature.')
    expect(signature.signatures).toHaveLength(1)
    expect(
      SignatureEnvelope.verify(signature.signatures[0]!, {
        payload: AccountConfig.getSignPayload({
          account: account.address,
          config: account.config,
          payload,
        }),
        address: owner.address,
      }),
    ).toBe(true)
  })

  test('behavior: initial config', () => {
    const owner = Account.fromSecp256k1(privateKey_secp256k1)
    const account = Account.fromConfig({
      owners: [owner],
    })

    expect(account).toMatchInlineSnapshot(
      { owners: expect.any(Array) },
      `
      {
        "address": "0x00a786b5deE39362fEAB935C9B9BCAc7D6b36850",
        "config": {
          "owners": [
            {
              "owner": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 1,
          "version": 0n,
        },
        "owners": Any<Array>,
        "publicKey": "0x",
        "sign": [Function],
        "signMessage": [Function],
        "signTransaction": [Function],
        "signTypedData": [Function],
        "source": "configurable",
        "type": "local",
      }
    `,
    )
  })

  test('behavior: Tempo account vector', () => {
    const account = Account.fromConfig({
      address: 'infer',
      owners: ['0x1111111111111111111111111111111111111111'],
    })

    expect(account.address).toBe('0xCbB727E2489C904A905420E794e8275B6150bfE1')
  })

  test('behavior: upgraded config', () => {
    const owner = Account.fromSecp256k1(privateKey_secp256k1)
    const account = Account.fromConfig({
      address: '0x3333333333333333333333333333333333333333',
      kind: 'upgraded',
      owners: [owner],
      threshold: 1,
    })

    expect(account).toMatchInlineSnapshot(
      { owners: expect.any(Array) },
      `
      {
        "address": "0x3333333333333333333333333333333333333333",
        "config": {
          "owners": [
            {
              "owner": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
              "weight": 1,
            },
          ],
          "salt": "0x42b3dad8fa6c40b50e6dbbbdaaace72d6c04250c16c1e263a52355983a30eb56",
          "threshold": 1,
          "version": 1n,
        },
        "owners": Any<Array>,
        "publicKey": "0x",
        "sign": [Function],
        "signMessage": [Function],
        "signTransaction": [Function],
        "signTypedData": [Function],
        "source": "configurable",
        "type": "local",
      }
    `,
    )
  })

  test('behavior: upgraded config after config updates', () => {
    const account = Account.fromConfig({
      address: '0x3333333333333333333333333333333333333333',
      kind: 'upgraded',
      owners: ['0x70997970C51812dc3A010C7d01b50e0d17dc79C8'],
      threshold: 1,
      version: 3,
    })

    expect(account.config).toMatchInlineSnapshot(`
      {
        "owners": [
          {
            "owner": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
            "weight": 1,
          },
        ],
        "salt": "0x42b3dad8fa6c40b50e6dbbbdaaace72d6c04250c16c1e263a52355983a30eb56",
        "threshold": 1,
        "version": 3n,
      }
    `)
  })

  test('error: upgraded config at version zero', () => {
    expect(() =>
      Account.fromConfig({
        address: '0x3333333333333333333333333333333333333333',
        kind: 'upgraded',
        owners: ['0x70997970C51812dc3A010C7d01b50e0d17dc79C8'],
        version: 0,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Error: An upgraded account config starts at version one.]`,
    )
  })

  test('behavior: current config', () => {
    const owner = Account.fromSecp256k1(privateKey_secp256k1)
    const account = Account.fromConfig({
      address: '0x0000000000000000000000000000000000000001',
      owners: [owner],
      salt: '0x0000000000000000000000000000000000000000000000000000000000000000',
      threshold: 1,
      version: 1,
    })

    expect(account).toMatchInlineSnapshot(
      { owners: expect.any(Array) },
      `
      {
        "address": "0x0000000000000000000000000000000000000001",
        "config": {
          "owners": [
            {
              "owner": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 1,
          "version": 1n,
        },
        "owners": Any<Array>,
        "publicKey": "0x",
        "sign": [Function],
        "signMessage": [Function],
        "signTransaction": [Function],
        "signTypedData": [Function],
        "source": "configurable",
        "type": "local",
      }
    `,
    )
  })

  test('behavior: address-only account', () => {
    const account = Account.fromConfig(
      '0x0000000000000000000000000000000000000001',
    )

    expect(account).toMatchInlineSnapshot(`
      {
        "address": "0x0000000000000000000000000000000000000001",
        "config": undefined,
        "owners": [],
        "publicKey": "0x",
        "sign": [Function],
        "signMessage": [Function],
        "signTransaction": [Function],
        "signTypedData": [Function],
        "source": "configurable",
        "type": "local",
      }
    `)
  })

  test('error: zero current config version', () => {
    expect(() =>
      Account.fromConfig({
        address: '0x0000000000000000000000000000000000000001',
        owners: [tempo.accounts[0]],
        salt: '0x0000000000000000000000000000000000000000000000000000000000000000',
        threshold: 1,
        version: 0,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Error: A current account config must have a version.]`,
    )
  })

  test('error: nonzero initial config version', () => {
    expect(() =>
      Account.fromConfig({
        address: 'infer',
        owners: [tempo.accounts[0]],
        version: 1,
      } as never),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Error: An initial account config must have version zero.]`,
    )
  })
})

describe('deserialize', () => {
  const owner = Account.fromSecp256k1(privateKey_secp256k1)

  test('behavior: initial config', () => {
    const account = Account.fromConfig({ owners: [owner] })

    const deserialized = Account.deserialize(
      JSON.parse(JSON.stringify(Account.serialize(account))),
    )

    expect(deserialized.address).toBe(account.address)
    expect(deserialized.config).toEqual(account.config)
    expect(deserialized.owners).toEqual([])
  })

  test('behavior: current config', () => {
    const account = Account.fromConfig({
      address: '0x0000000000000000000000000000000000000001',
      owners: [owner],
      salt: AccountConfig.zeroSalt,
      threshold: 1,
      version: 2,
    })

    const deserialized = Account.deserialize(Account.serialize(account))

    expect(deserialized.address).toBe(account.address)
    expect(deserialized.config?.version).toBe(2n)
  })

  test('behavior: address-only account', () => {
    const deserialized = Account.deserialize({
      address: '0x0000000000000000000000000000000000000001',
    })

    expect(deserialized.config).toBeUndefined()
  })

  test('behavior: passkey owner signs', async () => {
    const privateKey = P256.randomPrivateKey()
    const publicKey = PublicKey.toHex(P256.getPublicKey({ privateKey }))
    const passkey = Address.fromPublicKey(PublicKey.fromHex(publicKey))
    const other = P256.randomPrivateKey()
    const account = Account.fromConfig({ owners: [passkey] })

    const deserialized = Account.deserialize(Account.serialize(account), {
      credentials: [
        {
          id: 'other',
          publicKey: PublicKey.toHex(P256.getPublicKey({ privateKey: other })),
        },
        { id: 'passkey', publicKey, rpId: 'example.com' },
      ],
    })

    expect(deserialized.owners.map((owner) => owner.address)).toEqual([
      Address.checksum(passkey),
    ])
  })

  test('error: address mismatch', () => {
    const account = Account.fromConfig({ owners: [owner] })

    expect(() =>
      Account.deserialize({
        ...Account.serialize(account),
        address: '0x0000000000000000000000000000000000000001',
      }),
    ).toThrowError(Account.AddressMismatchError)
  })
})

describe('keyAuthorization', () => {
  test('behavior: holds the authorization until removed', async () => {
    const root = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromP256(privateKey_p256, { access: root })
    const chainId = client.chain!.id
    const keyAuthorization = await root.signKeyAuthorization(key, {
      chainId: BigInt(chainId),
    })

    const account = Account.fromP256(privateKey_p256, {
      access: root,
      keyAuthorization,
    })
    const entry = {
      accessKey: account.accessKeyAddress,
      address: root.address,
      chainId,
    }

    expect(await account.keyAuthorizationManager!.get(entry)).toBe(
      keyAuthorization,
    )
    expect(
      await account.keyAuthorizationManager!.get({ ...entry, chainId: 1 }),
    ).toBeUndefined()
    await account.keyAuthorizationManager!.remove(entry)
    expect(await account.keyAuthorizationManager!.get(entry)).toBeUndefined()
  })

  test('error: authorization of another key', async () => {
    const root = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromP256(privateKey_p256, { access: root })
    const keyAuthorization = await root.signKeyAuthorization(key, {
      chainId: BigInt(client.chain!.id),
    })

    expect(() =>
      Account.fromSecp256k1(privateKey_secp256k1, {
        access: root,
        keyAuthorization,
      }),
    ).toThrowErrorMatchingInlineSnapshot(
      `[Error: Key authorization does not authorize this access key.]`,
    )
  })

  test('behavior: signs pre-authorized signatures while the authorization is pending', async () => {
    const root = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromP256(privateKey_p256, { access: root })
    const chainId = client.chain!.id
    const keyAuthorization = await root.signKeyAuthorization(key, {
      chainId: BigInt(chainId),
    })
    const account = Account.fromP256(privateKey_p256, {
      access: root,
      keyAuthorization,
    })
    const typedData = {
      domain: { name: 'Test' },
      message: { value: 'hello' },
      primaryType: 'Mail',
      types: { Mail: [{ name: 'value', type: 'string' }] },
    } as const

    const signatures = [
      await account.sign({ hash: '0xdeadbeef' }),
      await account.signMessage({ message: 'hello' }),
      await account.signTypedData(typedData),
    ]
    const raw = await account.sign({ hash: '0xdeadbeef', raw: true })

    expect(
      signatures.map((signature) => {
        const { keyAuthorization: authorization, signature: keychain } =
          SignaturePreAuthorized.unwrap(signature)
        return [
          KeyAuthorization.serialize(authorization) ===
            KeyAuthorization.serialize(keyAuthorization),
          keychain.type,
          keychain.userAddress,
          keychain.inner.type,
        ]
      }),
    ).toMatchInlineSnapshot(`
      [
        [
          true,
          "keychain",
          "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "p256",
        ],
        [
          true,
          "keychain",
          "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "p256",
        ],
        [
          true,
          "keychain",
          "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "p256",
        ],
      ]
    `)
    expect(SignatureEnvelope.deserialize(raw).type).toMatchInlineSnapshot(
      `"p256"`,
    )

    await account.keyAuthorizationManager!.remove({
      accessKey: account.accessKeyAddress,
      address: root.address,
      chainId,
    })
    const signature = await account.signMessage({ message: 'hello' })

    expect(SignaturePreAuthorized.validate(signature)).toBe(false)
    expect(SignatureEnvelope.deserialize(signature).type).toMatchInlineSnapshot(
      `"keychain"`,
    )
  })

  test('behavior: signs plain keychain signatures without an initial authorization', async () => {
    const root = Account.fromSecp256k1(privateKey_secp256k1)
    const keyAuthorizationManager = KeyAuthorizationManager.memory()
    const account = Account.fromP256(privateKey_p256, {
      access: root,
      keyAuthorizationManager,
    })
    await keyAuthorizationManager.set(
      {
        accessKey: account.accessKeyAddress,
        address: root.address,
        chainId: client.chain!.id,
      },
      await root.signKeyAuthorization(account, {
        chainId: BigInt(client.chain!.id),
      }),
    )

    const signature = await account.signMessage({ message: 'hello' })

    expect(SignaturePreAuthorized.validate(signature)).toBe(false)
  })

  test('behavior: wraps the pending authorization', async () => {
    const root = Account.fromSecp256k1(privateKey_secp256k1)
    const privateKey =
      '0x59c6995e998f97a5a0044966f0945389dc9d86dae88c7a8412f4603b6b78690d'
    const key = Account.fromSecp256k1(privateKey, { access: root })
    const keyAuthorization = await root.signKeyAuthorization(key, {
      chainId: 4217n,
      expiry: 1_900_000_000,
    })
    const account = Account.fromSecp256k1(privateKey, {
      access: root,
      keyAuthorization,
    })

    const signature = await account.sign({
      hash: keccak256(Hex.fromString('hello')),
    })

    const unwrapped = SignaturePreAuthorized.unwrap(signature)
    expect(KeyAuthorization.serialize(unwrapped.keyAuthorization)).toBe(
      KeyAuthorization.serialize(keyAuthorization),
    )
    expect(unwrapped.signature.userAddress.toLowerCase()).toBe(
      root.address.toLowerCase(),
    )
  })
})

describe('fromSecp256k1', () => {
  test('default', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    expect(account).toMatchInlineSnapshot(`
      {
        "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "keyType": "secp256k1",
        "publicKey": "0x8318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
        "sign": [Function],
        "signAuthorization": [Function],
        "signKeyAuthorization": [Function],
        "signMessage": [Function],
        "signTransaction": [Function],
        "signTypedData": [Function],
        "signVoucher": [Function],
        "source": "root",
        "type": "local",
      }
    `)

    const signature = await account.sign({
      hash: '0xdeadbeef',
    })
    expect(signature).toMatchInlineSnapshot(
      `"0xfa78c5905fb0b9d6066ef531f962a62bc6ef0d5eb59ecb134056d206f75aaed7780926ff2601a935c2c79707d9e1799948c9f19dcdde1e090e903b19a07923d01c"`,
    )
    expect(SignatureEnvelope.deserialize(signature)).toMatchInlineSnapshot(`
      {
        "signature": {
          "r": 113291597329930009559670063131885256927775966057121513567941051428123344285399n,
          "s": 54293712598725100598138577281441749550405991478212695085505730636505228583888n,
          "yParity": 1,
        },
        "type": "secp256k1",
      }
    `)
  })

  test('behavior: access key', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const access = Account.fromSecp256k1(
      '0x06a952d58c24d287245276dd8b4272d82a921d27d90874a6c27a3bc19ff4bfde',
      {
        access: account,
      },
    )

    const signature = await access.sign({
      hash: '0xdeadbeef',
    })
    expect(signature).toMatchInlineSnapshot(
      `"0x04f39Fd6e51aad88F6F4ce6aB8827279cffFb9226641097c9622845457bb7e79ed2f1781d2400fc02dd4f4cd1e39d613463c440dcc53979a655ca969c75b903819e0fcda873317795e94fc5d1eecd01d72aac403dd1c"`,
    )
    expect(SignatureEnvelope.deserialize(signature)).toMatchInlineSnapshot(`
      {
        "inner": {
          "signature": {
            "r": 29417096645669377906361384759367245817749261590563101918212648408253691334092n,
            "s": 37809825940843088778727969056864931318827943948638755556824371775501689422813n,
            "yParity": 1,
          },
          "type": "secp256k1",
        },
        "type": "keychain",
        "userAddress": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "version": "v2",
      }
    `)
  })

  test('behavior: access key raw signature', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const access = Account.fromSecp256k1(
      '0x06a952d58c24d287245276dd8b4272d82a921d27d90874a6c27a3bc19ff4bfde',
      {
        access: account,
      },
    )

    const signature = await access.sign({
      hash: '0xdeadbeef',
      raw: true,
    })

    expect(SignatureEnvelope.deserialize(signature)).toMatchInlineSnapshot(`
      {
        "signature": {
          "r": 17986519448152736741806679848301503760738507672285374215138617395147700232421n,
          "s": 50573419219106101097329274608677894804280434221354410855341207650465321473558n,
          "yParity": 0,
        },
        "type": "secp256k1",
      }
    `)
    expect(
      await verifyHash(client, {
        address: access.accessKeyAddress,
        hash: '0xdeadbeef',
        signature,
      }),
    ).toBe(true)
  })
})

describe('fromP256', () => {
  test('default', async () => {
    const account = Account.fromP256(privateKey_p256)
    expect(account).toMatchInlineSnapshot(`
      {
        "address": "0xc3Cf8B814B729A1ad648b49fbBdED3767BCd35fd",
        "keyType": "p256",
        "publicKey": "0x20fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c812240",
        "sign": [Function],
        "signAuthorization": [Function],
        "signKeyAuthorization": [Function],
        "signMessage": [Function],
        "signTransaction": [Function],
        "signTypedData": [Function],
        "signVoucher": [Function],
        "source": "root",
        "type": "local",
      }
    `)

    const signature = await account.sign({
      hash: '0xdeadbeef',
    })
    expect(signature).toMatchInlineSnapshot(
      `"0x01daab749a3dea3f76c52ff0cfc86f0d433ecaf4d20f2ea327042bf5c15bccf847098dc3591fc68bf94d8db6d16cf326808dbf0f44d8e8373e8a7fcaf39b38281020fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c81224000"`,
    )

    expect(
      await verifyHash(client, {
        address: account.address,
        hash: '0xdeadbeef',
        signature,
      }),
    ).toBe(true)
  })

  test('behavior: access key', async () => {
    const account = Account.fromP256(privateKey_p256)
    const access = Account.fromP256(
      '0x5c878151adef73f88b1c360d33e9bf9dd1b6e2e0e07bc555fc33cb8cf6bc9b28',
      {
        access: account,
      },
    )

    const signature = await access.sign({
      hash: '0xdeadbeef',
    })
    expect(signature).toMatchInlineSnapshot(
      `"0x04c3Cf8B814B729A1ad648b49fbBdED3767BCd35fd01daaf8d58a7f982c44ba4c1675e7f21627554dac835a031a90783b5d14df2a5c207a1a48d95c382d8a69b0a6030d67099160f726e32913a695fdda5d9f9aab7bc20fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c81224000"`,
    )
    expect(SignatureEnvelope.deserialize(signature)).toMatchInlineSnapshot(`
      {
        "inner": {
          "prehash": false,
          "publicKey": {
            "prefix": 4,
            "x": 14922859167660714031319135249406228569331107293314503672038378501577989797848n,
            "y": 57892587925019714505251703757706314187537979987563648366993255393643804566080n,
          },
          "signature": {
            "r": 98914374763888289603266838363846411728029509400129051196404214298186572015042n,
            "s": 3451788021037498384046846580884268461606134539710367772483573196078111700924n,
          },
          "type": "p256",
        },
        "type": "keychain",
        "userAddress": "0xc3Cf8B814B729A1ad648b49fbBdED3767BCd35fd",
        "version": "v2",
      }
    `)
  })

  test('behavior: access key raw signature', async () => {
    const account = Account.fromP256(privateKey_p256)
    const access = Account.fromP256(privateKey_p256, {
      access: account,
    })

    const signature = await access.sign({
      hash: '0xdeadbeef',
      raw: true,
    })

    expect(SignatureEnvelope.deserialize(signature)).toMatchObject({
      type: 'p256',
    })
  })
})

describe('fromHeadlessWebAuthn', () => {
  test('default', async () => {
    const account = Account.fromHeadlessWebAuthn(privateKey_p256, {
      rpId: 'localhost',
      origin: 'http://localhost',
    })
    expect(account).toMatchInlineSnapshot(`
      {
        "address": "0xc3Cf8B814B729A1ad648b49fbBdED3767BCd35fd",
        "keyType": "webAuthn",
        "publicKey": "0x20fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c812240",
        "sign": [Function],
        "signAuthorization": [Function],
        "signKeyAuthorization": [Function],
        "signMessage": [Function],
        "signTransaction": [Function],
        "signTypedData": [Function],
        "signVoucher": [Function],
        "source": "root",
        "type": "local",
      }
    `)

    const signature = await account.sign({
      hash: '0xdeadbeef',
    })
    expect(signature).toMatchInlineSnapshot(
      `"0x0249960de5880e8c687434170f6476605b8fe4aeb9a28632c7995cf3ba831d976305000000007b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a223371322d3777222c226f726967696e223a22687474703a2f2f6c6f63616c686f7374222c2263726f73734f726967696e223a66616c73657d1b3346991a9ad1498e401dc0448e93d1bde113778d442f5bcafc44925cf3121961e9b1c21b054e54fe6c2eec0cd310c8535b7e7dd1f7dd7bf749e6d78154b48120fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c812240"`,
    )

    expect(
      await verifyHash(client, {
        address: account.address,
        hash: '0xdeadbeef',
        signature,
      }),
    ).toBe(true)
  })

  test('behavior: access key', async () => {
    const account = Account.fromHeadlessWebAuthn(privateKey_p256, {
      rpId: 'localhost',
      origin: 'http://localhost',
    })
    const access = Account.fromHeadlessWebAuthn(privateKey_p256, {
      access: account,
      rpId: 'localhost',
      origin: 'http://localhost',
    })

    const signature = await access.sign({
      hash: '0xdeadbeef',
    })
    expect(signature).toMatchInlineSnapshot(
      `"0x04c3Cf8B814B729A1ad648b49fbBdED3767BCd35fd0249960de5880e8c687434170f6476605b8fe4aeb9a28632c7995cf3ba831d976305000000007b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a2277793630753830487945504872462d4a4a464e676249465050356167597446454c774c4b52425a31504273222c226f726967696e223a22687474703a2f2f6c6f63616c686f7374222c2263726f73734f726967696e223a66616c73657d3f2e0769158e2c002582780b155bf4f05b650fd1887c25665e6365f770f55bc317571511f53bbd6ad23e3145ff658a776efbadc013979182ebf4384cff083dae20fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c812240"`,
    )
    expect(SignatureEnvelope.deserialize(signature)).toMatchInlineSnapshot(`
      {
        "inner": {
          "metadata": {
            "authenticatorData": "0x49960de5880e8c687434170f6476605b8fe4aeb9a28632c7995cf3ba831d97630500000000",
            "clientDataJSON": "{"type":"webauthn.get","challenge":"wy60u80HyEPHrF-JJFNgbIFPP5agYtFELwLKRBZ1PBs","origin":"http://localhost","crossOrigin":false}",
          },
          "publicKey": {
            "prefix": 4,
            "x": 14922859167660714031319135249406228569331107293314503672038378501577989797848n,
            "y": 57892587925019714505251703757706314187537979987563648366993255393643804566080n,
          },
          "signature": {
            "r": 28577035571014459974462229191059385863190309615290997400883026309649557445571n,
            "s": 10557056632869309345495904509321694026358952084051072176974564887673325501870n,
          },
          "type": "webAuthn",
        },
        "type": "keychain",
        "userAddress": "0xc3Cf8B814B729A1ad648b49fbBdED3767BCd35fd",
        "version": "v2",
      }
    `)
  })
})

describe('fromWebCryptoP256', () => {
  test('default', async () => {
    const keyPair = await WebCryptoP256.createKeyPair()
    const account = Account.fromWebCryptoP256(keyPair)
    expect(account.keyType).toBe('p256')
  })

  test('behavior: access key', async () => {
    const keyPair = await WebCryptoP256.createKeyPair()
    const rootAccount = Account.fromSecp256k1(privateKey_secp256k1)
    const account = Account.fromWebCryptoP256(keyPair, { access: rootAccount })
    expect(account.keyType).toBe('p256')
    expect(account.source).toBe('accessKey')
    expect(account.address).toBe(rootAccount.address)
  })
})

describe('signMessage', () => {
  test('default', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const signature = await account.signMessage({ message: 'hello world' })
    expect(signature).toMatchInlineSnapshot(
      `"0xa461f509887bd19e312c0c58467ce8ff8e300d3c1a90b608a760c5b80318eaf15fe57c96f9175d6cd4daad4663763baa7e78836e067d0163e9a2ccf2ff753f5b1b"`,
    )

    expect(
      await verifyMessage(client, {
        address: account.address,
        message: 'hello world',
        signature,
      }),
    ).toBe(true)
  })

  test('behavior: p256', async () => {
    const account = Account.fromP256(privateKey_p256)
    const signature = await account.signMessage({ message: 'hello world' })
    expect(signature).toMatchInlineSnapshot(
      `"0x019e8afd9a5a2a6034a89d1dc09d6351eb83a3bcf3ee55e55973959c3b90b8103726f0de082476045ec872c42efb27ef2159a848df1d5c8326f3ad14dcfd00653220fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c81224000"`,
    )

    expect(
      await verifyMessage(client, {
        address: account.address,
        message: 'hello world',
        signature,
      }),
    ).toBe(true)
  })

  test('behavior: webAuthn', async () => {
    const account = Account.fromHeadlessWebAuthn(privateKey_p256, {
      rpId: 'localhost',
      origin: 'http://localhost',
    })
    const signature = await account.signMessage({ message: 'hello world' })
    expect(signature).toMatchInlineSnapshot(
      `"0x0249960de5880e8c687434170f6476605b8fe4aeb9a28632c7995cf3ba831d976305000000007b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a223265756862744473726b4d72636634416a4a6a4d687975307a43464e4d69436a627a5a544a732d41665767222c226f726967696e223a22687474703a2f2f6c6f63616c686f7374222c2263726f73734f726967696e223a66616c73657d465aa5cd2f5155792a3d5585c059bfacbca733664436aac190c6d2f6c8cd76156a519c9ece3e757a075423f12f87b0dbbb536e158e4b19e6ac94bcc59330843720fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c812240"`,
    )

    expect(
      await verifyMessage(client, {
        address: account.address,
        message: 'hello world',
        signature,
      }),
    ).toBe(true)
  })
})

describe('signTransaction', () => {
  test('default', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const serialized = await account.signTransaction({
      chainId: 1,
      maxFeePerGas: parseGwei('10'),
      to: '0x0000000000000000000000000000000000000001',
      value: 0n,
    })
    expect(serialized).toBeDefined()
    expect(typeof serialized).toBe('string')
  })

  test('behavior: p256', async () => {
    const account = Account.fromP256(privateKey_p256)
    const serialized = await account.signTransaction({
      chainId: 1,
      calls: [],
      maxFeePerGas: parseGwei('10'),
      to: '0x0000000000000000000000000000000000000001',
      value: 0n,
    })
    expect(serialized).toMatchInlineSnapshot(
      `"0x76f8ae01808502540be40080d8d79400000000000000000000000000000000000000018080c0808080808080c0b88201a634e2f5952b461e0818ce86067736d5ce18a61e50ebf6211eca327b9c30802571b7a01eb9ca00481fca589e9682ff9acb5b496315a738ecdd9d5491ff46d6b420fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c81224000"`,
    )
  })

  test('behavior: webAuthn', async () => {
    const account = Account.fromHeadlessWebAuthn(privateKey_p256, {
      rpId: 'localhost',
      origin: 'http://localhost',
    })
    const serialized = await account.signTransaction({
      chainId: 1,
      calls: [],
      maxFeePerGas: parseGwei('10'),
      to: '0x0000000000000000000000000000000000000001',
      value: 0n,
    })
    expect(serialized).toMatchInlineSnapshot(
      `"0x76f9015401808502540be40080d8d79400000000000000000000000000000000000000018080c0808080808080c0b901270249960de5880e8c687434170f6476605b8fe4aeb9a28632c7995cf3ba831d976305000000007b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a2247394b526f3462364a4336446d4e596241477847514e42373962356a6d41425f486a6e364e562d7a5f3851222c226f726967696e223a22687474703a2f2f6c6f63616c686f7374222c2263726f73734f726967696e223a66616c73657d8825fcab1b36bd74f6171f6a02698f8a3f7c4494005ed58c10526fe292e7583f2421e978ad3f70421e98a22e5c0b940d483793eeb1ba0e0556a1650ebced6ae520fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c812240"`,
    )
  })

  test('behavior: current account simulation', async () => {
    const owner = Account.fromSecp256k1(privateKey_secp256k1)
    const initialConfig = AccountConfig.from({
      owners: [{ owner: owner.address, weight: 1 }],
      threshold: 1,
    })
    const config = AccountConfig.from({ ...initialConfig, version: 1 })
    const request = {
      calls: [],
      chainId: 1,
      maxFeePerGas: parseGwei('10'),
      from: AccountConfig.getAddress(initialConfig),
      accountSimulation: {
        approvals: [{ owner: owner.address }],
        config,
      },
    } as const
    const signature = SignatureEnvelope.from(
      await owner.signTransaction(request),
    )
    const { accountSimulation: _, ...unsigned } = request
    const payload = keccak256(await Transaction.serialize(unsigned))
    const digest = AccountConfig.getSignPayload({
      account: request.from,
      config,
      payload,
    })

    expect(
      SignatureEnvelope.extractAddress({ payload: digest, signature }),
    ).toMatchInlineSnapshot(`"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266"`)
  })
})

describe('signTypedData', () => {
  test('default', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const signature = await account.signTypedData({
      domain: {
        name: 'Test',
        version: '1',
        chainId: 1,
      },
      types: {
        Test: [{ name: 'value', type: 'string' }],
      },
      primaryType: 'Test',
      message: { value: 'hello' },
    })
    expect(signature).toMatchInlineSnapshot(
      `"0xb8952a54215f98f3de2cba7d2dda7587f46654b1622963b44c81e8907bae7ef866af78c1e27e54ef46b04ae2bf5d513b72e6f59944e46a54104348010af170251c"`,
    )

    expect(
      await verifyTypedData(client, {
        address: account.address,
        domain: {
          name: 'Test',
          version: '1',
          chainId: 1,
        },
        types: {
          Test: [{ name: 'value', type: 'string' }],
        },
        primaryType: 'Test',
        message: { value: 'hello' },
        signature,
      }),
    ).toBe(true)
  })

  test('behavior: p256', async () => {
    const account = Account.fromP256(privateKey_p256)
    const signature = await account.signTypedData({
      domain: {
        name: 'Test',
        version: '1',
        chainId: 1,
      },
      types: {
        Test: [{ name: 'value', type: 'string' }],
      },
      primaryType: 'Test',
      message: { value: 'hello' },
    })
    expect(signature).toMatchInlineSnapshot(
      `"0x01d0e4eba4b8715e90b17d6fae63521ec4f51e119c4f3857ed04120bebc19f61d411606f5b07163c071f4c5e553b9b88ec5d8e0a31c9c3a7472af0b4c3e1bd4c2420fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c81224000"`,
    )

    expect(
      await verifyTypedData(client, {
        address: account.address,
        domain: {
          name: 'Test',
          version: '1',
          chainId: 1,
        },
        types: {
          Test: [{ name: 'value', type: 'string' }],
        },
        primaryType: 'Test',
        message: { value: 'hello' },
        signature,
      }),
    ).toBe(true)
  })

  test('behavior: webAuthn', async () => {
    const account = Account.fromHeadlessWebAuthn(privateKey_p256, {
      rpId: 'localhost',
      origin: 'http://localhost',
    })
    const signature = await account.signTypedData({
      domain: {
        name: 'Test',
        version: '1',
        chainId: 1,
      },
      types: {
        Test: [{ name: 'value', type: 'string' }],
      },
      primaryType: 'Test',
      message: { value: 'hello' },
    })
    expect(signature).toMatchInlineSnapshot(
      `"0x0249960de5880e8c687434170f6476605b8fe4aeb9a28632c7995cf3ba831d976305000000007b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a2255444b505432495376767437546f35656436695a70346869485f364c4e6d3570446851646e7878654b5741222c226f726967696e223a22687474703a2f2f6c6f63616c686f7374222c2263726f73734f726967696e223a66616c73657d497b47c010ed378fca3ffba3939edce1a61d994fa0e83c473ef976c9527492f554003f6e898d2b1986aeb8e1731d622d6501f65d09bdefb70d2f72849580ddb020fe09fa1af47a6b3b4e973040f0588a1c2c96df1ce78b10e50903566ad9b7d87ffe0b281b616196c2ccdb64cd51230d8dc1f1d258ca7e8cb33a63cf8c812240"`,
    )

    expect(
      await verifyTypedData(client, {
        address: account.address,
        domain: {
          name: 'Test',
          version: '1',
          chainId: 1,
        },
        types: {
          Test: [{ name: 'value', type: 'string' }],
        },
        primaryType: 'Test',
        message: { value: 'hello' },
        signature,
      }),
    ).toBe(true)
  })
})

describe('signVoucher', () => {
  const voucher = {
    chainId: 4217,
    channel:
      '0x0000000000000000000000000000000000000000000000000000000000000001',
    cumulativeAmount: 123n,
  } as const

  test('default', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const signature = await account.signVoucher(voucher)
    const payload = Channel.getVoucherSignPayload({
      chainId: voucher.chainId,
      channelId: voucher.channel,
      cumulativeAmount: voucher.cumulativeAmount,
    })

    expect(signature).toBe(await account.sign({ hash: payload }))
    expect(
      await verifyHash(client, {
        address: account.address,
        hash: payload,
        signature,
      }),
    ).toBe(true)
  })

  test('behavior: channel', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const channel = Channel.from({
      expiringNonceHash:
        '0x0000000000000000000000000000000000000000000000000000000000000002',
      payee: '0x2222222222222222222222222222222222222222',
      payer: account.address,
      salt: '0x0000000000000000000000000000000000000000000000000000000000000003',
      token: 1n,
    })
    const channelId = Channel.computeId(channel, { chainId: voucher.chainId })
    const payload = Channel.getVoucherSignPayload({
      chainId: voucher.chainId,
      channelId,
      cumulativeAmount: voucher.cumulativeAmount,
    })

    expect(
      await account.signVoucher({
        chainId: voucher.chainId,
        channel,
        cumulativeAmount: voucher.cumulativeAmount,
      }),
    ).toBe(await account.sign({ hash: payload }))
  })

  test('behavior: access key', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const access = Account.fromSecp256k1(
      '0x06a952d58c24d287245276dd8b4272d82a921d27d90874a6c27a3bc19ff4bfde',
      {
        access: account,
      },
    )
    const payload = Channel.getVoucherSignPayload({
      chainId: voucher.chainId,
      channelId: voucher.channel,
      cumulativeAmount: voucher.cumulativeAmount,
    })
    const signature = await access.signVoucher(voucher)

    expect(signature).toBe(await access.sign({ hash: payload, raw: true }))
    expect(SignatureEnvelope.deserialize(signature)).toMatchObject({
      type: 'secp256k1',
    })
    expect(
      await verifyHash(client, {
        address: access.accessKeyAddress,
        hash: payload,
        signature,
      }),
    ).toBe(true)
  })

  test('standalone', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)

    expect(await Account.signVoucher(account, voucher)).toBe(
      await account.signVoucher(voucher),
    )
  })

  test('standalone: access key', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const access = Account.fromSecp256k1(
      '0x06a952d58c24d287245276dd8b4272d82a921d27d90874a6c27a3bc19ff4bfde',
      {
        access: account,
      },
    )
    const payload = Channel.getVoucherSignPayload({
      chainId: voucher.chainId,
      channelId: voucher.channel,
      cumulativeAmount: voucher.cumulativeAmount,
    })
    const signature = await Account.signVoucher(access, voucher)

    expect(signature).toBe(await access.sign({ hash: payload, raw: true }))
    expect(SignatureEnvelope.deserialize(signature)).toMatchObject({
      type: 'secp256k1',
    })
  })
})

describe('signAuthorization', () => {
  test('default', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const authorization = await account.signAuthorization({
      address: '0x0000000000000000000000000000000000000001',
      chainId: 1,
      nonce: 0,
    })
    expect(authorization).toMatchInlineSnapshot(`
      {
        "address": "0x0000000000000000000000000000000000000001",
        "chainId": 1,
        "nonce": 0,
        "r": "0x362e961de7bc54dda5fbf6e65a43534f16003a9b9fcd8b32cd1cfa0f78aad683",
        "s": "0x0f7f9257e143adec1e2035e0b2fa19bc5df8946c4bf7f08da47331a413ff9eeb",
        "yParity": 1,
      }
    `)
  })

  test('behavior: contractAddress', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const authorization = await account.signAuthorization({
      contractAddress: '0x0000000000000000000000000000000000000002',
      chainId: 1,
      nonce: 0,
    })
    expect(authorization.address).toBe(
      '0x0000000000000000000000000000000000000002',
    )
  })

  test('error: non-secp256k1', async () => {
    const account = Account.fromP256(privateKey_p256)
    await expect(
      account.signAuthorization({
        address: '0x0000000000000000000000000000000000000001',
        chainId: 1,
        nonce: 0,
      }),
    ).rejects.toThrow('Unsupported signature type. Expected `secp256k1`')
  })
})

describe('signKeyAuthorization', () => {
  test('default', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await account.signKeyAuthorization(key, {
      chainId: BigInt(client.chain!.id),
    })

    const { chainId: _, ...rest } = authorization
    expect(rest).toMatchInlineSnapshot(`
      {
        "address": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "expiry": undefined,
        "limits": undefined,
        "scopes": undefined,
        "signature": {
          "signature": {
            "r": 23246779009484945273859541677500795286425598981825493234251719807816228886987n,
            "s": 29480164492509967162498000959810425640118635906018539896066188777481822109573n,
            "yParity": 0,
          },
          "type": "secp256k1",
        },
        "type": "secp256k1",
      }
    `)
  })

  test('secp256k1', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await account.signKeyAuthorization(key, {
      chainId: BigInt(client.chain!.id),
      expiry: 1234567890,
      limits: [
        {
          token: '0x20c0000000000000000000000000000000000001',
          limit: Value.from('10', 6),
        },
      ],
    })
    const { chainId: _, ...rest } = authorization
    expect(rest).toMatchInlineSnapshot(`
      {
        "address": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "expiry": 1234567890,
        "limits": [
          {
            "limit": 10000000n,
            "token": "0x20c0000000000000000000000000000000000001",
          },
        ],
        "scopes": undefined,
        "signature": {
          "signature": {
            "r": 27500180303491826355348882979551066035208667565690648180381706167647002605946n,
            "s": 11396346575491751663729016480092549802690434016402533853617549759994413767273n,
            "yParity": 1,
          },
          "type": "secp256k1",
        },
        "type": "secp256k1",
      }
    `)
  })

  test('p256', async () => {
    const account = Account.fromP256(privateKey_p256)
    const key = Account.fromSecp256k1(privateKey_p256, {
      access: account,
    })

    const authorization = await account.signKeyAuthorization(key, {
      chainId: BigInt(client.chain!.id),
      expiry: 1234567890,
      limits: [
        {
          token: '0x20c0000000000000000000000000000000000001',
          limit: Value.from('10', 6),
        },
      ],
    })
    const { chainId: _, ...rest } = authorization
    expect(rest).toMatchInlineSnapshot(`
      {
        "address": "0x7b9f73245dee5855ef858f5c00eea6205f9bb4d2",
        "expiry": 1234567890,
        "limits": [
          {
            "limit": 10000000n,
            "token": "0x20c0000000000000000000000000000000000001",
          },
        ],
        "scopes": undefined,
        "signature": {
          "prehash": false,
          "publicKey": {
            "prefix": 4,
            "x": 14922859167660714031319135249406228569331107293314503672038378501577989797848n,
            "y": 57892587925019714505251703757706314187537979987563648366993255393643804566080n,
          },
          "signature": {
            "r": 539019544446795555618295905722997473197245856915125934446715353136544149644n,
            "s": 43857275008412640549768210335159081087274462507205259003956274154003032961331n,
          },
          "type": "p256",
        },
        "type": "secp256k1",
      }
    `)
  })

  test('webAuthn', async () => {
    const account = Account.fromHeadlessWebAuthn(privateKey_p256, {
      rpId: 'localhost',
      origin: 'http://localhost',
    })
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await account.signKeyAuthorization(key, {
      chainId: BigInt(client.chain!.id),
      expiry: 1234567890,
      limits: [
        {
          token: '0x20c0000000000000000000000000000000000001',
          limit: Value.from('10', 6),
        },
      ],
    })
    const { chainId: _, ...rest } = authorization
    expect(rest).toMatchInlineSnapshot(`
      {
        "address": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "expiry": 1234567890,
        "limits": [
          {
            "limit": 10000000n,
            "token": "0x20c0000000000000000000000000000000000001",
          },
        ],
        "scopes": undefined,
        "signature": {
          "metadata": {
            "authenticatorData": "0x49960de5880e8c687434170f6476605b8fe4aeb9a28632c7995cf3ba831d97630500000000",
            "clientDataJSON": "{"type":"webauthn.get","challenge":"yM4oLrtT1wZh3Ca6Zj5kO6kP_ebISFaCx1Aok-AXjaw","origin":"http://localhost","crossOrigin":false}",
          },
          "publicKey": {
            "prefix": 4,
            "x": 14922859167660714031319135249406228569331107293314503672038378501577989797848n,
            "y": 57892587925019714505251703757706314187537979987563648366993255393643804566080n,
          },
          "signature": {
            "r": 107118292977381551150970214368677766242763143711014002758102542197964942557992n,
            "s": 30595257478749759082465782751905372583374431901854926324903966619924165980672n,
          },
          "type": "webAuthn",
        },
        "type": "secp256k1",
      }
    `)
  })

  test('multiple limits', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await account.signKeyAuthorization(key, {
      chainId: BigInt(client.chain!.id),
      expiry: 1234567890,
      limits: [
        {
          token: '0x20c0000000000000000000000000000000000001',
          limit: Value.from('10', 6),
        },
        {
          token: '0x20c0000000000000000000000000000000000002',
          limit: Value.from('20', 6),
        },
      ],
    })
    const { chainId: _, ...rest } = authorization
    expect(rest).toMatchInlineSnapshot(`
      {
        "address": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "expiry": 1234567890,
        "limits": [
          {
            "limit": 10000000n,
            "token": "0x20c0000000000000000000000000000000000001",
          },
          {
            "limit": 20000000n,
            "token": "0x20c0000000000000000000000000000000000002",
          },
        ],
        "scopes": undefined,
        "signature": {
          "signature": {
            "r": 15118012128001996683018315003630474892756625926769093217670340734112621258206n,
            "s": 9846096404778268706849137297387174675378165069700486701094627436587941070449n,
            "yParity": 1,
          },
          "type": "secp256k1",
        },
        "type": "secp256k1",
      }
    `)
  })

  test('periodic limit', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await account.signKeyAuthorization(key, {
      chainId: BigInt(client.chain!.id),
      expiry: 1234567890,
      limits: [
        {
          token: '0x20c0000000000000000000000000000000000001',
          limit: Value.from('10', 6),
          period: Period.days(1),
        },
      ],
    })
    const { chainId: _, ...rest } = authorization
    expect(rest.limits).toMatchInlineSnapshot(`
      [
        {
          "limit": 10000000n,
          "period": 86400,
          "token": "0x20c0000000000000000000000000000000000001",
        },
      ]
    `)
  })

  test('scopes', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await account.signKeyAuthorization(key, {
      chainId: BigInt(client.chain!.id),
      expiry: 1234567890,
      scopes: [
        Scopes.target('0x20c0000000000000000000000000000000000001').any(),
        Scopes.tip20('0x20c0000000000000000000000000000000000002').transfer(),
        Scopes.tip20('0x20c0000000000000000000000000000000000003').transfer({
          recipients: ['0x0000000000000000000000000000000000000001'],
        }),
      ],
    })
    const { chainId: _, ...rest } = authorization
    expect(rest.scopes).toMatchInlineSnapshot(`
      [
        {
          "address": "0x20c0000000000000000000000000000000000001",
          "selector": undefined,
        },
        {
          "address": "0x20c0000000000000000000000000000000000002",
          "selector": "0xa9059cbb",
        },
        {
          "address": "0x20c0000000000000000000000000000000000003",
          "recipients": [
            "0x0000000000000000000000000000000000000001",
          ],
          "selector": "0xa9059cbb",
        },
      ]
    `)
  })

  test('periodic limits + scopes', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await account.signKeyAuthorization(key, {
      chainId: BigInt(client.chain!.id),
      expiry: 1234567890,
      limits: [
        {
          token: '0x20c0000000000000000000000000000000000001',
          limit: Value.from('10', 6),
          period: Period.hours(1),
        },
      ],
      scopes: [
        {
          address: '0x20c0000000000000000000000000000000000001',
          selector: '0xa9059cbb',
        },
        Scopes.tip20('0x20c0000000000000000000000000000000000001').transfer(),
      ],
    })
    const { chainId: _, ...rest } = authorization
    expect(rest.limits).toMatchInlineSnapshot(`
      [
        {
          "limit": 10000000n,
          "period": 3600,
          "token": "0x20c0000000000000000000000000000000000001",
        },
      ]
    `)
    expect(rest.scopes).toMatchInlineSnapshot(`
      [
        {
          "address": "0x20c0000000000000000000000000000000000001",
          "selector": "0xa9059cbb",
        },
        {
          "address": "0x20c0000000000000000000000000000000000001",
          "selector": "0xa9059cbb",
        },
      ]
    `)
  })

  test('format: { address, type }', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await Account.signKeyAuthorization(account, {
      chainId: BigInt(client.chain!.id),
      key: { address: key.accessKeyAddress, type: 'secp256k1' },
      expiry: 1234567890,
    })
    expect(authorization.address.toLowerCase()).toBe(
      key.accessKeyAddress.toLowerCase(),
    )
    expect(authorization.type).toBe('secp256k1')
  })

  test('format: { publicKey, type }', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const publicKey = Secp256k1.getPublicKey({
      privateKey: privateKey_secp256k1,
    })
    const expectedAddress = Address.fromPublicKey(publicKey)

    const authorization = await Account.signKeyAuthorization(account, {
      chainId: BigInt(client.chain!.id),
      key: {
        publicKey: PublicKey.toHex(publicKey, { includePrefix: false }),
        type: 'secp256k1',
      },
      expiry: 1234567890,
    })
    expect(authorization.address.toLowerCase()).toBe(
      expectedAddress.toLowerCase(),
    )
    expect(authorization.type).toBe('secp256k1')
  })
})

describe('resolveAccessKey', () => {
  test('format: { accessKeyAddress, keyType }', () => {
    const result = Account.resolveAccessKey({
      accessKeyAddress: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      keyType: 'secp256k1',
    })
    expect(result).toEqual({
      accessKeyAddress: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      keyType: 'secp256k1',
    })
  })

  test('format: { address, type }', () => {
    const result = Account.resolveAccessKey({
      address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      type: 'p256',
    })
    expect(result).toEqual({
      accessKeyAddress: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      keyType: 'p256',
    })
  })

  test('format: { publicKey, type }', () => {
    const publicKey = P256.getPublicKey({ privateKey: privateKey_p256 })
    const expectedAddress = Address.fromPublicKey(publicKey)
    const result = Account.resolveAccessKey({
      publicKey: PublicKey.toHex(publicKey, { includePrefix: false }),
      type: 'p256',
    })
    expect(result).toEqual({
      accessKeyAddress: expectedAddress,
      keyType: 'p256',
    })
  })

  test('format: AccessKeyAccount', () => {
    const rootAccount = Account.fromSecp256k1(privateKey_secp256k1)
    const accessKey = Account.fromSecp256k1(
      '0x06a952d58c24d287245276dd8b4272d82a921d27d90874a6c27a3bc19ff4bfde',
      { access: rootAccount },
    )
    const result = Account.resolveAccessKey(accessKey)
    expect(result).toEqual({
      accessKeyAddress: accessKey.accessKeyAddress,
      keyType: 'secp256k1',
    })
  })
})

describe('signKeyAuthorization (instance): alternative key formats', () => {
  test('format: { address, type }', async () => {
    const rootAccount = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromP256(privateKey_p256, { access: rootAccount })

    const authorization = await rootAccount.signKeyAuthorization(
      { address: key.accessKeyAddress, type: 'p256' },
      {
        chainId: BigInt(client.chain!.id),
        expiry: 1234567890,
      },
    )
    expect(authorization.address.toLowerCase()).toBe(
      key.accessKeyAddress.toLowerCase(),
    )
    expect(authorization.type).toBe('p256')
  })

  test('format: { publicKey, type }', async () => {
    const rootAccount = Account.fromSecp256k1(privateKey_secp256k1)
    const publicKey = P256.getPublicKey({ privateKey: privateKey_p256 })
    const expectedAddress = Address.fromPublicKey(publicKey)

    const authorization = await rootAccount.signKeyAuthorization(
      {
        publicKey: PublicKey.toHex(publicKey, { includePrefix: false }),
        type: 'p256',
      },
      {
        chainId: BigInt(client.chain!.id),
        expiry: 1234567890,
      },
    )
    expect(authorization.address.toLowerCase()).toBe(
      expectedAddress.toLowerCase(),
    )
    expect(authorization.type).toBe('p256')
  })
})

describe('signKeyAuthorization (standalone)', () => {
  test('default', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await Account.signKeyAuthorization(account, {
      chainId: BigInt(client.chain!.id),
      key,
      expiry: 1234567890,
      limits: [
        {
          token: '0x20c0000000000000000000000000000000000001',
          limit: Value.from('10', 6),
        },
      ],
    })
    const { chainId: _, ...rest } = authorization
    expect(rest).toMatchInlineSnapshot(`
      {
        "address": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "expiry": 1234567890,
        "limits": [
          {
            "limit": 10000000n,
            "token": "0x20c0000000000000000000000000000000000001",
          },
        ],
        "scopes": undefined,
        "signature": {
          "signature": {
            "r": 27500180303491826355348882979551066035208667565690648180381706167647002605946n,
            "s": 11396346575491751663729016480092549802690434016402533853617549759994413767273n,
            "yParity": 1,
          },
          "type": "secp256k1",
        },
        "type": "secp256k1",
      }
    `)
  })

  test('periodic limit', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await Account.signKeyAuthorization(account, {
      chainId: BigInt(client.chain!.id),
      key,
      expiry: 1234567890,
      limits: [
        {
          token: '0x20c0000000000000000000000000000000000001',
          limit: Value.from('10', 6),
          period: Period.days(1),
        },
      ],
    })
    const { chainId: _, ...rest } = authorization
    expect(rest.limits).toMatchInlineSnapshot(`
      [
        {
          "limit": 10000000n,
          "period": 86400,
          "token": "0x20c0000000000000000000000000000000000001",
        },
      ]
    `)
  })

  test('scopes', async () => {
    const account = Account.fromSecp256k1(privateKey_secp256k1)
    const key = Account.fromSecp256k1(privateKey_secp256k1, {
      access: account,
    })

    const authorization = await Account.signKeyAuthorization(account, {
      chainId: BigInt(client.chain!.id),
      key,
      scopes: [
        Scopes.tip20('0x20c0000000000000000000000000000000000001').transfer({
          recipients: ['0x0000000000000000000000000000000000000001'],
        }),
      ],
    })
    const { chainId: _, ...rest } = authorization
    expect(rest.scopes).toMatchInlineSnapshot(`
      [
        {
          "address": "0x20c0000000000000000000000000000000000001",
          "recipients": [
            "0x0000000000000000000000000000000000000001",
          ],
          "selector": "0xa9059cbb",
        },
      ]
    `)
  })
})

describe('fromConfig (access key)', () => {
  test('default', async () => {
    const parent = accounts[0]
    const accessKey = Account.fromConfig(
      {
        owners: [accounts[2], accounts[3]],
        salt: toHex(0x111101, { size: 32 }),
        threshold: 2,
      },
      { access: parent },
    )

    await Actions.accessKey.authorizeSync(client, {
      account: parent,
      accessKey,
      feeToken,
    })
    const metadata = await Actions.accessKey.getMetadata(client, {
      account: parent,
      accessKey,
    })
    expect({
      address: metadata.address,
      isRevoked: metadata.isRevoked,
      keyType: metadata.keyType,
    }).toMatchInlineSnapshot(`
      {
        "address": "0x09955820428827002C2e93aB82F558E380D0D286",
        "isRevoked": false,
        "keyType": "configurable",
      }
    `)

    const receipt = await sendTransactionSync(client, {
      account: accessKey,
      calls: [{ to, value: 0n }],
      feeToken,
    })
    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(parent.address.toLowerCase())

    const { signature } = await getTransaction(client, {
      hash: receipt.transactionHash,
    })
    if (signature?.type !== 'keychain') throw new Error('Expected keychain.')
    if (signature.inner.type !== 'configurable')
      throw new Error('Expected a configurable inner signature.')
    expect({
      account: signature.inner.account,
      approvals: signature.inner.signatures.length,
      userAddress: signature.userAddress,
      version: signature.version,
    }).toMatchInlineSnapshot(`
      {
        "account": "0x09955820428827002c2e93ab82f558e380d0d286",
        "approvals": 2,
        "userAddress": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "version": "v2",
      }
    `)
  })

  test('behavior: same-transaction authorization', async () => {
    const parent = accounts[0]
    const teamConfig = {
      owners: [accounts[5], accounts[6]],
      salt: toHex(0x111102, { size: 32 }),
      threshold: 1,
    }
    const team = Account.fromConfig(teamConfig)
    const accessKey = Account.fromConfig(teamConfig, { access: parent })

    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account: parent,
      accessKey,
    })
    expect({
      address: keyAuthorization.address,
      type: keyAuthorization.type,
    }).toMatchInlineSnapshot(`
      {
        "address": "0xF301102674df2EAF53b2E9DC684b5160ac1B0563",
        "type": "configurable",
      }
    `)

    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      feeToken,
      keyAuthorization,
      to,
      value: 0n,
    })
    expect(request.accountSimulation?.signer).toBe(team.address)

    const receipt = await sendRawTransactionSync(client, {
      serializedTransaction: await signTransaction(client, request),
    })
    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(parent.address.toLowerCase())
  })

  test('behavior: attaches its key authorization until the chain registers it', async () => {
    const parent = accounts[0]
    const teamConfig = {
      owners: [accounts[8]],
      salt: toHex(0x111103, { size: 32 }),
    }
    const team = Account.fromConfig(teamConfig)
    const keyAuthorization = await Actions.accessKey.signAuthorization(client, {
      account: parent,
      accessKey: { address: team.address, type: 'configurable' },
    })
    const accessKey = Account.fromConfig(teamConfig, {
      access: parent,
      keyAuthorization,
    })

    const first = await prepareTransactionRequest(client, {
      account: accessKey,
      calls: [{ to, value: 0n }],
      feeToken,
    })
    expect(first.keyAuthorization?.address).toBe(team.address)
    const receipt = await sendRawTransactionSync(client, {
      serializedTransaction: await signTransaction(client, first),
    })
    expect(receipt.status).toBe('success')

    const second = await prepareTransactionRequest(client, {
      account: accessKey,
      calls: [{ to, value: 0n }],
      feeToken,
    })
    expect(second.keyAuthorization).toBeUndefined()
  })

  test('behavior: external owner approvals', async () => {
    const parent = accounts[0]
    const owner_external = accounts[11]
    const accessKey = Account.fromConfig(
      {
        owners: [accounts[10], owner_external.address],
        salt: toHex(0x111104, { size: 32 }),
        threshold: 2,
      },
      { access: parent },
    )
    await Actions.accessKey.authorizeSync(client, {
      account: parent,
      accessKey,
      feeToken,
    })

    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      calls: [{ to, value: 0n }],
      feeToken,
    })
    const approval = await signTransaction(client, {
      ...request,
      account: owner_external,
    })
    const receipt = await sendTransactionSync(client, {
      ...request,
      signatures: [approval],
    })

    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(parent.address.toLowerCase())
  })

  test('behavior: owner approval', async () => {
    const parent = accounts[0]
    const owner_1 = accounts[13]
    const owner_2 = accounts[14]
    const accessKey = Account.fromConfig(
      {
        owners: [owner_1.address, owner_2.address],
        salt: toHex(0x111105, { size: 32 }),
        threshold: 2,
      },
      { access: parent },
    )
    await Actions.accessKey.authorizeSync(client, {
      account: parent,
      accessKey,
      feeToken,
    })

    const request = await prepareTransactionRequest(client, {
      account: accessKey,
      calls: [{ to, value: 0n }],
      feeToken,
    })
    const signatures = await Promise.all(
      [owner_1, owner_2].map((owner) =>
        signTransaction(client, { ...request, owner } as never),
      ),
    )
    const receipt = await sendTransactionSync(client, {
      ...request,
      signatures,
    })

    expect(receipt.status).toBe('success')
    expect(receipt.from).toBe(parent.address.toLowerCase())
  })

  test('behavior: verifyHash', async () => {
    const parent = accounts[0]
    const accessKey = Account.fromConfig(
      {
        owners: [accounts[16], accounts[17]],
        salt: toHex(0x111106, { size: 32 }),
        threshold: 2,
      },
      { access: parent },
    )
    await Actions.accessKey.authorizeSync(client, {
      account: parent,
      accessKey,
      feeToken,
    })

    const hash = hashMessage('hello')
    const signature = await accessKey.signMessage({ message: 'hello' })
    const verify = (hash: `0x${string}`) =>
      verifyHash(client, {
        address: parent.address,
        hash,
        mode: 'allowAccessKey',
        signature,
      })

    expect(SignatureEnvelope.from(signature).type).toBe('keychain')
    expect(await verify(hash)).toBe(true)
    expect(await verify(hashMessage('goodbye'))).toBe(false)

    await Actions.accessKey.revokeSync(client, {
      account: parent,
      accessKey,
      feeToken,
    })
    expect(await verify(hash)).toBe(false)
  })

  test('behavior: verifyHash rejects an unauthorized configurable access key', async () => {
    const parent = accounts[0]
    const accessKey = Account.fromConfig(
      {
        owners: [accounts[19]],
        salt: toHex(0x111107, { size: 32 }),
      },
      { access: parent },
    )

    const hash = hashMessage('hello')
    expect(
      await verifyHash(client, {
        address: parent.address,
        hash,
        mode: 'allowAccessKey',
        signature: await accessKey.sign({ hash }),
      }),
    ).toBe(false)
  })

  test('behavior: verifyHash rejects a grant of another key type', async () => {
    const parent = accounts[0]
    const teamConfig = {
      owners: [accounts[20]],
      salt: toHex(0x111109, { size: 32 }),
    }
    const team = Account.fromConfig(teamConfig)
    await Actions.accessKey.authorizeSync(client, {
      account: parent,
      accessKey: { address: team.address, type: 'secp256k1' },
      feeToken,
    })
    const accessKey = Account.fromConfig(teamConfig, { access: parent })

    const hash = hashMessage('hello')
    expect(
      await verifyHash(client, {
        address: parent.address,
        hash,
        mode: 'allowAccessKey',
        signature: await accessKey.sign({ hash }),
      }),
    ).toBe(false)
  })

  test('behavior: verifyHash accepts a migrated delegate whatever key type its grant stores', async () => {
    const parent = accounts[0]
    const privateKey = generatePrivateKey()
    const root = Account.fromSecp256k1(privateKey)
    const owner = Account.fromSecp256k1(generatePrivateKey())
    await Actions.token.transferSync(client, {
      account: parent,
      amount: { formatted: '100' },
      to: root.address,
      token: feeToken,
    })
    await Actions.accessKey.authorizeSync(client, {
      account: parent,
      accessKey: { address: root.address, type: 'secp256k1' },
      feeToken,
    })
    await Actions.accounts.upgradeSync(client, {
      account: root,
      feeToken,
      owners: [{ owner: owner.address, weight: 1 }],
      threshold: 1,
    })
    const hash = hashMessage('hello')
    const verify = async (account: Account.AccessKeyAccount) =>
      verifyHash(client, {
        address: parent.address,
        hash,
        mode: 'allowAccessKey',
        signature: await account.sign({ hash }),
      })

    expect({
      delegate: await verify(
        Account.fromConfig(
          {
            address: root.address,
            kind: 'upgraded',
            owners: [owner],
            threshold: 1,
          },
          { access: parent },
        ),
      ),
      retiredRoot: await verify(
        Account.fromSecp256k1(privateKey, { access: parent }),
      ),
    }).toMatchInlineSnapshot(`
      {
        "delegate": true,
        "retiredRoot": false,
      }
    `)
  })

  test('behavior: verifyHash rejects an inner signature of another key type', async () => {
    const parent = accounts[0]
    const privateKey = generatePrivateKey()
    const accessKey = Account.fromSecp256k1(privateKey, { access: parent })
    await Actions.accessKey.authorizeSync(client, {
      account: parent,
      accessKey: { address: accessKey.accessKeyAddress, type: 'p256' },
      feeToken,
    })

    const hash = hashMessage('hello')
    expect(
      await verifyHash(client, {
        address: parent.address,
        hash,
        mode: 'allowAccessKey',
        signature: await accessKey.sign({ hash }),
      }),
    ).toBe(false)
  })
})

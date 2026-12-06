import { Address, P256 } from 'ox'
import * as Json from 'ox/Json'
import {
  AccountConfig,
  AccountOperation,
  KeyAuthorization,
  SignatureEnvelope,
  TxEnvelopeTempo,
} from 'ox/tempo'
import { Store } from 'viem/tempo'
import { describe, expect, test } from 'vitest'
import * as Operation from './Operation.js'
import { parseApproval } from './Signature.js'

const owners = [1n, 2n]
  .map((value, index) => {
    const publicKey = P256.getPublicKey({
      privateKey: `0x${value.toString(16).padStart(64, '0')}`,
    })
    return {
      address: Address.fromPublicKey(publicKey),
      signature: SignatureEnvelope.serialize({
        prehash: false,
        publicKey,
        signature: { r: BigInt(index * 2 + 1), s: BigInt(index * 2 + 2) },
        type: 'p256',
      }),
    }
  })
  .sort((a, b) => a.address.localeCompare(b.address))
const initialConfig = AccountConfig.from({
  owners: owners.map((owner) => ({ owner: owner.address, weight: 1 })),
  threshold: 2,
})
const account = AccountConfig.getAddress(initialConfig)
const config = AccountConfig.from({ ...initialConfig, version: 1n })
const transaction = TxEnvelopeTempo.serialize(
  TxEnvelopeTempo.from({
    calls: [{ data: '0x1234', to: owners[0]!.address }],
    chainId: 4217,
  }),
)
const hash = AccountConfig.getSignPayload({
  account,
  config,
  payload: TxEnvelopeTempo.getSignPayload(
    TxEnvelopeTempo.deserialize(transaction),
  ),
})
const base = {
  account,
  approvals: [owners[0]!.signature],
  config,
  createdAt: 1,
  signatureCount: 1,
  threshold: 2,
  updatedAt: 2,
  weight: 1,
} as const
const operation = AccountOperation.from({
  ...base,
  hash,
  status: 'pending',
  transaction,
  type: 'transaction',
})
const otherTransaction = TxEnvelopeTempo.serialize(
  TxEnvelopeTempo.from({
    calls: [{ data: '0x5678', to: owners[1]!.address }],
    chainId: 4217,
  }),
)
const otherOperation = AccountOperation.from({
  ...base,
  hash: AccountConfig.getSignPayload({
    account,
    config,
    payload: TxEnvelopeTempo.getSignPayload(
      TxEnvelopeTempo.deserialize(otherTransaction),
    ),
  }),
  status: 'pending',
  transaction: otherTransaction,
  type: 'transaction',
})
const keyAuthorization = KeyAuthorization.serialize(
  KeyAuthorization.from({
    account,
    address: '0x3333333333333333333333333333333333333333',
    chainId: 4217n,
    isAdmin: false,
    type: 'secp256k1',
  }),
)
const keyAuthorizationOperation = AccountOperation.from({
  ...base,
  hash: AccountConfig.getSignPayload({
    account,
    config,
    payload: KeyAuthorization.getSignPayload(
      KeyAuthorization.deserialize(keyAuthorization),
    ),
  }),
  keyAuthorization,
  status: 'pending',
  type: 'keyAuthorization',
})
const keyAuthorizationSuccess = AccountOperation.from({
  ...keyAuthorizationOperation,
  approvals: owners.map((owner) => owner.signature),
  keyAuthorization: KeyAuthorization.serialize(
    KeyAuthorization.from(KeyAuthorization.deserialize(keyAuthorization), {
      signature: SignatureEnvelope.from({
        account,
        config,
        signatures: owners.map((owner) => parseApproval(owner.signature)),
      }),
    }),
  ),
  signatureCount: 2,
  status: 'success',
  weight: 2,
})

describe('read', () => {
  test('default', async () => {
    const store = Store.memory()
    await Operation.update(store, hash, () => operation)

    expect(await Operation.read(store, hash)).toMatchInlineSnapshot(
      {
        approvals: [expect.any(String)],
        transaction: expect.any(String),
      },
      `
      {
        "account": "0x5d87e302aaf85f93c447bcad31f7214c010f4e7c",
        "approvals": [
          Any<String>,
        ],
        "config": {
          "owners": [
            {
              "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
              "weight": 1,
            },
            {
              "owner": "0xd3a9f047ad43d7e2e4e7e491f1fe2e657a2651b6",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 2,
          "version": 1n,
        },
        "createdAt": 1,
        "hash": "0xf787467f557d19f95630d1d8ae2b0fe26118fc3e4171df3a3acaf5fdaa91c81e",
        "signatureCount": 1,
        "status": "pending",
        "threshold": 2,
        "transaction": Any<String>,
        "type": "transaction",
        "updatedAt": 2,
        "weight": 1,
      }
    `,
    )
  })

  test('behavior: unknown operation', async () => {
    await expect(Operation.read(Store.memory(), hash)).resolves.toBeNull()
  })

  test('error: mismatched operation hash', async () => {
    const store = Store.memory()
    await store.setItem(
      `configurableAccount:operation:${hash}`,
      Json.stringify(otherOperation),
    )

    await expect(Operation.read(store, hash)).rejects.toThrowError(
      Operation.InvalidStoreValueError,
    )
  })

  test('behavior: key authorization operation', async () => {
    const store = Store.memory()
    await Operation.update(
      store,
      keyAuthorizationOperation.hash,
      () => keyAuthorizationOperation,
    )

    expect(
      await Operation.read(store, keyAuthorizationOperation.hash),
    ).toMatchInlineSnapshot(
      {
        approvals: [expect.any(String)],
        keyAuthorization: expect.any(String),
      },
      `
      {
        "account": "0x5d87e302aaf85f93c447bcad31f7214c010f4e7c",
        "approvals": [
          Any<String>,
        ],
        "config": {
          "owners": [
            {
              "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
              "weight": 1,
            },
            {
              "owner": "0xd3a9f047ad43d7e2e4e7e491f1fe2e657a2651b6",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 2,
          "version": 1n,
        },
        "createdAt": 1,
        "hash": "0xb706833bac5a516beb4d1f0eed47e230d95e3aa532e3c44d69a9b54e04bf366e",
        "keyAuthorization": Any<String>,
        "signatureCount": 1,
        "status": "pending",
        "threshold": 2,
        "type": "keyAuthorization",
        "updatedAt": 2,
        "weight": 1,
      }
    `,
    )
  })

  test('behavior: successful key authorization operation', async () => {
    const store = Store.memory()
    await Operation.update(
      store,
      keyAuthorizationSuccess.hash,
      () => keyAuthorizationSuccess,
    )

    expect(
      await Operation.read(store, keyAuthorizationSuccess.hash),
    ).toMatchInlineSnapshot(
      {
        approvals: [expect.any(String), expect.any(String)],
        keyAuthorization: expect.any(String),
      },
      `
      {
        "account": "0x5d87e302aaf85f93c447bcad31f7214c010f4e7c",
        "approvals": [
          Any<String>,
          Any<String>,
        ],
        "config": {
          "owners": [
            {
              "owner": "0x288f0cd85005f34168f731a468aef268c2f9456f",
              "weight": 1,
            },
            {
              "owner": "0xd3a9f047ad43d7e2e4e7e491f1fe2e657a2651b6",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 2,
          "version": 1n,
        },
        "createdAt": 1,
        "hash": "0xb706833bac5a516beb4d1f0eed47e230d95e3aa532e3c44d69a9b54e04bf366e",
        "keyAuthorization": Any<String>,
        "signatureCount": 2,
        "status": "success",
        "threshold": 2,
        "type": "keyAuthorization",
        "updatedAt": 2,
        "weight": 2,
      }
    `,
    )
  })
})

describe('update', () => {
  test('behavior: retries compare-and-set conflicts', async () => {
    const memory = Store.memory()
    let conflict = true
    const store = Store.from({
      async compareAndSet(key, expected, value, options) {
        if (conflict) {
          conflict = false
          return false
        }
        return await memory.compareAndSet(key, expected, value, options)
      },
      getItem: (key) => memory.getItem(key),
      removeItem: (key) => memory.removeItem(key),
      setItem: (key, value) => memory.setItem(key, value),
    })

    await expect(
      Operation.update(store, hash, () => operation),
    ).resolves.toStrictEqual(operation)
    await expect(Operation.read(store, hash)).resolves.toStrictEqual(operation)
  })

  test('behavior: expires incomplete operations', async () => {
    const memory = Store.memory()
    const expirations: (number | undefined)[] = []
    const store = Store.from({
      compareAndSet(key, expected, value, options) {
        expirations.push(options?.expiresAt)
        return memory.compareAndSet(key, expected, value, options)
      },
      getItem: (key) => memory.getItem(key),
      removeItem: (key) => memory.removeItem(key),
      setItem: (key, value) => memory.setItem(key, value),
    })
    const before = Date.now()

    await Operation.update(store, hash, () => operation)
    await Operation.update(store, hash, () =>
      AccountOperation.from({
        ...operation,
        approvals: owners.map((owner) => owner.signature),
        signatureCount: 2,
        status: 'success',
        transactionHash: `0x${'aa'.repeat(32)}`,
        weight: 2,
      }),
    )

    expect(expirations[0]).toBeGreaterThanOrEqual(
      before + 30 * 24 * 60 * 60 * 1_000,
    )
    expect(expirations[1]).toBeUndefined()
  })

  test('error: repeated compare-and-set conflicts', async () => {
    const store = Store.from({
      compareAndSet: async () => false,
      getItem: async () => null,
      removeItem() {},
      setItem() {},
    })

    await expect(
      Operation.update(store, hash, () => operation),
    ).rejects.toMatchObject({
      name: 'Accounts.Operation.StoreConflictError',
      shortMessage:
        'Account operation could not be updated after repeated conflicts.',
    })
  })

  test('error: stored operation hash does not match', async () => {
    const store = Store.from({
      compareAndSet: async () => true,
      getItem: async () => Json.stringify(otherOperation),
      removeItem() {},
      setItem() {},
    })

    await expect(
      Operation.update(store, hash, () => operation),
    ).rejects.toThrowError(Operation.InvalidStoreValueError)
  })

  test('error: updated operation hash does not match', async () => {
    await expect(
      Operation.update(Store.memory(), hash, () => otherOperation),
    ).rejects.toThrowError(Operation.InvalidStoreValueError)
  })

  test('error: updated operation payload does not match hash', async () => {
    await expect(
      Operation.update(Store.memory(), hash, () => ({
        ...operation,
        transaction: otherTransaction,
      })),
    ).rejects.toThrowError(Operation.InvalidStoreValueError)
  })

  test('error: update callback error', async () => {
    const error = new Error('Invalid approval.')

    await expect(
      Operation.update(Store.memory(), hash, () => {
        throw error
      }),
    ).rejects.toBe(error)
  })
})

describe('submission', () => {
  const submissionId = `0x${'11'.repeat(32)}` as const

  test('behavior: persists a final serialized transaction', async () => {
    const store = Store.memory()
    const signed = AccountOperation.serializeTransaction(operation, {
      approvals: operation.approvals,
    })

    await Operation.writeSubmission(store, hash, submissionId, signed)

    expect(
      await Operation.readSubmission(store, operation, submissionId),
    ).toMatchInlineSnapshot(
      `"0xfe7739a4a589e9adc7a4eaf18d70694020ab217de7964b3e41f19395b70c5965"`,
    )
  })

  test('behavior: removes a persisted transaction', async () => {
    const store = Store.memory()
    const signed = AccountOperation.serializeTransaction(operation, {
      approvals: operation.approvals,
    })
    await Operation.writeSubmission(store, hash, submissionId, signed)

    await Operation.removeSubmission(store, hash, submissionId)

    await expect(
      Operation.readSubmission(store, operation, submissionId),
    ).resolves.toMatchInlineSnapshot(`null`)
  })

  test('behavior: unknown submission', async () => {
    await expect(
      Operation.readSubmission(Store.memory(), operation, submissionId),
    ).resolves.toBeNull()
  })

  test('error: submission belongs to another operation', async () => {
    const store = Store.memory()
    const signed = AccountOperation.serializeTransaction(otherOperation, {
      approvals: otherOperation.approvals,
    })
    await Operation.writeSubmission(store, hash, submissionId, signed)

    await expect(
      Operation.readSubmission(store, operation, submissionId),
    ).rejects.toThrowError(Operation.InvalidStoreValueError)
  })

  test('error: refuses an unsigned transaction', async () => {
    await expect(
      Operation.writeSubmission(
        Store.memory(),
        hash,
        submissionId,
        transaction,
      ),
    ).rejects.toThrowError(Operation.InvalidStoreValueError)
  })

  test.each(['{}', transaction])(
    'error: malformed submission %#',
    async (value) => {
      const store = Store.memory()
      await store.setItem(
        `configurableAccount:submission:${hash}:${submissionId}`,
        value,
      )

      await expect(
        Operation.readSubmission(store, operation, submissionId),
      ).rejects.toThrowError(Operation.InvalidStoreValueError)
    },
  )
})

describe('pending index', () => {
  const options = { account, chainId: 4217 }
  const alice = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
  const bob = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
  const pending = (
    index: number,
    validBefore?: number | undefined,
    config_: AccountConfig.Config = config,
  ) => {
    const transaction = TxEnvelopeTempo.serialize(
      TxEnvelopeTempo.from({
        calls: [
          {
            data: `0x${index.toString(16).padStart(8, '0')}`,
            to: owners[0]!.address,
          },
        ],
        chainId: 4217,
        validBefore,
      }),
    )
    return AccountOperation.from({
      ...base,
      config: config_,
      createdAt: index,
      hash: AccountConfig.getSignPayload({
        account,
        config: config_,
        payload: TxEnvelopeTempo.getSignPayload(
          TxEnvelopeTempo.deserialize(transaction),
        ),
      }),
      status: 'pending',
      transaction,
      type: 'transaction',
      updatedAt: index,
    })
  }
  const createdAts = async (store: Store.Store) =>
    (await Operation.readPending(store, options)).map(
      ([, createdAt]) => createdAt,
    )

  test('behavior: orders by creation time regardless of write order', async () => {
    const store = Store.memory()

    for (const index of [2, 1, 3, 1])
      await Operation.addPending(store, {
        ...options,
        createdAt: index,
        hash: pending(index).hash,
        proposer: alice,
        version: 1n,
      })

    expect(await createdAts(store)).toMatchInlineSnapshot(`
      [
        1,
        2,
        3,
      ]
    `)
  })

  test('behavior: keeps a recreated operation indexed after a stale removal', async () => {
    const store = Store.memory()
    const { hash } = pending(1)

    await Operation.addPending(store, {
      ...options,
      createdAt: 1,
      hash,
      proposer: alice,
      version: 1n,
    })
    await Operation.addPending(store, {
      ...options,
      createdAt: 5,
      hash,
      proposer: alice,
      version: 1n,
    })
    await Operation.removePending(store, {
      ...options,
      entries: [{ createdAt: 1, hash }],
    })
    // A stalled writer from the expired generation resumes.
    await Operation.addPending(store, {
      ...options,
      createdAt: 1,
      hash,
      proposer: alice,
      version: 1n,
    })

    expect(await createdAts(store)).toMatchInlineSnapshot(`
      [
        5,
      ]
    `)
  })

  test('behavior: keeps the most recently created live operations at the bound', async () => {
    const store = Store.memory()
    const add = async (index: number) => {
      const operation = pending(index)
      await Operation.update(store, operation.hash, () => operation)
      await Operation.addPending(store, {
        ...options,
        createdAt: index,
        hash: operation.hash,
        proposer: alice,
        version: 1n,
      })
    }
    const summarize = async () => {
      const values = await createdAts(store)
      return values.length > 3
        ? [values.length, values[0], values.at(-1)]
        : values
    }
    for (let index = 1; index <= 33; index++) await add(index)

    const full = await summarize()
    await Operation.addPending(store, {
      ...options,
      createdAt: 1,
      hash: pending(1).hash,
      proposer: alice,
      version: 1n,
    })
    const readded = await summarize()
    // 3 to 31 expire, 32 reaches quorum without leaving the index, and 33
    // cannot be read.
    for (let index = 3; index <= 31; index++)
      await store.removeItem(
        `configurableAccount:operation:${pending(index).hash.toLowerCase()}`,
      )
    await Operation.update(store, pending(32).hash, (current) =>
      AccountOperation.from({
        ...current!,
        approvals: owners.map((owner) => owner.signature),
        signatureCount: 2,
        weight: 2,
      }),
    )
    await store.setItem(
      `configurableAccount:operation:${pending(33).hash.toLowerCase()}`,
      'invalid',
    )
    await add(34)

    expect({ full, readded, live: await summarize() }).toMatchInlineSnapshot(`
      {
        "full": [
          32,
          2,
          33,
        ],
        "live": [
          2,
          33,
          34,
        ],
        "readded": [
          32,
          2,
          33,
        ],
      }
    `)
  })

  test('behavior: evicts from the owner with the most proposals at the bound', async () => {
    const store = Store.memory()
    const add = async (index: number, proposer: `0x${string}`) => {
      const operation = pending(index)
      await Operation.update(store, operation.hash, () => operation)
      await Operation.addPending(store, {
        ...options,
        createdAt: index,
        hash: operation.hash,
        proposer,
        version: 1n,
      })
    }

    await add(1, bob)
    for (let index = 2; index <= 40; index++) await add(index, alice)
    const entries = await Operation.readPending(store, options)
    // Bob holds 1 to 16 and Alice 17 to 32, then Alice's next proposal ties them.
    const tied = Store.memory()
    for (let index = 1; index <= 33; index++) {
      const operation = pending(index)
      await Operation.update(tied, operation.hash, () => operation)
      await Operation.addPending(tied, {
        ...options,
        createdAt: index,
        hash: operation.hash,
        proposer: index <= 16 ? bob : alice,
        version: 1n,
      })
    }
    const tiedEntries = await Operation.readPending(tied, options)
    const oldest = Object.fromEntries(
      [alice, bob].map((owner) => [
        owner,
        tiedEntries.find(([, , proposer]) => proposer === owner)?.[1],
      ]),
    )

    expect([
      entries.length,
      entries
        .slice(0, 2)
        .map(([, createdAt, proposer]) => [createdAt, proposer]),
      oldest,
    ]).toMatchInlineSnapshot(`
      [
        32,
        [
          [
            1,
            "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
          ],
          [
            10,
            "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          ],
        ],
        {
          "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa": 18,
          "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb": 1,
        },
      ]
    `)
  })

  test('behavior: frees slots held under a replaced config at the bound', async () => {
    const store = Store.memory()
    for (let index = 1; index <= 33; index++) {
      // 33 is signed under the next config version.
      const operation =
        index === 33
          ? pending(
              index,
              undefined,
              AccountConfig.from({ ...config, version: 2n }),
            )
          : pending(index)
      await Operation.update(store, operation.hash, () => operation)
      await Operation.addPending(store, {
        ...options,
        createdAt: index,
        hash: operation.hash,
        proposer: alice,
        version: index === 33 ? 2n : 1n,
      })
    }

    expect(await createdAts(store)).toMatchInlineSnapshot(`
      [
        33,
      ]
    `)
  })

  test('behavior: frees slots held by operations past their signed deadline at the bound', async () => {
    const store = Store.memory()
    for (let index = 1; index <= 33; index++) {
      // 2 to 32 expired at their signed validBefore.
      const operation = pending(
        index,
        index >= 2 && index <= 32 ? 1 : undefined,
      )
      await Operation.update(store, operation.hash, () => operation)
      await Operation.addPending(store, {
        ...options,
        createdAt: index,
        hash: operation.hash,
        proposer: alice,
        version: 1n,
      })
    }

    expect(await createdAts(store)).toMatchInlineSnapshot(`
      [
        1,
        33,
      ]
    `)
  })

  test('behavior: keeps a full index when the incoming operation already settled', async () => {
    const store = Store.memory()
    for (let index = 1; index <= 33; index++) {
      const operation = pending(index)
      // 33 reached quorum through a concurrent approval before it is indexed.
      const stored =
        index === 33
          ? AccountOperation.from({
              ...operation,
              approvals: owners.map((owner) => owner.signature),
              signatureCount: 2,
              weight: 2,
            })
          : operation
      await Operation.update(store, operation.hash, () => stored)
      await Operation.addPending(store, {
        ...options,
        createdAt: index,
        hash: operation.hash,
        proposer: alice,
        version: 1n,
      })
    }
    const values = await createdAts(store)

    expect([values.length, values[0], values.at(-1)]).toMatchInlineSnapshot(`
      [
        32,
        1,
        32,
      ]
    `)
  })
})

describe('storage serialization', () => {
  test('behavior: round trip', async () => {
    const store = Store.memory()
    await Operation.update(store, hash, () => operation)

    await expect(Operation.read(store, hash)).resolves.toStrictEqual(operation)
  })

  test('error: oversized value', async () => {
    const oversizedTransaction = TxEnvelopeTempo.serialize(
      TxEnvelopeTempo.from({
        calls: [
          {
            data: `0x${'aa'.repeat(524_288)}`,
            to: owners[0]!.address,
          },
        ],
        chainId: 4217,
      }),
    )
    const oversized = AccountOperation.from({
      ...operation,
      hash: AccountConfig.getSignPayload({
        account,
        config,
        payload: TxEnvelopeTempo.getSignPayload(
          TxEnvelopeTempo.deserialize(oversizedTransaction),
        ),
      }),
      transaction: oversizedTransaction,
    })

    await expect(
      Operation.update(Store.memory(), oversized.hash, () => oversized),
    ).rejects.toThrowError(Operation.InvalidStoreValueError)

    const store = Store.memory()
    await store.setItem(
      `configurableAccount:operation:${hash}`,
      ' '.repeat(1_048_577),
    )
    await expect(Operation.read(store, hash)).rejects.toThrowError(
      Operation.InvalidStoreValueError,
    )
  })

  test('error: malformed value', async () => {
    const store = Store.memory()
    await store.setItem(`configurableAccount:operation:${hash}`, '{')

    await expect(Operation.read(store, hash)).rejects.toThrowError(
      Operation.InvalidStoreValueError,
    )
  })

  test.each([
    Json.stringify(otherOperation).replace(otherOperation.hash, hash),
    Json.stringify(keyAuthorizationOperation).replace(
      keyAuthorizationOperation.hash,
      hash,
    ),
  ])('error: operation payload does not match hash %#', async (value) => {
    const store = Store.memory()
    await store.setItem(`configurableAccount:operation:${hash}`, value)

    await expect(Operation.read(store, hash)).rejects.toThrowError(
      Operation.InvalidStoreValueError,
    )
  })
})

describe('InvalidStoreValueError', () => {
  test('default', () => {
    expect(new Operation.InvalidStoreValueError()).toMatchInlineSnapshot(`
      [Accounts.Operation.InvalidStoreValueError: Stored account operation is malformed or unsupported.

      Version: viem@x.y.z]
    `)
  })

  test('behavior: cause', () => {
    const cause = new Error('invalid value')
    const error = new Operation.InvalidStoreValueError({ cause })

    expect(error.cause).toBe(cause)
  })
})

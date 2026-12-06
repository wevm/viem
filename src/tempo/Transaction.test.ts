import { AccountConfig, SignatureEnvelope, TxEnvelopeTempo } from 'ox/tempo'
import { describe, expect, test } from 'vitest'
import { accounts, feeToken, getClient } from '~test/tempo/config.js'
import { prepareTransactionRequest, signTransaction } from '../actions/index.js'
import * as Transaction from './Transaction.js'

const client = getClient({
  account: accounts.at(0)!,
})

describe('getType', () => {
  test('behavior: calls', () => {
    expect(Transaction.getType({ calls: [{ to: '0x00' }] })).toBe('tempo')
  })

  test('behavior: feePayer', () => {
    expect(Transaction.getType({ feePayer: true })).toBe('tempo')
  })

  test('behavior: feeToken', () => {
    expect(Transaction.getType({ feeToken: '0x00' })).toBe('tempo')
  })

  test('behavior: keyAuthorization', () => {
    expect(Transaction.getType({ keyAuthorization: {} })).toBe('tempo')
  })

  test('behavior: accountSimulation', () => {
    expect(Transaction.getType({ accountSimulation: {} })).toBe('tempo')
  })

  test('behavior: nonceKey', () => {
    expect(Transaction.getType({ nonceKey: 1n })).toBe('tempo')
  })

  test('behavior: signature', () => {
    expect(Transaction.getType({ signature: {} })).toBe('tempo')
  })

  test('behavior: validBefore', () => {
    expect(Transaction.getType({ validBefore: 100 })).toBe('tempo')
  })

  test('behavior: validAfter', () => {
    expect(Transaction.getType({ validAfter: 100 })).toBe('tempo')
  })

  test('behavior: non-secp256k1 account keyType', () => {
    expect(Transaction.getType({ account: { keyType: 'p256' } })).toBe('tempo')
  })

  test('behavior: explicit type', () => {
    expect(Transaction.getType({ type: 'eip1559' })).toBe('eip1559')
  })

  test('behavior: infers type from transaction fields', () => {
    expect(Transaction.getType({ maxFeePerGas: 1n, chainId: 1 })).toBe(
      'eip1559',
    )
  })
})

describe('isTempo', () => {
  test('behavior: true for tempo transaction', () => {
    expect(Transaction.isTempo({ calls: [] })).toBe(true)
  })

  test('behavior: false for non-tempo transaction', () => {
    expect(Transaction.isTempo({ type: 'eip1559' })).toBe(false)
  })

  test('behavior: false when getType throws', () => {
    expect(Transaction.isTempo({})).toBe(false)
  })
})

describe('deserialize', () => {
  test('behavior: tempo transaction', async () => {
    const request = await prepareTransactionRequest(client, {
      to: '0x0000000000000000000000000000000000000000',
      feeToken,
    })
    const serialized = await signTransaction(client, request)
    const deserialized = Transaction.deserialize(serialized as `0x76${string}`)
    expect(deserialized.type).toBe('tempo')
    expect(deserialized.calls).toBeDefined()
  })

  test('behavior: tempo transaction in fee payer format', async () => {
    const request = await prepareTransactionRequest(client, {
      to: '0x0000000000000000000000000000000000000000',
      feePayer: true,
    })
    const serialized = await signTransaction(client, request)
    expect(serialized.startsWith('0x78')).toBe(true)
    const deserialized = Transaction.deserialize(serialized as `0x78${string}`)
    expect(deserialized.type).toBe('tempo')
    expect(
      (deserialized as { feePayerSignature: null }).feePayerSignature,
    ).toBeNull()
    expect(deserialized.from).toBe(accounts.at(0)!.address.toLowerCase())
  })

  test('behavior: non-tempo transaction', async () => {
    const { serializeTransaction } = await import(
      '../utils/transaction/serializeTransaction.js'
    )
    const serialized = serializeTransaction(
      {
        chainId: 1,
        to: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
        maxFeePerGas: 1000000000n,
        maxPriorityFeePerGas: 1000000000n,
        gas: 21000n,
        nonce: 0,
        type: 'eip1559',
      },
      {
        r: '0x0000000000000000000000000000000000000000000000000000000000000001',
        s: '0x0000000000000000000000000000000000000000000000000000000000000001',
        yParity: 0,
      },
    )
    const deserialized = Transaction.deserialize(serialized)
    expect(deserialized.type).toBe('eip1559')
  })
})

describe('serialize', () => {
  test('behavior: tempo transaction', async () => {
    const serialized = await Transaction.serialize({
      chainId: 1,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      feeToken,
    })
    expect(serialized.startsWith('0x76')).toBe(true)
  })

  test('behavior: tempo transaction with signature', async () => {
    const serialized = await Transaction.serialize(
      {
        chainId: 1,
        calls: [{ to: '0x0000000000000000000000000000000000000000' }],
        feeToken,
      },
      {
        type: 'secp256k1',
        signature: { r: 1n, s: 1n, yParity: 0 },
      },
    )
    expect(serialized.startsWith('0x76')).toBe(true)
  })

  test('behavior: non-tempo transaction', async () => {
    const serialized = await Transaction.serialize({
      chainId: 1,
      to: '0x0000000000000000000000000000000000000000',
      maxFeePerGas: 1000n,
      maxPriorityFeePerGas: 100n,
      gas: 21000n,
      nonce: 0,
    })
    expect(serialized.startsWith('0x02')).toBe(true)
  })

  test('behavior: non-tempo transaction with secp256k1 SignatureEnvelope', async () => {
    const serialized = await Transaction.serialize(
      {
        chainId: 1,
        to: '0x0000000000000000000000000000000000000000',
        maxFeePerGas: 1000n,
        maxPriorityFeePerGas: 100n,
        gas: 21000n,
        nonce: 0,
      },
      { type: 'secp256k1', signature: { r: 1n, s: 1n, yParity: 0 } },
    )
    expect(serialized.startsWith('0x02')).toBe(true)
  })

  test('behavior: throws for non-tempo with non-secp256k1 signature', async () => {
    await expect(
      Transaction.serialize(
        {
          chainId: 1,
          to: '0x0000000000000000000000000000000000000000',
          maxFeePerGas: 1000n,
          maxPriorityFeePerGas: 100n,
          gas: 21000n,
          nonce: 0,
        },
        {
          type: 'p256',
          signature: { r: 1n, s: 1n },
          prehash: true,
          publicKey: { prefix: 4, x: 1n, y: 1n },
        },
      ),
    ).rejects.toThrow('Unsupported signature type. Expected `secp256k1`')
  })

  test('behavior: serializes with feePayer: true', async () => {
    const serialized = await Transaction.serialize({
      chainId: 1,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      feePayer: true,
    })
    expect(serialized.startsWith('0x76')).toBe(true)
  })

  test('behavior: serializes with feePayer: true and signature uses feePayer format', async () => {
    const serialized = await Transaction.serialize(
      {
        chainId: 1,
        calls: [{ to: '0x0000000000000000000000000000000000000000' }],
        feePayer: true,
        from: accounts.at(0)!.address,
      },
      { type: 'secp256k1', signature: { r: 1n, s: 1n, yParity: 0 } },
    )
    expect(serialized.startsWith('0x78')).toBe(true)
  })

  test('behavior: feePayer: true strips feeToken from sender sign payload', async () => {
    const unsigned = await Transaction.serialize({
      chainId: 1,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      feePayer: true,
      feeToken,
    })
    const unsignedParsed = Transaction.deserialize(unsigned as `0x76${string}`)
    expect(unsignedParsed.feeToken).toBeUndefined()
  })

  test('behavior: feePayer: true strips feeToken from sender sign payload even when feePayerSignature is set', async () => {
    // Sender's payload must still omit feeToken so its recovered address
    // matches the one used when computing the fee payer signature.
    const unsigned = await Transaction.serialize({
      chainId: 1,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      feePayer: true,
      feeToken,
      feePayerSignature: { r: '0x1', s: '0x1', yParity: 0 } as never,
    })
    const unsignedParsed = Transaction.deserialize(unsigned as `0x76${string}`)
    expect(unsignedParsed.feeToken).toBeUndefined()
  })

  test('behavior: pre-filled feePayerSignature strips feeToken from sender sign payload', async () => {
    const unsigned = await Transaction.serialize({
      chainId: 1,
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      feeToken,
      feePayerSignature: { r: '0x1', s: '0x1', yParity: 0 } as never,
    })
    const unsignedParsed = Transaction.deserialize(unsigned as `0x76${string}`)
    expect(unsignedParsed.feeToken).toBeUndefined()
    expect(
      (unsignedParsed as { feePayerSignature: unknown }).feePayerSignature,
    ).toBeNull()
  })

  test('behavior: feePayer: true emits full envelope with both signatures (single round trip)', async () => {
    // Fee payer signature was prefilled during eth_fillTransaction -- emit
    // a full 0x76 envelope to skip eth_signRawTransaction.
    const signed = await Transaction.serialize(
      {
        chainId: 1,
        calls: [{ to: '0x0000000000000000000000000000000000000000' }],
        feePayer: true,
        feeToken,
        from: accounts.at(0)!.address,
        feePayerSignature: { r: '0x1', s: '0x1', yParity: 0 } as never,
      },
      { type: 'secp256k1', signature: { r: 1n, s: 1n, yParity: 0 } },
    )
    expect(signed.startsWith('0x76')).toBe(true)

    const parsed = Transaction.deserialize(signed as `0x76${string}`)
    expect((parsed.feeToken as string)?.toLowerCase()).toBe(
      feeToken.toLowerCase(),
    )
    expect(
      (parsed as { feePayerSignature: { r: string } }).feePayerSignature?.r,
    ).toBeDefined()
  })

  test('behavior: serializes with feePayer as object (co-signed)', async () => {
    const serialized = await Transaction.serialize(
      {
        chainId: 1,
        calls: [{ to: '0x0000000000000000000000000000000000000000' }],
        feePayer: accounts.at(1)!,
        from: accounts.at(0)!.address,
      },
      { type: 'secp256k1', signature: { r: 1n, s: 1n, yParity: 0 } },
    )
    expect(serialized.startsWith('0x76')).toBe(true)
  })

  test('behavior: feePayer object derives sender from p256 signature', async () => {
    const serialized = await Transaction.serialize(
      {
        chainId: 1,
        calls: [{ to: '0x0000000000000000000000000000000000000000' }],
        feePayer: accounts.at(1)!,
      },
      {
        type: 'p256',
        signature: { r: 1n, s: 1n },
        publicKey: { x: 1n, y: 1n, prefix: 4 },
        prehash: true,
      },
    )

    expect(serialized.startsWith('0x76')).toBe(true)
  })

  test('behavior: explicit nonce key preserves account config', async () => {
    const owners = [accounts[1], accounts[2]] as const
    const accountConfig = AccountConfig.from({
      threshold: 2,
      owners: owners.map((owner) => ({ owner: owner.address, weight: 1 })),
    })
    const configurableAddress = AccountConfig.getAddress(accountConfig)
    const transaction = {
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      chainId: 1,
      from: configurableAddress,
      accountSimulation: {
        approvals: owners.map((owner) => ({
          owner: owner.address,
        })),
        config: accountConfig,
      },
      nonce: 0,
      nonceKey: 1n,
    } as const
    const signatures = await Promise.all(
      owners.map((owner) => owner.signTransaction(transaction)),
    )

    const serialized = await Transaction.serialize({
      ...transaction,
      signatures,
    })
    const { signature } = Transaction.deserialize(serialized as `0x76${string}`)
    expect(signature?.type).toBe('configurable')
    if (signature?.type !== 'configurable') throw new Error('unreachable')
    const {
      account: signatureAccount,
      signatures: approvals,
      ...rest
    } = signature
    expect(signatureAccount).toBeDefined()
    expect(approvals).toHaveLength(2)
    expect(rest).toMatchInlineSnapshot(`
      {
        "config": {
          "owners": [
            {
              "owner": "0x8c8d35429f74ec245f8ef2f4fd1e551cff97d650",
              "weight": 1,
            },
            {
              "owner": "0x98e503f35d0a019cb0a251ad243a4ccfcf371f46",
              "weight": 1,
            },
          ],
          "salt": "0x0000000000000000000000000000000000000000000000000000000000000000",
          "threshold": 2,
          "version": 0n,
        },
        "type": "configurable",
      }
    `)
  })

  test('behavior: signs owner approvals with config version', async () => {
    const owner = accounts[1]!
    const initialConfig = AccountConfig.from({
      threshold: 1,
      owners: [{ owner: owner.address, weight: 1 }],
    })
    const account = AccountConfig.getAddress(initialConfig)
    const accountConfig = AccountConfig.from({
      ...initialConfig,
      version: 2n,
    })
    const transaction = {
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      chainId: 1,
      from: account,
      accountSimulation: {
        approvals: [{ owner: owner.address }],
        config: accountConfig,
      },
      nonce: 1,
    } as const

    const approval = SignatureEnvelope.from(
      await owner.signTransaction(transaction),
    )
    const payload = TxEnvelopeTempo.getSignPayload(
      TxEnvelopeTempo.from({
        calls: transaction.calls,
        chainId: transaction.chainId,
        nonce: BigInt(transaction.nonce),
      }),
    )
    const digest = AccountConfig.getSignPayload({
      account,
      config: accountConfig,
      payload,
    })

    expect(
      SignatureEnvelope.extractAddress({
        payload: digest,
        signature: approval,
      }),
    ).toBe(owner.address.toLowerCase())
  })

  test('behavior: serializes Tempo transaction with viem SignedAuthorization', async () => {
    const signer = accounts.at(1)!
    const contractAddress =
      '0x0000000000000000000000000000000000000001' as const
    const authorization = await signer.signAuthorization({
      address: contractAddress,
      chainId: 1,
      nonce: 7,
    })

    const serialized = await Transaction.serialize({
      authorizationList: [authorization],
      calls: [{ to: '0x0000000000000000000000000000000000000000' }],
      chainId: 1,
      maxFeePerGas: 1_000_000_000n,
      maxPriorityFeePerGas: 1_000_000_000n,
      nonce: 0,
      type: 'tempo',
    })
    const deserialized = Transaction.deserialize(serialized as `0x76${string}`)
    expect(deserialized.authorizationList).toEqual([
      {
        address: contractAddress,
        chainId: 1,
        nonce: 7n,
        signature: SignatureEnvelope.from({
          r: BigInt(authorization.r),
          s: BigInt(authorization.s),
          yParity: authorization.yParity!,
        }),
      },
    ])
  })
})

describe('signTransaction', () => {
  test('behavior: `feePayer` same as sender preserves from', async () => {
    const account = accounts.at(0)!
    const client = getClient()
    const signed = await signTransaction(client, {
      account,
      to: account.address,
      nonce: 0,
      gas: 271000n,
      maxFeePerGas: 20000000000n,
      maxPriorityFeePerGas: 1_000_000_000n,
      feePayer: account,
      type: 'tempo',
    })
    const parsed = Transaction.deserialize(signed as `0x76${string}`)
    expect(parsed.from).toBe(account.address.toLowerCase())
  })
})

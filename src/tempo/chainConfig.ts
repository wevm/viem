import type { Address } from 'abitype'
import * as Hex from 'ox/Hex'
import {
  AccountConfig,
  AccountOperation,
  type AccountSimulation,
  KeyAuthorization,
  SignatureEnvelope,
  type TokenId,
} from 'ox/tempo'
import { getCode } from '../actions/public/getCode.js'
import { getTransaction } from '../actions/public/getTransaction.js'
import { readContract } from '../actions/public/readContract.js'
import { verifyHash } from '../actions/public/verifyHash.js'
import type { Client } from '../clients/createClient.js'
import { maxUint256 } from '../constants/number.js'
import { BaseError } from '../errors/base.js'
import { ContractFunctionRevertedError } from '../errors/contract.js'
import {
  MethodNotFoundRpcError,
  MethodNotSupportedRpcError,
} from '../errors/rpc.js'
import type { Chain, ChainConfig as viem_ChainConfig } from '../types/chain.js'
import type { RpcBlock } from '../types/rpc.js'
import { isAddressEqual } from '../utils/address/isAddressEqual.js'
import { extendSchema } from '../utils/chain/defineChain.js'
import { defineTransaction } from '../utils/formatters/transaction.js'
import { defineTransactionReceipt } from '../utils/formatters/transactionReceipt.js'
import { defineTransactionRequest } from '../utils/formatters/transactionRequest.js'
import { getAction } from '../utils/getAction.js'
import { keccak256 } from '../utils/hash/keccak256.js'
import { recoverAddress } from '../utils/signature/recoverAddress.js'
import type { SerializeTransactionFn } from '../utils/transaction/serializeTransaction.js'
import {
  type Account,
  type ConfigurableAccount,
  fromConfig,
} from './Account.js'
import {
  getMetadata,
  verifyHash as verifyAccessKey,
} from './actions/accessKey.js'
import {
  getConfig,
  getConfigCommitment,
  verifyHash as verifyConfigurableAccount,
} from './actions/accounts.js'
import * as Formatters from './Formatters.js'
import type { Hardfork } from './Hardfork.js'
import * as Concurrent from './internal/concurrent.js'
import * as PreAuthorized from './internal/preAuthorized.js'
import { transactionReplacement } from './internal/replacement.js'
import type * as KeyAuthorizationManager from './KeyAuthorizationManager.js'
import * as Transaction from './Transaction.js'

/** Default distance, in seconds, of a generated expiring nonce `validBefore`. Stays under the 300-second limit to allow for clock skew. */
const expiringNonceExpiry = 270

// TODO: casting to satisfy viem – viem v3 to have more flexible serializer type.
const serializeTransaction = ((transaction, signature) =>
  Transaction.serialize(transaction, signature)) as SerializeTransactionFn

// The base formatters decode nonces as safe integers and throw on Tempo expiring nonces (random
// u64 values), so Tempo formats every transaction itself, including those inside blocks.
export const chainConfig = {
  blockTime: 1_000,
  extendSchema: extendSchema<{
    feeToken?: TokenId.TokenIdOrAddress | undefined
    hardfork?: Hardfork | undefined
  }>(),
  formatters: {
    block: {
      format: (block: RpcBlock) => Formatters.formatBlock(block),
      type: 'block' as const,
    },
    transaction: {
      ...defineTransaction({
        exclude: ['aaAuthorizationList' as never],
        format: Formatters.formatTransaction,
      }),
      format: (transaction: Transaction.TransactionRpc) =>
        Formatters.formatTransaction(transaction),
    },
    transactionReceipt: defineTransactionReceipt({
      format: Formatters.formatTransactionReceipt,
    }),
    transactionRequest: defineTransactionRequest({
      format: Formatters.formatTransactionRequest,
    }),
  },
  prepareTransactionRequest: [
    async (r, { client, error, phase }) => {
      const request = r as Transaction.TransactionRequest & {
        account?: Account | ConfigurableAccount | undefined
        chainId?: number | undefined
        chain?:
          | (Chain & {
              feeToken?: TokenId.TokenIdOrAddress | undefined
            })
          | undefined
        feePayerSignature?: Transaction.TransactionSerializableTempo['feePayerSignature']
        from?: Address | undefined
        hash?: Hex.Hex | undefined
        keyData?: Hex.Hex | undefined
        keyType?: 'configurable' | 'p256' | 'secp256k1' | 'webAuthn' | undefined
        accountSimulation?: AccountSimulation.Spec | undefined
        keyAuthorizationSimulation?: AccountSimulation.Spec | undefined
        owner?: Account | ConfigurableAccount | Address | undefined
        parameters?: readonly string[] | undefined
        signatures?: readonly unknown[] | undefined
      }

      // The node refuses an authorization of a registered key, so the fill retries without it.
      if (phase === 'afterFillTransactionError') {
        const refused =
          error instanceof BaseError &&
          error.walk((cause) =>
            (cause as BaseError).details?.includes('KeyAlreadyExists'),
          )
        const pending = refused ? await getPending(request) : undefined
        if (!pending) return undefined
        await pending.manager.remove(pending.key)
        const { keyAuthorization: _, ...retry } = request
        return retry as typeof r
      }

      // Without a successful fill, the node has not checked the attached authorization.
      if (phase === 'beforeFillParameters') {
        if (
          typeof request.gas !== 'undefined' ||
          !request.parameters?.includes('gas')
        )
          return request as unknown as typeof r
        const pending = await getPending(request)
        if (pending && (await isRegistered(client, pending.key))) {
          await pending.manager.remove(pending.key)
          delete request.keyAuthorization
        }
        return request as unknown as typeof r
      }

      if (request.hash) {
        // The operation hash commits to its account, so an owner account approves alone.
        const approver =
          request.account &&
          typeof request.account !== 'string' &&
          request.account.source === 'root' &&
          !request.owner
            ? request.account
            : undefined
        if (approver) {
          const operation = await getStoredOperation(client, request.hash)
          if (
            !operation.config.owners.some(({ owner }) =>
              isOwnerEqual(owner, approver),
            )
          )
            throw new Error(
              'Owner account is not an owner of the stored account operation.',
            )
          const storedTransaction = Transaction.deserialize(
            operation.transaction as Transaction.TransactionSerializedTempo,
          )
          return {
            ...storedTransaction,
            // Serialized zero values must not trigger a new fill of an approved transaction.
            gas: storedTransaction.gas ?? 0n,
            maxFeePerGas: storedTransaction.maxFeePerGas ?? 0n,
            maxPriorityFeePerGas: storedTransaction.maxPriorityFeePerGas ?? 0n,
            // Core preparation sets `from` to this account's address, so it names the sender:
            // the parent of a configurable access key (TIP-1111), else the configurable account.
            account: fromConfig(operation.userAddress ?? operation.account),
            from: operation.userAddress ?? operation.account,
            accountSimulation: {
              ...getAccountSimulation({
                config: operation.config,
                owners: [approver],
              }),
              ...(operation.userAddress ? { signer: operation.account } : {}),
            },
            // A prepared request signs through its account, which delegates to the owner.
            owner: approver,
          } as unknown as typeof r
        }

        // A configurable access key (TIP-1111) approves as its delegate, for its parent.
        const local = (() => {
          const account = request.account
          if (!account || typeof account === 'string') return undefined
          if (account.source === 'configurable')
            return account as ConfigurableAccount
          if (account.source === 'accessKey')
            return (account as { delegate?: ConfigurableAccount | undefined })
              .delegate
          return undefined
        })()
        if (!request.account || typeof request.account === 'string' || !local)
          throw new Error(
            'A local configurable account is required to approve a stored configurable account transaction.',
          )
        if (!request.owner || typeof request.owner === 'string')
          throw new Error(
            'A local owner account is required to approve a stored configurable account transaction.',
          )
        if (request.owner.source !== 'root')
          throw new Error(
            'A Tempo owner account is required to approve a stored configurable account transaction.',
          )
        const operation = await getStoredOperation(client, request.hash)
        const parent = local === request.account ? undefined : request.account
        if (
          !isAddressEqual(operation.account, local.address) ||
          (parent
            ? !operation.userAddress ||
              !isAddressEqual(operation.userAddress, parent.address)
            : !!operation.userAddress)
        )
          throw new Error(
            'Account operation account does not match the requested account.',
          )
        const storedTransaction = Transaction.deserialize(
          operation.transaction as Transaction.TransactionSerializedTempo,
        )
        return {
          ...storedTransaction,
          // Serialized zero values must not trigger a new fill of an approved transaction.
          gas: storedTransaction.gas ?? 0n,
          maxFeePerGas: storedTransaction.maxFeePerGas ?? 0n,
          maxPriorityFeePerGas: storedTransaction.maxPriorityFeePerGas ?? 0n,
          account: request.account,
          from: operation.userAddress ?? operation.account,
          accountSimulation: {
            ...getAccountSimulation({
              config: operation.config,
              local,
              owners: [request.owner],
            }),
            ...(parent ? { signer: local.address } : {}),
          },
          owner: request.owner,
        } as unknown as typeof r
      }

      // FIXME: node estimates gas with secp256k1 dummy sig + null feePayerSignature.
      // Actual tx has larger keychain/webAuthn sigs + real fee payer sig, costing more intrinsic gas.
      if (phase === 'afterFillParameters') {
        // Fee payer signature covers the gas limit, so the relay must set it before signing and Viem must not change it afterward.
        // Owner approvals also cover it, so a request carrying them keeps its gas.
        const approved =
          Array.isArray((request as { signatures?: unknown }).signatures) &&
          (request as { signatures: readonly unknown[] }).signatures.length > 0
        if (
          typeof request.gas !== 'undefined' &&
          request.feePayer &&
          !request.feePayerSignature &&
          !approved
        ) {
          // The fill omits the fee payer's signature and fee token (85 bytes), which count toward intrinsic gas,
          // and, from T14, the cold access (2,600 gas) of the fee payer's account.
          request.gas = (request.gas ?? 0n) + feePayerGas
          if (request.keyAuthorization?.signature.type === 'webAuthn')
            request.gas = (request.gas ?? 0n) + 20_000n
          else if (request.account?.source === 'accessKey')
            request.gas = (request.gas ?? 0n) + 10_000n
        }

        return request as unknown as typeof r
      }

      const configurableIdentity = (() => {
        if (request.account?.source === 'configurable')
          return {
            account: request.account.address,
            config: (request.account as ConfigurableAccount).config,
            local: request.account as ConfigurableAccount,
          }
        return undefined
      })()
      // A configurable account acting as an access key (TIP-1111).
      const delegate =
        request.account?.source === 'accessKey'
          ? request.account.delegate
          : undefined
      if (request.owner && !configurableIdentity && !delegate)
        throw new Error(
          'A configurable account is required when an owner is provided.',
        )
      if (request.owner && typeof request.owner === 'string')
        throw new Error(
          'A local owner account is required to approve a configurable account transaction.',
        )
      if (request.owner && request.owner.source !== 'root')
        throw new Error(
          'A Tempo owner account is required to approve a configurable account transaction.',
        )
      const coordinated =
        (!!configurableIdentity || !!delegate) &&
        !!request.owner &&
        (await supportsAccounts(
          client,
          configurableIdentity?.account ?? delegate!.address,
        ))
      if (configurableIdentity) {
        const { account, local } = configurableIdentity
        if (!configurableIdentity.config && !coordinated)
          throw new Error(
            'An account config is required to prepare a transaction.',
          )
        const config =
          configurableIdentity.config ??
          (await getAction(
            client,
            getConfig,
            'getConfig',
          )({ address: account }))
        if (!config)
          throw new Error(
            `No current account config is cached for account ${account}. Provide the current config.`,
          )
        request.from = account
        request.accountSimulation = getAccountSimulation({
          config,
          local,
          owners: request.owner ? [request.owner] : undefined,
        })
      }
      if (delegate) {
        const config =
          delegate.config ??
          ((await supportsAccounts(client, delegate.address))
            ? await getAction(
                client,
                getConfig,
                'getConfig',
              )({ address: delegate.address })
            : undefined)
        if (!config)
          throw new Error(
            'An account config is required to prepare a transaction.',
          )
        // The node models the delegate's owner quorum inside a keychain signature.
        request.accountSimulation = {
          ...getAccountSimulation({
            config,
            local: delegate,
            owners: request.owner ? [request.owner] : undefined,
          }),
          signer: delegate.address,
        }
      }

      // Detect concurrency before further I/O so overlapping requests register in the same tick.
      if (coordinated && typeof request.nonceKey === 'undefined') {
        // A random nonce lane lets a stored approval ceremony remain valid
        // indefinitely without blocking other pending operations.
        request.nonceKey = Hex.toBigInt(Hex.random(31)) + 1n
        request.nonce = 0
      } else if (await useExpiringNonce(request, !!configurableIdentity)) {
        request.nonceKey = maxUint256
        // A random discriminator keeps otherwise identical expiring transactions distinct.
        // 48 bits stay within `Number.MAX_SAFE_INTEGER`.
        request.nonce ??= Hex.toNumber(Hex.random(6))
        if (typeof request.validBefore === 'undefined')
          request.validBefore =
            Math.floor(Date.now() / 1000) + expiringNonceExpiry
      } else if (
        typeof request.nonceKey !== 'undefined' &&
        // Nonce key 0 is the protocol nonce, so core fills it like an Ethereum nonce.
        BigInt(request.nonceKey) !== 0n
      ) {
        request.nonce = typeof request.nonce === 'number' ? request.nonce : 0
      }

      if (
        !request.keyAuthorization &&
        request.account?.source === 'accessKey'
      ) {
        const keyAuthorizationManager = request.account.keyAuthorizationManager
        if (keyAuthorizationManager) {
          const chainId = request.chainId ?? request.chain?.id
          if (typeof chainId !== 'undefined') {
            const address = request.account.address
            const accessKey = request.account.accessKeyAddress
            const key = { address, accessKey, chainId }
            const keyAuthorization = await keyAuthorizationManager.get(key)

            if (keyAuthorization) {
              const now = BigInt(Math.floor(Date.now() / 1000))
              if (
                keyAuthorization.expiry != null &&
                BigInt(keyAuthorization.expiry) <= now
              ) {
                await keyAuthorizationManager.remove(key)
              } else if (
                // The fill checks the authorization, so it needs no separate read.
                (request.parameters?.includes('gas') &&
                  typeof request.gas === 'undefined') ||
                !(await isRegistered(client, key))
              )
                request.keyAuthorization = keyAuthorization
              else await keyAuthorizationManager.remove(key)
            }
          }
        }
      }

      const keyAuthorizationSimulation = getKeyAuthorizationSimulation(
        request.keyAuthorization,
      )
      if (keyAuthorizationSimulation)
        request.keyAuthorizationSimulation = keyAuthorizationSimulation

      if (!request.feeToken && request.chain?.feeToken)
        request.feeToken = request.chain.feeToken

      return request as unknown as typeof r
    },
    {
      runAt: [
        'beforeFillTransaction',
        'afterFillTransactionError',
        'beforeFillParameters',
        'afterFillParameters',
      ],
    },
  ],
  serializers: {
    transaction: serializeTransaction,
    async transactionEnvelope({ serializedTransaction, transaction }) {
      const request = transaction as Transaction.TransactionSerializableTempo
      if (!request.accountSimulation) return serializedTransaction
      try {
        SignatureEnvelope.deserialize(serializedTransaction)
      } catch {
        const transaction = Transaction.deserialize(
          serializedTransaction as Transaction.TransactionSerializedTempo,
        )
        // A configurable access key (TIP-1111) signs inside a keychain envelope.
        if (
          transaction.signature?.type === 'configurable' ||
          transaction.signature?.type === 'keychain'
        )
          return serializedTransaction
        throw new Error(
          'A Tempo owner account is required to approve a configurable account transaction.',
        )
      }
      return await serializeTransaction({
        ...request,
        signatures: [...(request.signatures ?? []), serializedTransaction],
      } as never)
    },
  },
  transactionReplacement,
  async verifyHash(client, parameters) {
    const { address, hash, signature, mode } = parameters

    const serialized = (() => {
      if (typeof signature === 'string') return signature
      if (signature instanceof Uint8Array) return Hex.fromBytes(signature)
      return undefined
    })()

    // A pre-authorized signature (TIP-1165) carries the root key's authorization of an
    // access key that the chain may not have registered yet.
    if (
      serialized &&
      mode === 'allowAccessKey' &&
      PreAuthorized.isPreAuthorized(serialized)
    )
      return await PreAuthorized.verify(client, {
        account: address,
        blockHash: parameters.blockHash,
        blockNumber: parameters.blockNumber,
        blockTag: parameters.blockTag,
        chainId: (parameters.chain ?? client.chain)?.id,
        hash,
        requireCanonical: parameters.requireCanonical,
        signature: serialized,
      })

    const envelope = (() => {
      if (!serialized) return
      try {
        return SignatureEnvelope.deserialize(serialized)
      } catch {
        return undefined
      }
    })()

    // `verifyHash` supports "signature envelopes" (a Tempo proposal) to natively verify arbitrary
    // envelope-compatible (WebAuthn, P256, etc.) signatures.
    if (envelope) {
      // Access key (keychain) signature verification: check the key is
      // authorized, not expired, and not revoked on the AccountKeychain.
      if (envelope?.type === 'keychain' && mode === 'allowAccessKey') {
        const { inner, userAddress, version } = envelope
        if (!isAddressEqual(userAddress, address)) return false
        const block = {
          blockHash: parameters.blockHash,
          blockNumber: parameters.blockNumber,
          blockTag: parameters.blockTag,
          requireCanonical: parameters.requireCanonical,
        }

        // The signature verifier rejects configurable access key signatures (TIP-1111),
        // so the grant and the delegate's current quorum are checked separately.
        if (inner.type === 'configurable') {
          if (version !== 'v2') return false
          const hasSlhDsa = inner.signatures.some(
            (s) => s.type === 'slhDsa128' || s.type === 'slhDsa256',
          )
          const [keyInfo, commitmentOrValid] = await Promise.all([
            getMetadata(client, {
              ...block,
              account: address,
              accessKey: inner.account,
            } as never),
            hasSlhDsa
              ? (
                  readContract(client, {
                    ...block,
                    ...getConfigCommitment.call({ account: inner.account }),
                  } as never) as Promise<Hex.Hex>
                ).catch(catchRevert)
              : (
                  readContract(client, {
                    ...block,
                    ...verifyConfigurableAccount.call({
                      account: inner.account,
                      hash: keccak256(Hex.concat('0x04', hash, address)),
                      signature: SignatureEnvelope.serialize(inner),
                    }),
                  } as never) as Promise<boolean>
                ).catch(catchRevert),
          ])
          if (keyInfo.isRevoked) return false
          if (keyInfo.expiry <= BigInt(Math.floor(Date.now() / 1000)))
            return false

          if (hasSlhDsa) {
            const commitment = commitmentOrValid as Hex.Hex | false
            if (!commitment) return false
            const valid = await (async () => {
              try {
                const config = AccountConfig.from(inner.config)
                if (config.version === 0n && Hex.toBigInt(commitment) === 0n) {
                  if (
                    !isAddressEqual(
                      AccountConfig.getAddress(config),
                      inner.account,
                    )
                  )
                    return false
                } else if (
                  commitment.toLowerCase() !==
                  AccountConfig.getCommitment(config).toLowerCase()
                ) {
                  return false
                }
                const { threshold, weight } =
                  await AccountOperation.selectApprovals({
                    account: inner.account,
                    approvals: inner.signatures.map((s) =>
                      SignatureEnvelope.serialize(s),
                    ),
                    config,
                    hash: AccountConfig.getSignPayload({
                      account: inner.account,
                      config,
                      payload: keccak256(Hex.concat('0x04', hash, address)),
                    }),
                    slhDsa: SignatureEnvelope.getSlhDsaSignPayload({
                      account: address,
                      delegateAccount: inner.account,
                      hash,
                      role: 'configurableKeychainMessage',
                      version: config.version,
                    }),
                  })
                return weight >= threshold
              } catch {
                return false
              }
            })()
            if (!valid || keyInfo.keyType === 'configurable') return valid
            return BigInt(commitment) !== 0n
          }

          const valid = commitmentOrValid as boolean
          if (!valid || keyInfo.keyType === 'configurable') return valid
          // A delegate with a config commitment uses its grant whatever key type the grant stores.
          const commitment = (await readContract(client, {
            ...block,
            ...getConfigCommitment.call({ account: inner.account }),
          } as never)) as Hex.Hex
          return BigInt(commitment) !== 0n
        }

        // From T14 the precompile also rejects a key ID with a config commitment
        // (a retired root key) and an inner signature type other than the stored key type.
        if (version === 'v2')
          return await (
            readContract(client, {
              ...block,
              ...verifyAccessKey.call({
                account: address,
                admin: false,
                hash,
                signature: serialized as Hex.Hex,
              }),
            } as never) as Promise<boolean>
          ).catch(catchRevert)

        // The precompile rejects legacy (V1) envelopes, whose inner signature signs `hash` directly.
        const accessKeyAddress = (() => {
          try {
            return SignatureEnvelope.extractAddress({
              payload: hash,
              signature: inner,
            })
          } catch {
            return undefined
          }
        })()
        if (!accessKeyAddress) return false

        const keyInfo = await getMetadata(client, {
          ...block,
          account: address,
          accessKey: accessKeyAddress,
        } as never)

        if (keyInfo.isRevoked) return false
        if (keyInfo.expiry <= BigInt(Math.floor(Date.now() / 1000)))
          return false
        return SignatureEnvelope.verify(inner, {
          address: accessKeyAddress,
          payload: hash,
        })
      }

      // Configurable account signatures are verified against the account's
      // current config commitment, which only the chain knows.
      // Reverts (malformed signatures or approvals below quorum) are invalid signatures.
      if (envelope.type === 'configurable')
        return await (
          readContract(client, {
            blockHash: parameters.blockHash,
            blockNumber: parameters.blockNumber,
            blockTag: parameters.blockTag,
            requireCanonical: parameters.requireCanonical,
            ...verifyConfigurableAccount.call({
              account: address,
              hash,
              signature: serialized as Hex.Hex,
            }),
          } as never) as Promise<boolean>
        ).catch(catchRevert)

      // Stateless, non-keychain signature envelopes (P256, WebAuthn, SLH-DSA-128s)
      // can be verified directly without a network request.
      if (
        envelope.type === 'p256' ||
        envelope.type === 'webAuthn' ||
        envelope.type === 'slhDsa128'
      ) {
        const code = await getCode(client, {
          address,
          blockHash: parameters.blockHash,
          blockNumber: parameters.blockNumber,
          blockTag: parameters.blockTag,
          requireCanonical: parameters.requireCanonical,
        } as never)
        // Check if EOA, if not, we want to go down the ERC-1271 flow.
        if (
          // not a contract (EOA)
          !code ||
          // default delegation (tempo EOA)
          code === '0xef01007702c00000000000000000000000000000000000'
        )
          return SignatureEnvelope.verify(envelope, {
            address,
            payload: hash,
          })
      }
    }

    const verify = () =>
      getAction(
        client,
        verifyHash,
        'verifyHash',
      )({ ...parameters, chain: null })

    const root = await (async () => {
      try {
        return isAddressEqual(
          address,
          await recoverAddress({ hash, signature }),
        )
      } catch {
        return false
      }
    })()
    if (!root) return await verify()

    // A config commitment retires the root key (TIP-1113), whose signature still recovers
    // to the account. Only the chain knows the commitment, so this reads it in every mode.
    const [commitment, valid] = await Promise.all([
      getConfigCommitment(client, {
        account: address,
        blockHash: parameters.blockHash,
        blockNumber: parameters.blockNumber,
        blockTag: parameters.blockTag,
        requireCanonical: parameters.requireCanonical,
      } as never),
      verify(),
    ])
    return valid && BigInt(commitment) === 0n
  },
} as const satisfies viem_ChainConfig & { blockTime: number }

export type ChainConfig = typeof chainConfig

/** Returns the access key's pending authorization manager entry when the request carries its authorization. */
async function getPending(request: {
  account?: Account | ConfigurableAccount | undefined
  chain?: Chain | undefined
  chainId?: number | undefined
  keyAuthorization?: KeyAuthorization.Signed | null | undefined
}) {
  const { account, keyAuthorization } = request
  if (!keyAuthorization || account?.source !== 'accessKey') return undefined
  const manager = account.keyAuthorizationManager
  const chainId = request.chainId ?? request.chain?.id
  if (!manager || typeof chainId === 'undefined') return undefined
  const key = {
    address: account.address,
    accessKey: account.accessKeyAddress,
    chainId,
  }
  const pending = await manager.get(key)
  if (
    !pending ||
    KeyAuthorization.serialize(pending) !==
      KeyAuthorization.serialize(keyAuthorization)
  )
    return undefined
  return { key, manager }
}

/** Whether the chain has registered an access key that is not revoked or expired. */
async function isRegistered(client: Client, key: KeyAuthorizationManager.Key) {
  const metadata = await getAction(
    client,
    getMetadata,
    'getMetadata',
  )({ account: key.address, accessKey: key.accessKey })
  return (
    isAddressEqual(metadata.address, key.accessKey) &&
    !metadata.isRevoked &&
    metadata.expiry > BigInt(Math.floor(Date.now() / 1000))
  )
}

/**
 * Reads a stored account operation by its hash, and checks that the hash commits to the
 * operation's account, config, and transaction.
 */
async function getStoredOperation(client: Client, hash: Hex.Hex) {
  const transaction = await getAction(
    client,
    getTransaction,
    'getTransaction',
  )({ hash })
  const operation =
    'operation' in transaction
      ? (transaction.operation as
          | AccountOperation.TransactionOperation
          | undefined)
      : undefined
  if (!operation) throw new Error('Expected an account operation transaction.')
  const hash_operation = AccountOperation.getHash({
    account: operation.account,
    config: operation.config,
    transaction: operation.transaction,
    type: 'transaction',
    userAddress: operation.userAddress,
  })
  if (hash_operation.toLowerCase() !== hash.toLowerCase())
    throw new Error('Account operation hash does not match transaction.')
  return operation
}

/** Whether each transport serves the `account_*` methods, by transport. */
const accountsSupport = new WeakMap<object, Promise<boolean>>()

/**
 * Whether the client's transport serves the `account_*` methods. Relay transports advertise
 * them; other transports, such as `http` to a relay with `Relay.accounts`, answer one
 * `account_getConfig` probe. Only a definitive answer is cached.
 */
async function supportsAccounts(client: Client, address: Address) {
  const { transport } = client
  if ((transport as { accounts?: boolean }).accounts === true) return true
  const cached = accountsSupport.get(transport)
  if (cached) return cached
  const supported = getAction(
    client,
    getConfig,
    'getConfig',
  )({ address }).then(
    () => true,
    (error) => {
      if (
        !(error instanceof MethodNotFoundRpcError) &&
        !(error instanceof MethodNotSupportedRpcError)
      )
        accountsSupport.delete(transport)
      return false
    },
  )
  accountsSupport.set(transport, supported)
  return supported
}

/**
 * Returns whether a request uses an expiring nonce: when asked for, when sponsored,
 * or when another request for the same sender is in flight.
 */
async function useExpiringNonce(
  request: {
    account?: Account | ConfigurableAccount | Address | undefined
    feePayer?: unknown
    nonceKey?: bigint | number | 'expiring' | undefined
  },
  configurable: boolean,
) {
  const { account, feePayer, nonceKey } = request
  if (nonceKey === 'expiring' || nonceKey === maxUint256) return true
  if (typeof nonceKey !== 'undefined' || configurable) return false
  if (feePayer) return true
  const address = typeof account === 'string' ? account : account?.address
  if (!address) return false
  return await Concurrent.detect(address.toLowerCase())
}

/** Normalizes a 20-byte address or 32-byte owner ID (or local owner account) to a 32-byte owner ID. */
function getAccountOwnerId(
  account:
    | Address
    | Hex.Hex
    | { address: Address; ownerId?: Hex.Hex | undefined },
): Hex.Hex {
  if (typeof account === 'string') return AccountConfig.toOwnerId(account)
  return account.ownerId
    ? AccountConfig.toOwnerId(account.ownerId)
    : AccountConfig.toOwnerId(account.address)
}

/** Compares a configured owner (20-byte address or 32-byte owner ID) with an owner or account. */
function isOwnerEqual(
  owner: Hex.Hex,
  account:
    | Address
    | Hex.Hex
    | { address: Address; ownerId?: Hex.Hex | undefined },
): boolean {
  return (
    AccountConfig.toOwnerId(owner).toLowerCase() ===
    getAccountOwnerId(account).toLowerCase()
  )
}

/** Builds a bounded account spec for gas simulation. */
function getAccountSimulation(options: {
  config: AccountConfig.Config
  local?: ConfigurableAccount | undefined
  owners?:
    | readonly (ConfigurableAccount['owners'][number] | undefined)[]
    | undefined
}): AccountSimulation.Spec {
  const { config, local, owners } = options
  const getKnownOwner = (owner: Hex.Hex) =>
    local?.owners.find((account) => isOwnerEqual(owner, account)) ??
    owners?.find((account) => account && isOwnerEqual(owner, account))
  return {
    approvals: selectOwners(config, (owner) =>
      Boolean(getKnownOwner(owner)),
    ).map((owner) => {
      const knownOwner = getKnownOwner(owner.owner)
      return {
        ...getSimulationKey(knownOwner, { config, owner: owner.owner }),
        owner: owner.owner,
      }
    }),
    config,
  }
}

/**
 * Builds a simulation of the owner quorum signing a key authorization whose
 * configurable account approvals do not reach its threshold yet.
 */
function getKeyAuthorizationSimulation(
  keyAuthorization: KeyAuthorization.Signed | undefined,
): AccountSimulation.Spec | undefined {
  if (keyAuthorization?.signature.type !== 'configurable') return undefined
  const { account, signatures } = keyAuthorization.signature
  const config = AccountConfig.from(keyAuthorization.signature.config)
  const payload = AccountConfig.getSignPayload({
    account,
    config,
    payload: KeyAuthorization.getSignPayload(keyAuthorization),
  })
  const signed = new Set<string>()
  let weight = 0
  for (const signature of signatures) {
    const owner = (() => {
      try {
        return SignatureEnvelope.extractOwnerId({ payload, signature })
      } catch {
        return undefined
      }
    })()
    const entry = owner
      ? config.owners.find((entry) => isOwnerEqual(entry.owner, owner))
      : undefined
    if (!entry || signed.has(entry.owner.toLowerCase())) continue
    signed.add(entry.owner.toLowerCase())
    weight += Number(entry.weight)
  }
  if (weight >= Number(config.threshold)) return undefined
  return { ...getAccountSimulation({ config }), signer: account }
}

/** Returns `false` for a reverted verification call, and rethrows other errors. */
function catchRevert(error: unknown): false {
  if (
    error instanceof BaseError &&
    error.walk((cause) => cause instanceof ContractFunctionRevertedError)
  )
    return false
  throw error
}

/** Returns signature metadata for conservative gas estimation. */
function getSimulationKey(
  account: unknown,
  options?: {
    config?: AccountConfig.Config | undefined
    owner?: Hex.Hex | undefined
  },
):
  | { keyData: Hex.Hex; keyType: 'webAuthn' }
  | { keyType: 'p256' | 'secp256k1' | 'slhDsa128' | 'slhDsa256' } {
  const keyType = (() => {
    if (
      account &&
      typeof account === 'object' &&
      'keyType' in account &&
      typeof account.keyType === 'string'
    )
      return account.keyType
    return undefined
  })()
  if (keyType === 'webAuthn')
    return { keyData: '0x0578' as const, keyType: 'webAuthn' as const }
  if (
    keyType === 'p256' ||
    keyType === 'secp256k1' ||
    keyType === 'slhDsa128' ||
    keyType === 'slhDsa256'
  )
    return { keyType }
  if (options?.config && AccountConfig.isV1(options.config)) {
    const owner = options.owner?.toLowerCase()
    if (
      owner &&
      owner.length === 66 &&
      !owner.startsWith('0x000000000000000000000000')
    )
      return { keyType: 'slhDsa256' as const }
    return { keyType: 'slhDsa128' as const }
  }
  return { keyData: '0x0578' as const, keyType: 'webAuthn' as const }
}

/**
 * Selects a deterministic owner quorum. Owners that `isKnown` accepts come first, in the
 * order local signing approves with them, and the fewest other owners fill the remaining weight.
 */
function selectOwners(
  config: AccountConfig.Config,
  isKnown: (owner: Hex.Hex) => boolean,
) {
  const owners = [...config.owners].sort(
    (a, b) =>
      Number(isKnown(b.owner)) - Number(isKnown(a.owner)) ||
      Number(b.weight) - Number(a.weight) ||
      a.owner.toLowerCase().localeCompare(b.owner.toLowerCase()),
  )
  const selected: typeof owners = []
  let weight = 0
  for (const owner of owners.slice(0, AccountConfig.maxSignatures)) {
    if (weight >= Number(config.threshold)) break
    selected.push(owner)
    weight += Number(owner.weight)
  }
  return selected.sort((a, b) =>
    a.owner.toLowerCase().localeCompare(b.owner.toLowerCase()),
  )
}

/**
 * Intrinsic gas reserved for what `eth_fillTransaction` estimates without: the fee payer's signature and
 * fee token, and, from T14, one cold access (2,600 gas) of the fee payer's account. Earlier forks refund the unused gas.
 */
const feePayerGas = 5_000n

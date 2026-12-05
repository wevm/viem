import { sha512 } from '@noble/hashes/sha2'
import * as Address from 'ox/Address'
import type * as Bytes from 'ox/Bytes'
import * as Hex from 'ox/Hex'
import * as MlDsa87 from 'ox/MlDsa87'
import * as P256 from 'ox/P256'
import * as PublicKey from 'ox/PublicKey'
import * as Secp256k1 from 'ox/Secp256k1'
import * as Signature from 'ox/Signature'
import * as SlhDsaShake128s from 'ox/SlhDsaShake128s'
import {
  AccountConfig,
  Channel,
  KeyAuthorization,
  SignatureEnvelope,
  SignaturePreAuthorized,
} from 'ox/tempo'
import * as WebAuthnP256 from 'ox/WebAuthnP256'
import * as WebCryptoP256 from 'ox/WebCryptoP256'
import type {
  LocalAccount,
  Account as viem_Account,
} from '../accounts/types.js'
import { parseAccount } from '../accounts/utils/parseAccount.js'
import { BaseError } from '../errors/base.js'
import type { TransactionSerializable } from '../types/transaction.js'
import type { OneOf, RequiredBy } from '../types/utils.js'
import { hashAuthorization } from '../utils/authorization/hashAuthorization.js'
import { keccak256 } from '../utils/hash/keccak256.js'
import { hashMessage } from '../utils/signature/hashMessage.js'
import { hashTypedData } from '../utils/signature/hashTypedData.js'
import type { SerializeTransactionFn } from '../utils/transaction/serializeTransaction.js'
import { parseApproval } from './accounts/Signature.js'
import type { KeyAuthorizationManager } from './KeyAuthorizationManager.js'
import * as Transaction from './Transaction.js'

export type Account_base<source extends string = string> = RequiredBy<
  LocalAccount<source>,
  'sign' | 'signAuthorization' | 'signTransaction'
> & {
  /** Key type. */
  keyType: SignatureEnvelope.Type
  /** Sign fn. */
  sign: NonNullable<LocalAccount['sign']>
  /** Sign transaction fn. */
  signTransaction: <
    serializer extends
      SerializeTransactionFn<TransactionSerializable> = SerializeTransactionFn<Transaction.TransactionSerializableTempo>,
    transaction extends Parameters<serializer>[0] = Parameters<serializer>[0],
  >(
    transaction: transaction,
    options?:
      | {
          serializer?: serializer | undefined
        }
      | undefined,
  ) => Promise<Hex.Hex>
  /** Sign voucher fn. */
  signVoucher: (
    parameters: signVoucher.Parameters,
  ) => Promise<signVoucher.ReturnValue>
}

export type RootAccount = Account_base<'root'> & {
  /** Sign key authorization. */
  signKeyAuthorization: (
    key: resolveAccessKey.Parameters,
    parameters: Pick<
      KeyAuthorization.KeyAuthorization,
      'chainId' | 'expiry' | 'limits' | 'scopes' | 'witness'
    >,
  ) => Promise<KeyAuthorization.Signed>
}

export type AccessKeyAccount = Omit<Account_base<'accessKey'>, 'keyType'> & {
  /** Access key ID: the address of the key, or of the configurable account acting as the key. */
  accessKeyAddress: Address.Address
  /** Configurable account (TIP-1111) that signs as the access key, when the access key is one. */
  delegate?: ConfigurableAccount | undefined
  /** Key type. `configurable` for a configurable account acting as the access key. */
  keyType: KeyAuthorization.KeyAuthorization['type']
  /** Pending key authorization manager. */
  keyAuthorizationManager?: KeyAuthorizationManager | undefined
  /**
   * Signs a hash.
   *
   * By default, access key accounts sign through a keychain envelope so the
   * signature authorizes the parent account. While the account's key
   * authorization manager holds the key authorization the account was created
   * with, `sign`, `signMessage`, and `signTypedData` return a pre-authorized
   * signature (TIP-1165) that bundles it, so `verifyHash` accepts the signature
   * before the chain registers the access key.
   *
   * Set `raw` to `true` to sign directly with the access key, without keychain
   * hashing or keychain enveloping.
   */
  sign: (parameters: {
    /** Hash to sign. */
    hash: Hex.Hex
    /** Sign directly with the access key, without keychain hashing or enveloping. */
    raw?: boolean | undefined
  }) => Promise<Hex.Hex>
}

export type Account = OneOf<RootAccount | AccessKeyAccount>

/**
 * Rebuilds a configurable account (TIP-1107) from the value of {@link serialize},
 * such as one read from storage, without a request.
 *
 * Passkeys among `credentials` sign as owners when their public key derives an
 * owner's address; others are ignored. A version-zero config must derive
 * `address`, and a later version keeps `address`.
 *
 * @example
 * ```ts
 * import { Account } from 'viem/tempo'
 *
 * const account = Account.deserialize(JSON.parse(localStorage.getItem('account')!), {
 *   credentials: [credential],
 * })
 * ```
 *
 * @param value Serialized account.
 * @param options Options.
 * @returns Configurable account.
 */
export function deserialize(
  value: Serialized,
  options: deserialize.Options = {},
): ConfigurableAccount {
  const { address, config } = value
  const { credentials = [], getFn } = options
  if (!config) return fromConfig(address)

  const owners = config.owners.map(({ owner, weight }) => {
    const credential = credentials.find((credential) =>
      Address.isEqual(
        Address.fromPublicKey(PublicKey.fromHex(credential.publicKey)),
        owner,
      ),
    )
    if (!credential) return { owner, weight }
    const { rpId } = credential
    return { owner: fromWebAuthnP256(credential, { getFn, rpId }), weight }
  })
  const { salt, threshold } = config
  const version = BigInt(config.version)
  const account =
    version === 0n
      ? fromConfig({ owners, salt, threshold })
      : fromConfig({ address, owners, salt, threshold, version })
  if (!Address.isEqual(account.address, address))
    throw new AddressMismatchError({ address, derived: account.address })
  return account
}

export declare namespace deserialize {
  export type Credential = fromWebAuthnP256.Credential & {
    /** Relying party ID of the passkey, such as `example.com`. */
    rpId?: string | undefined
  }

  export type Options = {
    /** Passkeys that may hold owner keys of the account. */
    credentials?: readonly Credential[] | undefined
    /** Runs a passkey owner's ceremony in place of `navigator.credentials.get`. */
    getFn?: fromWebAuthnP256.Options['getFn'] | undefined
  }

  export type ErrorType = AddressMismatchError | Error
}

/** Instantiates an Account. */
export function from<const parameters extends from.Parameters>(
  parameters: parameters | from.Parameters,
): from.ReturnValue<parameters> {
  const { access } = parameters
  if (access) return fromAccessKey(parameters) as never
  return fromRoot(parameters) as never
}

export declare namespace from {
  export type Parameters = OneOf<fromRoot.Parameters | fromAccessKey.Parameters>

  export type ReturnValue<
    parameters extends {
      access?: fromAccessKey.Parameters['access'] | undefined
    } = {
      access?: fromAccessKey.Parameters['access'] | undefined
    },
  > = parameters extends {
    access: fromAccessKey.Parameters['access']
  }
    ? AccessKeyAccount
    : RootAccount
}

/**
 * Instantiates an Account from a headless WebAuthn credential (P256 private key).
 *
 * @example
 * ```ts
 * import { Account } from 'viem/tempo'
 *
 * const account = Account.fromHeadlessWebAuthn('0x...')
 * ```
 *
 * @param privateKey P256 private key.
 * @returns Account.
 */
export function fromHeadlessWebAuthn<
  const options extends fromHeadlessWebAuthn.Options,
>(
  privateKey: Hex.Hex,
  options: options | fromHeadlessWebAuthn.Options,
): fromHeadlessWebAuthn.ReturnValue<options> {
  const {
    access,
    keyAuthorization,
    keyAuthorizationManager,
    rpId,
    origin,
    internal_version,
  } = options

  const publicKey = P256.getPublicKey({ privateKey })

  return from({
    ...(access ? { access, keyAuthorization, keyAuthorizationManager } : {}),
    internal_version,
    keyType: 'webAuthn',
    publicKey,
    async sign({ hash }) {
      const { metadata, payload } = WebAuthnP256.getSignPayload({
        ...options,
        challenge: hash,
        rpId,
        origin,
      })
      const signature = P256.sign({
        payload,
        privateKey,
        hash: true,
      })
      return SignatureEnvelope.serialize({
        metadata,
        signature,
        publicKey,
        type: 'webAuthn',
      })
    },
  }) as never
}

export declare namespace fromHeadlessWebAuthn {
  export type Options = Omit<
    WebAuthnP256.getSignPayload.Options,
    'challenge' | 'rpId' | 'origin'
  > &
    Pick<
      from.Parameters,
      | 'access'
      | 'internal_version'
      | 'keyAuthorization'
      | 'keyAuthorizationManager'
    > & {
      rpId: string
      origin: string
    }

  export type ReturnValue<options extends Options = Options> =
    from.ReturnValue<options>
}

/**
 * Instantiates an Account from a P256 private key.
 *
 * @example
 * ```ts
 * import { Account } from 'viem/tempo'
 *
 * const account = Account.fromP256('0x...')
 * ```
 *
 * @param privateKey P256 private key.
 * @returns Account.
 */
export function fromP256<const options extends fromP256.Options>(
  privateKey: Hex.Hex,
  options: options | fromP256.Options = {},
): fromP256.ReturnValue<options> {
  const {
    access,
    keyAuthorization,
    keyAuthorizationManager,
    internal_version,
  } = options
  const publicKey = P256.getPublicKey({ privateKey })

  return from({
    ...(access ? { access, keyAuthorization, keyAuthorizationManager } : {}),
    internal_version,
    keyType: 'p256',
    publicKey,
    async sign({ hash }) {
      const signature = P256.sign({ payload: hash, privateKey })
      return SignatureEnvelope.serialize({
        signature,
        publicKey,
        type: 'p256',
      })
    },
  }) as never
}

export declare namespace fromP256 {
  export type Options = Pick<
    from.Parameters,
    | 'access'
    | 'internal_version'
    | 'keyAuthorization'
    | 'keyAuthorizationManager'
  >

  export type ReturnValue<options extends Options = Options> =
    from.ReturnValue<options>
}

/**
 * Instantiates an Account from a Secp256k1 private key.
 *
 * @example
 * ```ts
 * import { Account } from 'viem/tempo'
 *
 * const account = Account.fromSecp256k1('0x...')
 * ```
 *
 * @param privateKey Secp256k1 private key.
 * @returns Account.
 */
export function fromSecp256k1<const options extends fromSecp256k1.Options>(
  privateKey: Hex.Hex,
  options: options | fromSecp256k1.Options = {},
): fromSecp256k1.ReturnValue<options> {
  const {
    access,
    keyAuthorization,
    keyAuthorizationManager,
    internal_version,
  } = options
  const publicKey = Secp256k1.getPublicKey({ privateKey })

  return from({
    ...(access ? { access, keyAuthorization, keyAuthorizationManager } : {}),
    internal_version,
    keyType: 'secp256k1',
    publicKey,
    async sign(parameters) {
      const { hash } = parameters
      const signature = Secp256k1.sign({ payload: hash, privateKey })
      return Signature.toHex(signature)
    },
  }) as never
}

export declare namespace fromSecp256k1 {
  export type Options = Pick<
    from.Parameters,
    | 'access'
    | 'internal_version'
    | 'keyAuthorization'
    | 'keyAuthorizationManager'
  >

  export type ReturnValue<options extends Options = Options> =
    from.ReturnValue<options>
}

/**
 * Instantiates an Account for a configurable account (TIP-1107) config.
 *
 * The returned account does not hold a key itself. Omit `address` or set it to
 * `infer` to derive an account address from its initial config. For a current
 * config, set `address` to the stable account address. For an account
 * upgraded in place with `Actions.accounts.upgrade`, set `address` to the
 * upgraded account and pass the installed owners and threshold as `upgrade`.
 * Pass the address directly for an address-only account.
 *
 * Owners can be accounts or addresses directly, or weighted `{ owner, weight }`
 * entries. Direct owners default to weight `1`, and `threshold` defaults to `1`.
 * Local owner accounts are retained for signing, using primitive signatures.
 * Configs containing only owner addresses require external approvals through
 * `signatures`.
 *
 * Normalizes supplied config fields with `AccountConfig.from`, so callers do
 * not need to normalize owner ordering themselves.
 *
 * `sign`, `signMessage`, and `signTypedData` return a configurable signature
 * envelope with local owner approvals up to the config threshold. Signatures
 * verify against the account's current config, so a config update invalidates
 * earlier signatures. Verify them with `verifyHash`, `verifyMessage`, or
 * `verifyTypedData` on a Tempo client, which use the signature verifier
 * precompile. A registered account (after its first transaction or an upgrade)
 * carries the account code marker and answers ERC-1271 `isValidSignature` and
 * `onERC721Received` through a shim. A counterfactual account has no code, so
 * ERC-1271 verifiers do not accept its signatures until it is registered.
 *
 * A derived account's address is the last 20 bytes of a keccak256 hash of its
 * version-zero config (TIP-1107), so it stays fixed across config updates. An
 * upgraded account keeps its existing address.
 *
 * Tempo stores a commitment to the current config, not its fields. Retain the
 * current config, or recover it from the account's
 * `ConfigurableAccountConfigUpdated` events (registration emits version `0`),
 * starting from `AccountUpgraded` for an upgraded account.
 *
 * Pass `access` to sign as an access key of another account (TIP-1111). The
 * parent authorizes the account's address with key type `configurable`, and the
 * returned access key account signs as the parent: a keychain envelope wraps
 * the owner quorum over `keccak256(0x04 || hash || parent)`. Requires the T14
 * hardfork.
 *
 * @example
 * ```ts
 * import { Account } from 'viem/tempo'
 *
 * const account = Account.fromConfig({
 *   owners: [owner_1, owner_2],
 *   threshold: 2,
 * })
 *
 * // The account config is inferred from the account.
 * const request = await client.prepareTransactionRequest({ account, ...rest })
 *
 * const transaction = await client.signTransaction(request)
 * ```
 *
 * @example
 * ### Access Key
 *
 * ```ts
 * import { Account, Actions } from 'viem/tempo'
 *
 * const accessKey = Account.fromConfig(
 *   { owners: [owner_1, owner_2], threshold: 2 },
 *   { access: treasury },
 * )
 *
 * await Actions.accessKey.authorizeSync(client, { account: treasury, accessKey })
 *
 * await client.sendTransaction({ account: accessKey, calls })
 * ```
 *
 * @param value Initial config, current config, upgrade config, or account address.
 * @param options Options.
 * @returns Configurable account, or an access key account when `access` is set.
 */
export function fromConfig<const options extends fromConfig.Options = {}>(
  value: fromConfig.InitialConfig,
  options?: options | fromConfig.Options,
): fromConfig.ReturnValue<options, AccountConfig.Config>
export function fromConfig<const options extends fromConfig.Options = {}>(
  value: fromConfig.CurrentConfig,
  options?: options | fromConfig.Options,
): fromConfig.ReturnValue<options, AccountConfig.Config>
export function fromConfig<const options extends fromConfig.Options = {}>(
  value: fromConfig.UpgradeConfig,
  options?: options | fromConfig.Options,
): fromConfig.ReturnValue<options, AccountConfig.Config>
export function fromConfig<const options extends fromConfig.Options = {}>(
  address: Address.Address,
  options?: options | fromConfig.Options,
): fromConfig.ReturnValue<options, undefined>
export function fromConfig<const options extends fromConfig.Options = {}>(
  value: fromConfig.Parameters,
  options?: options | fromConfig.Options,
): fromConfig.ReturnValue<options>
export function fromConfig(
  value: fromConfig.Parameters,
  options: fromConfig.Options = {},
): ConfigurableAccount | AccessKeyAccount {
  const configInput = (() => {
    if (typeof value === 'string') return undefined
    if ('upgrade' in value) return value.upgrade
    const { address: _, ...config } = value as fromConfig.InitialConfig
    return config
  })()
  const config = (() => {
    if (!configInput) return undefined
    const ownerEntries = configInput.owners.map((value) =>
      typeof value === 'string' || 'address' in value
        ? { owner: value, weight: 1 }
        : value,
    )
    const owners = ownerEntries.map(({ owner, weight }) => ({
      owner: typeof owner === 'string' ? owner : owner.address,
      weight,
    }))
    const threshold = configInput.threshold ?? 1
    if (typeof value !== 'string' && 'upgrade' in value)
      return AccountConfig.fromUpgrade(value.address, { owners, threshold })
    return AccountConfig.from({ ...configInput, owners, threshold })
  })()
  if (typeof value !== 'string' && !('upgrade' in value)) {
    if (
      (value.address === undefined || value.address === 'infer') &&
      config!.version !== 0n
    )
      throw new Error('An initial account config must have version zero.')
    if (
      value.address !== undefined &&
      value.address !== 'infer' &&
      config!.version === 0n
    )
      throw new Error('A current account config must have a version.')
  }
  const address = Address.checksum(
    (() => {
      if (typeof value === 'string') return value
      if (value.address === undefined || value.address === 'infer')
        return AccountConfig.getAddress(config!)
      return value.address
    })(),
  )
  const ownerAccounts: LocalAccount[] = (() => {
    if (!configInput) return []
    return configInput.owners.flatMap((value) => {
      const owner =
        typeof value === 'string' || 'address' in value ? value : value.owner
      return typeof owner === 'string' ? [] : [parseAccount(owner)]
    })
  })()
  if (
    ownerAccounts.some(
      (owner) => owner.source === 'configurable' || isAccessKeyAccount(owner),
    )
  )
    throw new Error(
      'Configurable account owners must use primitive signatures.',
    )
  const owners =
    config?.owners.flatMap(({ owner }) => {
      const account = ownerAccounts.find((account) =>
        Address.isEqual(account.address, owner),
      )
      return account ? [account] : []
    }) ?? []

  const account: ConfigurableAccount = {
    address,
    config,
    owners,
    publicKey: '0x',
    source: 'configurable',
    type: 'local',
    async sign({ hash }) {
      return SignatureEnvelope.serialize(
        await signConfigurable(account, {
          payload: hash,
          slhDsa: { role: 'configurableMessage', hash },
        }),
      )
    },
    async signMessage({ message }) {
      return await account.sign({ hash: hashMessage(message) })
    },
    async signTransaction(transaction, options) {
      const { serializer = Transaction.serialize } = options ?? {}
      const request = transaction as Transaction.TransactionSerializableTempo
      if (request.owner) {
        const owner = parseAccount(request.owner)
        if (owner.type !== 'local')
          throw new Error(
            'A local owner account is required to approve a configurable account transaction.',
          )
        if (owner.source !== 'root')
          throw new Error(
            'A Tempo owner account is required to approve a configurable account transaction.',
          )
        const { owner: _, ...ownerRequest } = request
        return await owner.signTransaction(ownerRequest as never, options)
      }
      if (owners.length === 0)
        return (await serializer(transaction as never)) as Hex.Hex

      const presign = {
        ...request,
        signatures: undefined,
        ...(request.feePayerSignature === undefined
          ? {}
          : { feePayerSignature: null }),
      }
      const serializedPresign = (await serializer(presign as never)) as Hex.Hex
      const payload = keccak256(serializedPresign)
      const simulation = request.accountSimulation
      if (request.from && !Address.isEqual(request.from, address))
        throw new Error(
          'Configurable account does not match the transaction sender.',
        )

      const signature = await signConfigurable(account, {
        config: simulation?.config,
        payload,
        signatures: request.signatures?.map((signature) =>
          parseApproval(signature),
        ),
        slhDsa: {
          role: 'configurableTx',
          transaction: serializedPresign,
        },
      })
      return (await serializer(
        transaction as never,
        signature as never,
      )) as Hex.Hex
    },
    async signTypedData(typedData) {
      return await account.sign({ hash: hashTypedData(typedData) })
    },
  }
  if (options.access)
    return toAccessKey(account, { ...options, access: options.access })
  return account
}

export declare namespace fromConfig {
  /** Initial version-zero account config. */
  export type Config = InitialConfig

  /** Stable configurable account address and its current config. */
  export type CurrentConfig = {
    /** Stable configurable account address. */
    address: Address.Address
    /** Weighted owners. */
    owners: readonly Owner[]
    /** Caller-chosen 32-byte salt. */
    salt: AccountConfig.Config['salt']
    /** Minimum total owner weight required for authorization. */
    threshold: AccountConfig.Config['threshold']
    /** Current configuration version. */
    version: AccountConfig.Config<bigint | number>['version']
  }

  /** Initial version-zero account config. */
  export type InitialConfig = {
    /** Derives the stable account address from this initial config. */
    address?: 'infer' | undefined
    /** Weighted owners. */
    owners: readonly Owner[]
    /** Caller-chosen 32-byte salt. */
    salt?: AccountConfig.Input['salt'] | undefined
    /** Minimum owner weight required for authorization. */
    threshold?: number | undefined
    /** Initial configuration version. */
    version?: 0 | 0n | undefined
  }

  /** Options for {@link fromConfig}. */
  export type Options = {
    /** Parent account whose access key the configurable account is (TIP-1111). */
    access?: viem_Account | Address.Address | undefined
    /**
     * Signed key authorization of the configurable account, which the access key
     * attaches to its transactions until the chain registers it. Requires
     * `access`, and is ignored when `keyAuthorizationManager` is set.
     */
    keyAuthorization?: KeyAuthorization.Signed | undefined
    /** Pending key authorization manager. Requires `access`. */
    keyAuthorizationManager?: KeyAuthorizationManager | undefined
  }

  /** Configurable account owner account or address, optionally with an explicit weight. */
  export type Owner =
    | Address.Address
    | (LocalAccount & { accessKeyAddress?: never; owners?: never })
    | (Omit<AccountConfig.Owner, 'owner'> & {
        owner:
          | Address.Address
          | (LocalAccount & { accessKeyAddress?: never; owners?: never })
      })

  /** Parameters for {@link fromConfig}. */
  export type Parameters =
    | Address.Address
    | CurrentConfig
    | InitialConfig
    | UpgradeConfig

  /** Access key account when `access` is set, otherwise a configurable account. */
  export type ReturnValue<
    options extends Options = Options,
    config extends AccountConfig.Config | undefined =
      | AccountConfig.Config
      | undefined,
  > = options extends { access: viem_Account | Address.Address }
    ? AccessKeyAccount
    : ConfigurableAccount<config>

  /** Account upgraded in place and the owners and threshold it installed. */
  export type UpgradeConfig = {
    /** Upgraded account address. */
    address: Address.Address
    /** Owners and threshold installed by the upgrade. */
    upgrade: {
      /** Weighted owners. */
      owners: readonly Owner[]
      /** Minimum owner weight required for authorization. */
      threshold?: number | undefined
    }
  }
}

/**
 * Configurable account (TIP-1107) returned by {@link fromConfig}.
 *
 * Its signatures verify against the account's current config through Tempo's
 * `verifyHash`, and a config update invalidates earlier signatures. A registered
 * account also answers ERC-1271 `isValidSignature`; a counterfactual account
 * has no code, so only `verifyHash` verifies its signatures.
 */
export type ConfigurableAccount<
  config extends AccountConfig.Config | undefined =
    | AccountConfig.Config
    | undefined,
> = RequiredBy<LocalAccount<'configurable'>, 'sign'> & {
  /** Normalized config, or `undefined` for an address-only account. */
  config: config
  /** @internal Local owner accounts available for signing. */
  owners: readonly LocalAccount[]
}

/** Wraps a configurable account as an access key of a parent account (TIP-1111). */
// biome-ignore lint/correctness/noUnusedVariables: declaration merge
function toAccessKey(
  account: ConfigurableAccount,
  options: toAccessKey.Options,
): AccessKeyAccount {
  const { access, keyAuthorization } = options
  const { address: parentAddress } = parseAccount(access)
  const accessKeyAddress = account.address
  if (Address.isEqual(parentAddress, accessKeyAddress))
    throw new Error('A configurable account cannot be its own access key.')
  if (
    keyAuthorization &&
    (keyAuthorization.type !== 'configurable' ||
      !Address.isEqual(keyAuthorization.address, accessKeyAddress))
  )
    throw new Error('Key authorization does not authorize this access key.')
  const keyAuthorizationManager =
    options.keyAuthorizationManager ??
    (keyAuthorization ? pending(keyAuthorization) : undefined)

  async function sign(parameters: {
    hash: Hex.Hex
    raw?: boolean | undefined
  }) {
    const { hash, raw } = parameters
    if (raw) return await account.sign({ hash })
    const inner = await signConfigurable(account, {
      payload: keccak256(Hex.concat('0x04', hash, parentAddress)),
      slhDsa: {
        account: parentAddress,
        hash,
        role: 'configurableKeychainMessage',
      },
    })
    return SignatureEnvelope.serialize(
      SignatureEnvelope.from({
        inner,
        type: 'keychain',
        userAddress: parentAddress,
        version: 'v2',
      }),
    )
  }

  return {
    accessKeyAddress,
    address: Address.checksum(parentAddress),
    delegate: account,
    keyAuthorizationManager,
    keyType: 'configurable',
    publicKey: '0x',
    sign,
    async signAuthorization() {
      throw new Error('A configurable access key cannot sign authorizations.')
    },
    async signMessage({ message }) {
      return await sign({ hash: hashMessage(message) })
    },
    async signTransaction(transaction, options) {
      const { serializer = Transaction.serialize } = options ?? {}
      const request = transaction as Transaction.TransactionSerializableTempo
      if (request.owner) {
        const owner = parseAccount(request.owner)
        if (owner.type !== 'local')
          throw new Error(
            'A local owner account is required to approve a configurable account transaction.',
          )
        if (owner.source !== 'root')
          throw new Error(
            'A Tempo owner account is required to approve a configurable account transaction.',
          )
        const { owner: _, ...ownerRequest } = request
        return await owner.signTransaction(ownerRequest as never, options)
      }
      if (request.from && !Address.isEqual(request.from, parentAddress))
        throw new Error(
          'Access key account does not match the transaction sender.',
        )
      if (account.owners.length === 0)
        return (await serializer(transaction as never)) as Hex.Hex

      const presign = {
        ...request,
        signatures: undefined,
        ...(request.feePayerSignature === undefined
          ? {}
          : { feePayerSignature: null }),
      }
      const serializedPresign = (await serializer(presign as never)) as Hex.Hex
      const payload = keccak256(serializedPresign)
      const inner = await signConfigurable(account, {
        config: request.accountSimulation?.config,
        payload: keccak256(Hex.concat('0x04', payload, parentAddress)),
        signatures: request.signatures?.map((signature) =>
          parseApproval(signature),
        ),
        slhDsa: {
          role: 'configurableKeychainTx',
          transaction: serializedPresign,
          userAddress: parentAddress,
        },
      })
      const signature = SignatureEnvelope.from({
        inner,
        type: 'keychain',
        userAddress: parentAddress,
        version: 'v2',
      })
      return (await serializer(
        transaction as never,
        signature as never,
      )) as Hex.Hex
    },
    async signTypedData(typedData) {
      return await sign({ hash: hashTypedData(typedData) })
    },
    async signVoucher(parameters) {
      return await sign({ hash: getVoucherSignPayload(parameters), raw: true })
    },
    source: 'accessKey',
    type: 'local',
  }
}

declare namespace toAccessKey {
  type Options = fromConfig.Options & {
    access: viem_Account | Address.Address
  }
}

function isConfigurableAccount(
  account: LocalAccount,
): account is ConfigurableAccount {
  return account.source === 'configurable'
}

type SlhDsaConfigurableRole =
  | { role: 'configurableTx'; transaction: Hex.Hex }
  | {
      role: 'configurableKeychainTx'
      transaction: Hex.Hex
      userAddress: Address.Address
    }
  | { role: 'configurableKeyAuthorization'; keyAuthorization: Hex.Hex }
  | { role: 'configurableMessage'; hash: Hex.Hex }
  | {
      role: 'configurableKeychainMessage'
      account: Address.Address
      hash: Hex.Hex
    }

type SlhDsaSignerAccount = LocalAccount & {
  keyType: 'mlDsa87' | 'slhDsa128'
  signSlhDsaPayload: (parameters: {
    context: Bytes.Bytes
    payload: Hex.Hex
  }) => Promise<Hex.Hex>
}

function isSlhDsaSignerAccount(
  account: LocalAccount,
): account is SlhDsaSignerAccount {
  return (
    'signSlhDsaPayload' in account &&
    typeof (account as { signSlhDsaPayload?: unknown }).signSlhDsaPayload ===
      'function'
  )
}

async function signConfigurable(
  account: ConfigurableAccount,
  parameters: {
    config?: AccountConfig.Config | undefined
    payload: Hex.Hex
    signatures?: readonly SignatureEnvelope.Primitive[] | undefined
    slhDsa?: SlhDsaConfigurableRole | undefined
  },
): Promise<SignatureEnvelope.Configurable> {
  const {
    config,
    payload,
    signatures: providedSignatures = [],
    slhDsa,
  } = parameters
  const currentConfig = config ?? account.config
  if (!currentConfig)
    throw new Error('A current account config is required for local signing.')
  const digest = AccountConfig.getSignPayload({
    account: account.address,
    config: currentConfig,
    payload,
  })
  const signatures = [...providedSignatures]
  const signedOwners = new Set<Address.Address>()
  let weight = 0

  for (const signature of providedSignatures) {
    const address = SignatureEnvelope.extractAddress({
      payload: digest,
      signature,
    }).toLowerCase() as Address.Address
    const owner = currentConfig.owners.find((owner) =>
      Address.isEqual(owner.owner, address),
    )
    if (!owner || signedOwners.has(address)) continue
    signedOwners.add(address)
    weight += Number(owner.weight)
  }

  const owners = [...currentConfig.owners].sort(
    (a, b) =>
      Number(b.weight) - Number(a.weight) ||
      a.owner.toLowerCase().localeCompare(b.owner.toLowerCase()),
  )
  for (const owner of owners) {
    if (weight >= Number(currentConfig.threshold)) break
    const address = owner.owner.toLowerCase() as Address.Address
    if (signedOwners.has(address)) continue
    const ownerAccount = account.owners.find((account) =>
      Address.isEqual(account.address, owner.owner),
    )
    if (!ownerAccount) continue

    if (isSlhDsaSignerAccount(ownerAccount)) {
      const slhSign = (() => {
        const version = currentConfig.version
        if (!slhDsa)
          return SignatureEnvelope.getSlhDsaSignPayload({
            account: account.address,
            hash: payload,
            role: 'configurableMessage',
            version,
          })
        switch (slhDsa.role) {
          case 'configurableTx':
            return SignatureEnvelope.getSlhDsaSignPayload({
              account: account.address,
              role: 'configurableTx',
              transaction: slhDsa.transaction,
              version,
            })
          case 'configurableKeychainTx':
            return SignatureEnvelope.getSlhDsaSignPayload({
              delegateAccount: account.address,
              role: 'configurableKeychainTx',
              transaction: slhDsa.transaction,
              userAddress: slhDsa.userAddress,
              version,
            })
          case 'configurableKeyAuthorization':
            return SignatureEnvelope.getSlhDsaSignPayload({
              account: account.address,
              keyAuthorization: slhDsa.keyAuthorization,
              role: 'configurableKeyAuthorization',
              version,
            })
          case 'configurableMessage':
            return SignatureEnvelope.getSlhDsaSignPayload({
              account: account.address,
              hash: slhDsa.hash,
              role: 'configurableMessage',
              version,
            })
          case 'configurableKeychainMessage':
            return SignatureEnvelope.getSlhDsaSignPayload({
              account: slhDsa.account,
              delegateAccount: account.address,
              hash: slhDsa.hash,
              role: 'configurableKeychainMessage',
              version,
            })
        }
      })()
      signatures.push(
        parseApproval(await ownerAccount.signSlhDsaPayload(slhSign)),
      )
    } else {
      if (!ownerAccount.sign)
        throw new Error('Configurable account owner account cannot sign.')
      signatures.push(parseApproval(await ownerAccount.sign({ hash: digest })))
    }

    signedOwners.add(address)
    weight += Number(owner.weight)
    if (weight >= Number(currentConfig.threshold)) break
  }

  if (weight < Number(currentConfig.threshold))
    throw new Error('Local owners do not meet the threshold.')

  return SignatureEnvelope.from({
    account: account.address,
    config: currentConfig,
    signatures: SignatureEnvelope.sortApprovals({
      account: account.address,
      config: currentConfig,
      payload,
      signatures,
    }),
  }) as SignatureEnvelope.Configurable
}

/**
 * Instantiates an Account from a WebAuthn credential.
 *
 * @example
 *
 * ### Create Passkey + Instantiate Account
 *
 * Create a credential with `WebAuthnP256.createCredential` and then instantiate
 * a Viem Account with `Account.fromWebAuthnP256`.
 *
 * It is highly recommended to store the credential's public key in an external store
 * for future use (ie. for future calls to `WebAuthnP256.getCredential`).
 *
 * ```ts
 * import { Account, WebAuthnP256 } from 'viem/tempo'
 * import { publicKeyStore } from './store'
 *
 * // 1. Create credential
 * const credential = await WebAuthnP256.createCredential({ name: 'Example' })
 *
 * // 2. Instantiate account
 * const account = Account.fromWebAuthnP256(credential)
 *
 * // 3. Store public key
 * await publicKeyStore.set(credential.id, credential.publicKey)
 *
 * ```
 *
 * @example
 *
 * ### Get Credential + Instantiate Account
 *
 * Gets a credential from `WebAuthnP256.getCredential` and then instantiates
 * an account with `Account.fromWebAuthnP256`.
 *
 * The `getPublicKey` function is required to fetch the public key paired with the credential
 * from an external store. The public key is required to derive the account's address.
 *
 * ```ts
 * import { Account, WebAuthnP256 } from 'viem/tempo'
 * import { publicKeyStore } from './store'
 *
 * // 1. Get credential
 * const credential = await WebAuthnP256.getCredential({
 *   async getPublicKey(credential) {
 *     // 2. Get public key from external store.
 *     return await publicKeyStore.get(credential.id)
 *   }
 * })
 *
 * // 3. Instantiate account
 * const account = Account.fromWebAuthnP256(credential)
 * ```
 *
 * @param credential WebAuthnP256 credential.
 * @returns Account.
 */
export function fromWebAuthnP256(
  credential: fromWebAuthnP256.Credential,
  options: fromWebAuthnP256.Options = {},
): fromWebAuthnP256.ReturnValue {
  const { id } = credential
  const publicKey = PublicKey.fromHex(credential.publicKey)
  return from({
    keyType: 'webAuthn',
    publicKey,
    async sign({ hash }) {
      const { metadata, signature } = await WebAuthnP256.sign({
        ...options,
        challenge: hash,
        credentialId: id,
      })
      return SignatureEnvelope.serialize({
        publicKey,
        metadata,
        signature,
        type: 'webAuthn',
      })
    },
  })
}

export declare namespace fromWebAuthnP256 {
  export type Credential = {
    id: WebAuthnP256.P256Credential['id']
    publicKey: Hex.Hex
  }

  export type Options = {
    getFn?: WebAuthnP256.sign.Options['getFn'] | undefined
    rpId?: WebAuthnP256.sign.Options['rpId'] | undefined
  }

  export type ReturnValue = from.ReturnValue
}

/**
 * Instantiates an Account from a P256 private key.
 *
 * @example
 * ```ts
 * import { Account } from 'viem/tempo'
 * import { WebCryptoP256 } from 'ox'
 *
 * const keyPair = await WebCryptoP256.createKeyPair()
 *
 * const account = Account.fromWebCryptoP256(keyPair)
 * ```
 *
 * @param keyPair WebCryptoP256 key pair.
 * @returns Account.
 */
export function fromWebCryptoP256<
  const options extends fromWebCryptoP256.Options,
>(
  keyPair: Awaited<ReturnType<typeof WebCryptoP256.createKeyPair>>,
  options: options | fromWebCryptoP256.Options = {},
): fromWebCryptoP256.ReturnValue<options> {
  const {
    access,
    keyAuthorization,
    keyAuthorizationManager,
    internal_version,
  } = options
  const { publicKey, privateKey } = keyPair

  return from({
    ...(access ? { access, keyAuthorization, keyAuthorizationManager } : {}),
    internal_version,
    keyType: 'p256',
    publicKey,
    async sign({ hash }) {
      const signature = await WebCryptoP256.sign({ payload: hash, privateKey })
      return SignatureEnvelope.serialize({
        signature,
        prehash: true,
        publicKey,
        type: 'p256',
      })
    },
  }) as never
}

export declare namespace fromWebCryptoP256 {
  export type Options = Pick<
    from.Parameters,
    | 'access'
    | 'internal_version'
    | 'keyAuthorization'
    | 'keyAuthorizationManager'
  >

  export type ReturnValue<options extends Options = Options> =
    from.ReturnValue<options>
}

/**
 * Instantiates an Account from an SLH-DSA-SHAKE-128s (`0x06`, TIP-1190)
 * 64-byte FIPS 205 private key.
 *
 * Supports standalone transactions, Keychain V2 direct access keys (`access`),
 * `configV0` configurable account owner approvals, key
 * authorizations, and `verify` message signing using
 * HashSLH-DSA-SHAKE-128s with the TIP-1190 domain-separated contexts.
 */
export function fromSlhDsa128<const options extends fromSlhDsa128.Options = {}>(
  privateKey: Hex.Hex,
  options: options | fromSlhDsa128.Options = {},
): fromSlhDsa128.ReturnValue<options> {
  const {
    access,
    keyAuthorization,
    keyAuthorizationManager,
    internal_version = 'v2',
  } = options
  const publicKey = SlhDsaShake128s.getPublicKey({ privateKey })
  const signerAddress = Address.checksum(
    SignatureEnvelope.deriveSlhDsa128Address(publicKey),
  )

  async function signSlhDsaPayload(parameters: {
    context: Bytes.Bytes
    payload: Hex.Hex
  }): Promise<Hex.Hex> {
    const signature = SlhDsaShake128s.sign({
      context: parameters.context,
      payload: parameters.payload,
      prehash: 'shake256',
      privateKey,
    })
    return SignatureEnvelope.serialize({
      publicKey,
      signature,
      type: 'slhDsa128',
    })
  }

  if (access) {
    if (internal_version === 'v1')
      throw new Error(
        'SLH-DSA-128s access keys require keychain V2 (TIP-1190).',
      )
    const { address: parentAddress } = parseAccount(access)
    if (
      keyAuthorization &&
      !Address.isEqual(keyAuthorization.address, signerAddress)
    )
      throw new Error('Key authorization does not authorize this access key.')
    const manager =
      keyAuthorizationManager ??
      (keyAuthorization ? pending(keyAuthorization) : undefined)

    async function preAuthorize(signature: Hex.Hex) {
      if (!keyAuthorization || !manager) return signature
      const pendingAuth = await manager.get({
        address: Address.checksum(parentAddress),
        accessKey: signerAddress,
        chainId: Number(keyAuthorization.chainId),
      })
      if (!pendingAuth) return signature
      return SignaturePreAuthorized.wrap({
        keyAuthorization: pendingAuth,
        signature: SignatureEnvelope.from(
          signature,
        ) as SignatureEnvelope.Keychain,
      })
    }

    async function signAccessKey({
      hash,
      raw,
    }: {
      hash: Hex.Hex
      raw?: boolean | undefined
    }): Promise<Hex.Hex> {
      if (raw)
        return await signSlhDsaPayload(
          SignatureEnvelope.getSlhDsaSignPayload({ hash, role: 'message' }),
        )
      const innerHex = await signSlhDsaPayload(
        SignatureEnvelope.getSlhDsaSignPayload({
          account: parentAddress,
          hash,
          role: 'keychainMessage',
        }),
      )
      const wrapped = SignatureEnvelope.serialize(
        SignatureEnvelope.from({
          inner: SignatureEnvelope.from(innerHex),
          type: 'keychain',
          userAddress: parentAddress,
          version: 'v2',
        }),
      )
      return await preAuthorize(wrapped)
    }

    return {
      accessKeyAddress: signerAddress,
      address: Address.checksum(parentAddress),
      keyAuthorizationManager: manager,
      keyType: 'slhDsa128',
      publicKey,
      sign: signAccessKey,
      async signAuthorization() {
        throw new Error(
          'SLH-DSA signatures are not allowed in tempo_authorization_list (TIP-1190).',
        )
      },
      async signMessage({ message }) {
        return await signAccessKey({ hash: hashMessage(message) })
      },
      async signTransaction(transaction, options) {
        const { serializer = Transaction.serialize } = options ?? {}
        const presign =
          'feePayerSignature' in transaction && transaction.feePayerSignature
            ? { ...transaction, feePayerSignature: null }
            : transaction
        const serializedPresign = (await serializer(
          presign as never,
        )) as Hex.Hex
        const innerHex = await signSlhDsaPayload(
          SignatureEnvelope.getSlhDsaSignPayload({
            role: 'keychainTx',
            transaction: serializedPresign,
            userAddress: parentAddress,
          }),
        )
        const envelope = SignatureEnvelope.from({
          inner: SignatureEnvelope.from(innerHex),
          type: 'keychain',
          userAddress: parentAddress,
          version: 'v2',
        })
        return await serializer(transaction, envelope as never)
      },
      async signTypedData(typedData) {
        return await signAccessKey({ hash: hashTypedData(typedData) })
      },
      async signVoucher() {
        throw new Error(
          'SLH-DSA signatures are not supported for payment-channel vouchers (TIP-1190).',
        )
      },
      source: 'accessKey',
      type: 'local',
    } satisfies AccessKeyAccount as never
  }

  async function signRoot({ hash }: { hash: Hex.Hex }): Promise<Hex.Hex> {
    return await signSlhDsaPayload(
      SignatureEnvelope.getSlhDsaSignPayload({ hash, role: 'message' }),
    )
  }

  const rootAccount: RootAccount & {
    signSlhDsaPayload: typeof signSlhDsaPayload
  } = {
    address: signerAddress,
    keyType: 'slhDsa128',
    publicKey,
    sign: signRoot,
    signSlhDsaPayload,
    async signAuthorization() {
      throw new Error(
        'SLH-DSA signatures are not allowed in tempo_authorization_list (TIP-1190).',
      )
    },
    async signKeyAuthorization(key, parameters) {
      const { chainId, expiry, limits, scopes, witness } = parameters
      const { accessKeyAddress, keyType: type } = resolveAccessKey(key)
      const unsigned = {
        address: accessKeyAddress,
        chainId,
        expiry,
        limits,
        scopes,
        type,
        ...(witness ? { witness } : {}),
      } as KeyAuthorization.KeyAuthorization
      const signatureHex = await signSlhDsaPayload(
        SignatureEnvelope.getSlhDsaSignPayload({
          keyAuthorization: KeyAuthorization.getSignBytes(unsigned),
          role: 'keyAuthorization',
        }),
      )
      return KeyAuthorization.from({
        ...unsigned,
        signature: SignatureEnvelope.from(signatureHex),
      } as never)
    },
    async signMessage({ message }) {
      return await signRoot({ hash: hashMessage(message) })
    },
    async signTransaction(transaction, options) {
      const { serializer = Transaction.serialize } = options ?? {}
      const presign =
        'feePayerSignature' in transaction && transaction.feePayerSignature
          ? { ...transaction, feePayerSignature: null }
          : transaction
      const serializedPresign = (await serializer(presign as never)) as Hex.Hex

      const { accountSimulation, from } = transaction as {
        from?: Address.Address
        accountSimulation?: {
          config: AccountConfig.Config
          signer?: Address.Address | undefined
        }
      }
      if (accountSimulation) {
        if (!from)
          throw new Error(
            'A configurable account sender is required for signing.',
          )
        const config = AccountConfig.from(accountSimulation.config)
        const { signer = from } = accountSimulation
        const slhSign = Address.isEqual(signer, from)
          ? SignatureEnvelope.getSlhDsaSignPayload({
              account: signer,
              role: 'configurableTx',
              transaction: serializedPresign,
              version: config.version,
            })
          : SignatureEnvelope.getSlhDsaSignPayload({
              delegateAccount: signer,
              role: 'configurableKeychainTx',
              transaction: serializedPresign,
              userAddress: from,
              version: config.version,
            })
        return await signSlhDsaPayload(slhSign)
      }

      const signatureHex = await signSlhDsaPayload(
        SignatureEnvelope.getSlhDsaSignPayload({
          role: 'tx',
          transaction: serializedPresign,
        }),
      )
      const envelope = SignatureEnvelope.from(signatureHex)
      return await serializer(transaction, envelope as never)
    },
    async signTypedData(typedData) {
      return await signRoot({ hash: hashTypedData(typedData) })
    },
    async signVoucher() {
      throw new Error(
        'SLH-DSA signatures are not supported for payment-channel vouchers (TIP-1190).',
      )
    },
    source: 'root',
    type: 'local',
  }
  return rootAccount as never
}

export declare namespace fromSlhDsa128 {
  export type Options = Pick<
    from.Parameters,
    | 'access'
    | 'internal_version'
    | 'keyAuthorization'
    | 'keyAuthorizationManager'
  >

  export type ReturnValue<options extends Options = Options> =
    from.ReturnValue<options>
}

/**
 * Instantiates an Account from an ML-DSA-87 (`0x0a`, TIP-1193) 32-byte FIPS 204
 * private key seed.
 *
 * Supports standalone transactions, Keychain V2 direct access keys (`access`),
 * `configV0` configurable account owner approvals, key authorizations, and
 * `verify` message signing. Every signing role signs `SHA-512(X)` with pure
 * ML-DSA-87 under the TIP-1190 role context.
 */
export function fromMlDsa87<const options extends fromMlDsa87.Options = {}>(
  privateKey: Hex.Hex,
  options: options | fromMlDsa87.Options = {},
): fromMlDsa87.ReturnValue<options> {
  const {
    access,
    keyAuthorization,
    keyAuthorizationManager,
    internal_version = 'v2',
  } = options
  const publicKey = MlDsa87.getPublicKey({ privateKey })
  const signerAddress = Address.checksum(
    SignatureEnvelope.deriveMlDsa87Address(publicKey),
  )

  // Signs a TIP-1190 role payload `X` under its context as `SHA-512(X)`.
  async function signSlhDsaPayload(parameters: {
    context: Bytes.Bytes
    payload: Hex.Hex
  }): Promise<Hex.Hex> {
    const signature = MlDsa87.sign({
      context: parameters.context,
      payload: sha512(Hex.toBytes(parameters.payload)),
      privateKey,
    })
    return SignatureEnvelope.serialize({
      publicKey,
      signature,
      type: 'mlDsa87',
    })
  }

  if (access) {
    if (internal_version === 'v1')
      throw new Error('ML-DSA-87 access keys require keychain V2 (TIP-1193).')
    const { address: parentAddress } = parseAccount(access)
    if (
      keyAuthorization &&
      !Address.isEqual(keyAuthorization.address, signerAddress)
    )
      throw new Error('Key authorization does not authorize this access key.')
    const manager =
      keyAuthorizationManager ??
      (keyAuthorization ? pending(keyAuthorization) : undefined)

    async function preAuthorize(signature: Hex.Hex) {
      if (!keyAuthorization || !manager) return signature
      const pendingAuth = await manager.get({
        address: Address.checksum(parentAddress),
        accessKey: signerAddress,
        chainId: Number(keyAuthorization.chainId),
      })
      if (!pendingAuth) return signature
      return SignaturePreAuthorized.wrap({
        keyAuthorization: pendingAuth,
        signature: SignatureEnvelope.from(
          signature,
        ) as SignatureEnvelope.Keychain,
      })
    }

    async function signAccessKey({
      hash,
      raw,
    }: {
      hash: Hex.Hex
      raw?: boolean | undefined
    }): Promise<Hex.Hex> {
      if (raw)
        return await signSlhDsaPayload(
          SignatureEnvelope.getSlhDsaSignPayload({ hash, role: 'message' }),
        )
      const innerHex = await signSlhDsaPayload(
        SignatureEnvelope.getSlhDsaSignPayload({
          account: parentAddress,
          hash,
          role: 'keychainMessage',
        }),
      )
      const wrapped = SignatureEnvelope.serialize(
        SignatureEnvelope.from({
          inner: SignatureEnvelope.from(innerHex),
          type: 'keychain',
          userAddress: parentAddress,
          version: 'v2',
        }),
      )
      return await preAuthorize(wrapped)
    }

    return {
      accessKeyAddress: signerAddress,
      address: Address.checksum(parentAddress),
      keyAuthorizationManager: manager,
      keyType: 'mlDsa87',
      publicKey,
      sign: signAccessKey,
      async signAuthorization() {
        throw new Error(
          'ML-DSA-87 signatures are not allowed in tempo_authorization_list (TIP-1193).',
        )
      },
      async signMessage({ message }) {
        return await signAccessKey({ hash: hashMessage(message) })
      },
      async signTransaction(transaction, options) {
        const { serializer = Transaction.serialize } = options ?? {}
        const presign =
          'feePayerSignature' in transaction && transaction.feePayerSignature
            ? { ...transaction, feePayerSignature: null }
            : transaction
        const serializedPresign = (await serializer(
          presign as never,
        )) as Hex.Hex
        const innerHex = await signSlhDsaPayload(
          SignatureEnvelope.getSlhDsaSignPayload({
            role: 'keychainTx',
            transaction: serializedPresign,
            userAddress: parentAddress,
          }),
        )
        const envelope = SignatureEnvelope.from({
          inner: SignatureEnvelope.from(innerHex),
          type: 'keychain',
          userAddress: parentAddress,
          version: 'v2',
        })
        return await serializer(transaction, envelope as never)
      },
      async signTypedData(typedData) {
        return await signAccessKey({ hash: hashTypedData(typedData) })
      },
      async signVoucher() {
        throw new Error(
          'ML-DSA-87 signatures are not supported for payment-channel vouchers (TIP-1193).',
        )
      },
      source: 'accessKey',
      type: 'local',
    } satisfies AccessKeyAccount as never
  }

  async function signRoot({ hash }: { hash: Hex.Hex }): Promise<Hex.Hex> {
    return await signSlhDsaPayload(
      SignatureEnvelope.getSlhDsaSignPayload({ hash, role: 'message' }),
    )
  }

  const rootAccount: RootAccount & {
    signSlhDsaPayload: typeof signSlhDsaPayload
  } = {
    address: signerAddress,
    keyType: 'mlDsa87',
    publicKey,
    sign: signRoot,
    signSlhDsaPayload,
    async signAuthorization() {
      throw new Error(
        'ML-DSA-87 signatures are not allowed in tempo_authorization_list (TIP-1193).',
      )
    },
    async signKeyAuthorization(key, parameters) {
      const { chainId, expiry, limits, scopes, witness } = parameters
      const { accessKeyAddress, keyType: type } = resolveAccessKey(key)
      const unsigned = {
        address: accessKeyAddress,
        chainId,
        expiry,
        limits,
        scopes,
        type,
        ...(witness ? { witness } : {}),
      } as KeyAuthorization.KeyAuthorization
      const signatureHex = await signSlhDsaPayload(
        SignatureEnvelope.getSlhDsaSignPayload({
          keyAuthorization: KeyAuthorization.getSignBytes(unsigned),
          role: 'keyAuthorization',
        }),
      )
      return KeyAuthorization.from({
        ...unsigned,
        signature: SignatureEnvelope.from(signatureHex),
      } as never)
    },
    async signMessage({ message }) {
      return await signRoot({ hash: hashMessage(message) })
    },
    async signTransaction(transaction, options) {
      const { serializer = Transaction.serialize } = options ?? {}
      const presign =
        'feePayerSignature' in transaction && transaction.feePayerSignature
          ? { ...transaction, feePayerSignature: null }
          : transaction
      const serializedPresign = (await serializer(presign as never)) as Hex.Hex

      const { accountSimulation, from } = transaction as {
        from?: Address.Address
        accountSimulation?: {
          config: AccountConfig.Config
          signer?: Address.Address | undefined
        }
      }
      if (accountSimulation) {
        if (!from)
          throw new Error(
            'A configurable account sender is required for signing.',
          )
        const config = AccountConfig.from(accountSimulation.config)
        const { signer = from } = accountSimulation
        const roleSign = Address.isEqual(signer, from)
          ? SignatureEnvelope.getSlhDsaSignPayload({
              account: signer,
              role: 'configurableTx',
              transaction: serializedPresign,
              version: config.version,
            })
          : SignatureEnvelope.getSlhDsaSignPayload({
              delegateAccount: signer,
              role: 'configurableKeychainTx',
              transaction: serializedPresign,
              userAddress: from,
              version: config.version,
            })
        return await signSlhDsaPayload(roleSign)
      }

      const signatureHex = await signSlhDsaPayload(
        SignatureEnvelope.getSlhDsaSignPayload({
          role: 'tx',
          transaction: serializedPresign,
        }),
      )
      const envelope = SignatureEnvelope.from(signatureHex)
      return await serializer(transaction, envelope as never)
    },
    async signTypedData(typedData) {
      return await signRoot({ hash: hashTypedData(typedData) })
    },
    async signVoucher() {
      throw new Error(
        'ML-DSA-87 signatures are not supported for payment-channel vouchers (TIP-1193).',
      )
    },
    source: 'root',
    type: 'local',
  }
  return rootAccount as never
}

export declare namespace fromMlDsa87 {
  export type Options = Pick<
    from.Parameters,
    | 'access'
    | 'internal_version'
    | 'keyAuthorization'
    | 'keyAuthorizationManager'
  >

  export type ReturnValue<options extends Options = Options> =
    from.ReturnValue<options>
}

export async function signVoucher(
  account: LocalAccount,
  parameters: signVoucher.Parameters,
): Promise<signVoucher.ReturnValue> {
  if ('keyType' in account && account.keyType === 'slhDsa128')
    throw new Error(
      'SLH-DSA signatures are not supported for payment-channel vouchers (TIP-1190).',
    )
  if ('keyType' in account && account.keyType === 'mlDsa87')
    throw new Error(
      'ML-DSA-87 signatures are not supported for payment-channel vouchers (TIP-1193).',
    )
  if ('signVoucher' in account && typeof account.signVoucher === 'function')
    return account.signVoucher(parameters)
  const hash = getVoucherSignPayload(parameters)
  if (isAccessKeyAccount(account)) return account.sign({ hash, raw: true })
  return account.sign!({ hash })
}

function getVoucherSignPayload(parameters: signVoucher.Parameters) {
  const { chainId, channel, cumulativeAmount } = parameters
  const channelId =
    typeof channel === 'string'
      ? channel
      : Channel.computeId(channel, {
          chainId,
        })

  return Channel.getVoucherSignPayload({
    chainId,
    channelId,
    cumulativeAmount,
  })
}

export declare namespace signVoucher {
  type Parameters = {
    /** Chain ID. */
    chainId: number | bigint
    /** Channel descriptor or ID. */
    channel: Channel.computeId.Channel | Hex.Hex
    /** Total voucher amount signed for the channel. */
    cumulativeAmount: bigint
  }

  type ReturnValue = Hex.Hex
}

function isAccessKeyAccount(
  account: LocalAccount,
): account is AccessKeyAccount {
  return account.source === 'accessKey' && 'accessKeyAddress' in account
}

/** @internal */
export function getKeyAuthorizationSignPayload(
  account: LocalAccount,
  parameters: signKeyAuthorization.Parameters,
): Hex.Hex {
  const { chainId, expiry, key, limits, scopes, witness } = parameters
  const { accessKeyAddress, keyType: type } = resolveAccessKey(key)
  if (isAccessKeyAccount(account))
    throw new Error('An access key cannot sign key authorizations.')
  // A configurable account binds its authorization to itself.
  const boundFields = isConfigurableAccount(account)
    ? { account: account.address }
    : {}
  return KeyAuthorization.getSignPayload({
    address: accessKeyAddress,
    chainId,
    expiry,
    limits,
    scopes,
    type,
    witness,
    ...boundFields,
  } as never)
}

export async function signKeyAuthorization(
  account: LocalAccount,
  parameters: signKeyAuthorization.Parameters,
): Promise<signKeyAuthorization.ReturnValue> {
  const {
    chainId,
    expiry,
    key,
    limits,
    configurable: configurableState,
    scopes,
    signatures,
    witness,
  } = parameters
  const { accessKeyAddress, keyType: type } = resolveAccessKey(key)

  const isConfigurable = isConfigurableAccount(account)
  const boundFields = isConfigurable ? { account: account.address } : {}

  const unsigned = {
    address: accessKeyAddress,
    chainId,
    expiry,
    limits,
    scopes,
    type,
    ...(witness ? { witness } : {}),
    ...boundFields,
  } as KeyAuthorization.KeyAuthorization

  const hash = getKeyAuthorizationSignPayload(account, parameters)
  const signature = await (async () => {
    if (isConfigurable) {
      if (!configurableState)
        throw new Error(
          'Configurable account state is required to sign a key authorization.',
        )
      return SignatureEnvelope.serialize(
        await signConfigurable(account, {
          config: configurableState.config,
          payload: hash,
          signatures: signatures?.map((signature) => parseApproval(signature)),
          slhDsa: {
            keyAuthorization: KeyAuthorization.getSignBytes(unsigned),
            role: 'configurableKeyAuthorization',
          },
        }),
      )
    }
    if (isSlhDsaSignerAccount(account)) {
      return await account.signSlhDsaPayload(
        SignatureEnvelope.getSlhDsaSignPayload({
          keyAuthorization: KeyAuthorization.getSignBytes(unsigned),
          role: 'keyAuthorization',
        }),
      )
    }
    return account.sign!({ hash })
  })()
  return KeyAuthorization.from({
    address: accessKeyAddress,
    chainId,
    expiry,
    limits,
    scopes,
    signature: SignatureEnvelope.from(signature),
    type,
    ...(witness ? { witness } : {}),
    ...boundFields,
  } as never)
}

export declare namespace signKeyAuthorization {
  type Parameters = Pick<
    KeyAuthorization.KeyAuthorization,
    'chainId' | 'expiry' | 'limits' | 'scopes' | 'witness'
  > & {
    key: resolveAccessKey.Parameters
    /** @internal Current state used when a configurable account signs the authorization. */
    configurable?:
      | {
          config: AccountConfig.Config
        }
      | undefined
    /** Serialized approvals from external owners. */
    signatures?: readonly SignatureEnvelope.Serialized[] | undefined
  }

  type ReturnValue = KeyAuthorization.Signed
}

/** @internal */
// biome-ignore lint/correctness/noUnusedVariables: _
function fromBase(parameters: fromBase.Parameters): Account_base {
  const {
    keyType = 'secp256k1',
    parentAddress,
    source = 'privateKey',
    internal_version = 'v2',
  } = parameters

  const address = parentAddress ?? Address.fromPublicKey(parameters.publicKey)
  const publicKey = PublicKey.toHex(parameters.publicKey, {
    includePrefix: false,
  })

  async function sign({ hash, raw }: { hash: Hex.Hex; raw?: boolean }) {
    if (raw) return await parameters.sign({ hash })
    const innerHash =
      parentAddress && internal_version === 'v2'
        ? keccak256(Hex.concat('0x04', hash, parentAddress))
        : hash
    const signature = await parameters.sign({ hash: innerHash })
    if (parentAddress)
      return SignatureEnvelope.serialize(
        SignatureEnvelope.from({
          userAddress: parentAddress,
          inner: SignatureEnvelope.from(signature),
          type: 'keychain',
          version: internal_version,
        }),
      )
    return signature
  }

  return {
    address: Address.checksum(address),
    keyType,
    sign,
    async signAuthorization(parameters) {
      const { chainId, nonce } = parameters
      const address = parameters.contractAddress ?? parameters.address
      const signature = await sign({
        hash: hashAuthorization({ address, chainId, nonce }),
      })
      const envelope = SignatureEnvelope.from(signature)
      if (envelope.type !== 'secp256k1')
        throw new Error(
          'Unsupported signature type. Expected `secp256k1` but got `' +
            envelope.type +
            '`.',
        )
      const { r, s, yParity } = envelope.signature
      return {
        address,
        chainId,
        nonce,
        r: Hex.fromNumber(r, { size: 32 }),
        s: Hex.fromNumber(s, { size: 32 }),
        yParity,
      }
    },
    async signMessage(parameters) {
      const { message } = parameters
      return await sign({ hash: hashMessage(message) })
    },
    async signTransaction(transaction, options) {
      const { serializer = Transaction.serialize } = options ?? {}
      const presign = (() => {
        if ('feePayerSignature' in transaction && transaction.feePayerSignature)
          return { ...transaction, feePayerSignature: null }
        return transaction
      })()

      const payload = keccak256(await serializer(presign))

      // Configurable account (TIP-1107): return this owner's approval, a serialized
      // primitive signature over the owner approval digest, instead of
      // a full serialized transaction. Approvals are combined later in
      // `sendTransaction({ signatures })`.
      const { accountSimulation, from } = transaction as {
        from?: Address.Address
        accountSimulation?: {
          config: AccountConfig.Config
          signer?: Address.Address | undefined
        }
      }
      if (accountSimulation) {
        if (!from)
          throw new Error(
            'A configurable account sender is required for signing.',
          )
        const config = AccountConfig.from(accountSimulation.config)
        const { signer = from } = accountSimulation
        // Owners of a configurable access key (TIP-1111) approve its keychain digest, bound to the sender.
        const digest = AccountConfig.getSignPayload({
          account: signer,
          config,
          payload: Address.isEqual(signer, from)
            ? payload
            : keccak256(Hex.concat('0x04', payload, from)),
        })
        return await sign({ hash: digest, raw: true })
      }

      const signature = await sign({ hash: payload })
      const envelope = SignatureEnvelope.from(signature)
      return await serializer(transaction, envelope as never)
    },
    async signTypedData(typedData) {
      return await sign({ hash: hashTypedData(typedData) })
    },
    async signVoucher(parameters) {
      const hash = getVoucherSignPayload(parameters)
      if (parentAddress) return await sign({ hash, raw: true })
      return await sign({ hash })
    },
    publicKey,
    source,
    type: 'local',
  }
}

declare namespace fromBase {
  export type Parameters = {
    /** Parent address. */
    parentAddress?: Address.Address | undefined
    /** Public key. */
    publicKey: PublicKey.PublicKey
    /** Key type. */
    keyType?: SignatureEnvelope.Type | undefined
    /** Pending key authorization manager. */
    keyAuthorizationManager?: KeyAuthorizationManager | undefined
    /** Sign function. */
    sign: NonNullable<LocalAccount['sign']>
    /** Source. */
    source?: string | undefined
    /** Access key version. Will be removed in a future release. @deprecated @internal */
    internal_version?: 'v1' | 'v2' | undefined
  }

  export type ReturnValue = Account_base
}

/** @internal */
// biome-ignore lint/correctness/noUnusedVariables: _
function fromRoot(parameters: fromRoot.Parameters): RootAccount {
  const account = fromBase(parameters)
  return {
    ...account,
    source: 'root',
    async signKeyAuthorization(key, parameters) {
      const { chainId, expiry, limits, scopes, witness } = parameters
      const { accessKeyAddress, keyType: type } = resolveAccessKey(key)
      const signature = await account.sign({
        hash: KeyAuthorization.getSignPayload({
          address: accessKeyAddress,
          chainId,
          expiry,
          limits,
          scopes,
          type,
          witness,
        } as never),
      })
      return KeyAuthorization.from({
        address: accessKeyAddress,
        chainId,
        expiry,
        limits,
        scopes,
        signature: SignatureEnvelope.from(signature),
        type,
        ...(witness ? { witness } : {}),
      } as never)
    },
  }
}

declare namespace fromRoot {
  export type Parameters = fromBase.Parameters

  export type ReturnValue = RootAccount
}

// biome-ignore lint/correctness/noUnusedVariables: _
function fromAccessKey(parameters: fromAccessKey.Parameters): AccessKeyAccount {
  const { access, keyAuthorization } = parameters
  const { address: parentAddress } = parseAccount(access)
  const accessKeyAddress = Address.fromPublicKey(parameters.publicKey)
  if (
    keyAuthorization &&
    !Address.isEqual(keyAuthorization.address, accessKeyAddress)
  )
    throw new Error('Key authorization does not authorize this access key.')
  const keyAuthorizationManager =
    parameters.keyAuthorizationManager ??
    (keyAuthorization ? pending(keyAuthorization) : undefined)
  const account = fromBase({
    ...parameters,
    keyAuthorizationManager,
    parentAddress,
  })

  // While the manager holds the access key's unregistered authorization, signatures
  // carry it (TIP-1165) so verifiers accept them before the chain registers the key.
  async function preAuthorize(signature: Hex.Hex) {
    const { internal_version = 'v2' } = parameters
    if (!keyAuthorization || !keyAuthorizationManager) return signature
    if (internal_version !== 'v2') return signature
    const pending = await keyAuthorizationManager.get({
      address: account.address,
      accessKey: accessKeyAddress,
      chainId: Number(keyAuthorization.chainId),
    })
    if (!pending) return signature
    return SignaturePreAuthorized.wrap({
      keyAuthorization: pending,
      signature: SignatureEnvelope.from(
        signature,
      ) as SignatureEnvelope.Keychain,
    })
  }

  return {
    ...account,
    accessKeyAddress,
    keyAuthorizationManager,
    keyType: account.keyType as Exclude<SignatureEnvelope.Type, 'slhDsa256'>,
    async sign(parameters: { hash: Hex.Hex; raw?: boolean | undefined }) {
      const signature = await account.sign(parameters)
      if (parameters.raw) return signature
      return await preAuthorize(signature)
    },
    async signMessage(parameters) {
      return await preAuthorize(await account.signMessage(parameters))
    },
    async signTypedData(typedData) {
      return await preAuthorize(await account.signTypedData(typedData))
    },
    source: 'accessKey',
  }
}

/**
 * Returns a key authorization manager that holds `keyAuthorization` until the
 * chain registers its access key.
 */
function pending(
  keyAuthorization: KeyAuthorization.Signed,
): KeyAuthorizationManager {
  let value: KeyAuthorization.Signed | undefined = keyAuthorization
  const matches = (key: { accessKey: Address.Address; chainId: number }) =>
    Address.isEqual(key.accessKey, keyAuthorization.address) &&
    BigInt(key.chainId) === BigInt(keyAuthorization.chainId)
  return {
    get: (key) => (matches(key) ? value : undefined),
    remove(key) {
      if (matches(key)) value = undefined
    },
    set(key, next) {
      if (matches(key)) value = next
    },
  }
}

declare namespace fromAccessKey {
  export type Parameters = fromBase.Parameters & {
    /**
     * Parent account to access.
     * If defined, this account will act as an "access key", and use
     * the parent account's address as the keychain address.
     */
    access: viem_Account | Address.Address
    /**
     * Signed key authorization of the access key, which the account attaches
     * to its transactions until the chain registers the access key. Ignored
     * when `keyAuthorizationManager` is set.
     */
    keyAuthorization?: KeyAuthorization.Signed | undefined
    /** Pending key authorization manager. */
    keyAuthorizationManager?: KeyAuthorizationManager | undefined
  }

  export type ReturnValue = AccessKeyAccount
}

/** @internal */
export function resolveAccessKey(
  accessKey: resolveAccessKey.Parameters,
): resolveAccessKey.ReturnType {
  if ('accessKeyAddress' in accessKey)
    return {
      accessKeyAddress: accessKey.accessKeyAddress,
      keyType: accessKey.keyType,
    }
  if ('publicKey' in accessKey && accessKey.publicKey) {
    if (accessKey.type === 'slhDsa128')
      return {
        accessKeyAddress: SignatureEnvelope.deriveSlhDsa128Address(
          accessKey.publicKey,
        ),
        keyType: 'slhDsa128',
      }
    if (accessKey.type === 'mlDsa87')
      return {
        accessKeyAddress: SignatureEnvelope.deriveMlDsa87Address(
          accessKey.publicKey,
        ),
        keyType: 'mlDsa87',
      }
    return {
      accessKeyAddress: Address.fromPublicKey(
        PublicKey.fromHex(accessKey.publicKey),
      ),
      keyType: accessKey.type,
    }
  }
  return {
    accessKeyAddress: accessKey.address,
    keyType: accessKey.type,
  }
}

export declare namespace resolveAccessKey {
  type Parameters =
    | Pick<AccessKeyAccount, 'accessKeyAddress' | 'keyType'>
    | OneOf<
        | {
            /** Access key address, or the address of a configurable account (TIP-1111). */
            address: Address.Address
            /** Key type. `configurable` for a configurable account. */
            type: KeyAuthorization.KeyAuthorization['type']
          }
        | {
            /** Access key public key. */
            publicKey: Hex.Hex
            /** Key type. */
            type: Exclude<SignatureEnvelope.Type, 'slhDsa256'>
          }
      >

  type ReturnType = {
    accessKeyAddress: Address.Address
    keyType: KeyAuthorization.KeyAuthorization['type']
  }
}

/**
 * Returns a configurable account (TIP-1107) as JSON-safe public values: its
 * address and, when known, its config. {@link deserialize} rebuilds it.
 *
 * @example
 * ```ts
 * import { Account } from 'viem/tempo'
 *
 * localStorage.setItem('account', JSON.stringify(Account.serialize(account)))
 * ```
 *
 * @param account Configurable account.
 * @returns Serialized account.
 */
export function serialize(account: ConfigurableAccount): Serialized {
  const { address, config } = account
  return {
    address,
    ...(config ? { config: AccountConfig.toRpc(config) } : {}),
  }
}

/** Configurable account as JSON, which {@link serialize} returns and {@link deserialize} rebuilds. */
export type Serialized = {
  /** Account address. */
  address: Address.Address
  /** Current config, in RPC format. Absent for an address-only account. */
  config?: AccountConfig.Rpc | undefined
}

/** Thrown when a version-zero config does not derive the account's address. */
export class AddressMismatchError extends BaseError {
  /** Address the config derives. */
  readonly derived: Address.Address

  constructor(options: { address: Address.Address; derived: Address.Address }) {
    const { address, derived } = options
    super(`Account config derives ${derived}, not ${address}.`, {
      name: 'Account.AddressMismatchError',
    })
    this.derived = derived
  }
}

// Export types required for inference.
// biome-ignore lint/performance/noBarrelFile: _
export {
  /** @deprecated */
  KeyAuthorization as z_KeyAuthorization,
  /** @deprecated */
  SignatureEnvelope as z_SignatureEnvelope,
  /** @deprecated */
  TxEnvelopeTempo as z_TxEnvelopeTempo,
} from 'ox/tempo'

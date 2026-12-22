import { privateKeyToAccount, toAccount } from 'viem/accounts'
import { Account, AccountConfig, createClient } from 'viem/tempo'
import { expectTypeOf, test } from 'vitest'

const owner = Account.fromSecp256k1(
  '0x0000000000000000000000000000000000000000000000000000000000000001',
)

test('fromConfig preserves config availability', () => {
  const config = {
    owners: [owner],
  } satisfies Account.fromConfig.Config
  const initial = Account.fromConfig(config)
  const normalizedInitial = Account.fromConfig({
    address: 'infer',
    ...AccountConfig.from({
      owners: [{ owner: owner.address, weight: 1 }],
      threshold: 1,
    }),
  })
  const current = Account.fromConfig({
    address: initial.address,
    owners: [owner],
    salt: '0x0000000000000000000000000000000000000000000000000000000000000000',
    threshold: 1,
    version: 1,
  })
  const upgraded = Account.fromConfig({
    address: owner.address,
    kind: 'upgraded',
    owners: [owner],
    threshold: 1,
  })
  const addressOnly = Account.fromConfig(initial.address)

  expectTypeOf(initial.config).toEqualTypeOf<AccountConfig.Config>()
  expectTypeOf(upgraded.config).toEqualTypeOf<AccountConfig.Config>()
  expectTypeOf(normalizedInitial.config).toEqualTypeOf<AccountConfig.Config>()
  expectTypeOf(current.config).toEqualTypeOf<AccountConfig.Config>()
  expectTypeOf(addressOnly.config).toEqualTypeOf<undefined>()
})

test('fromConfig distinguishes initial and current configs', () => {
  Account.fromConfig({ owners: [owner] })
  Account.fromConfig({ address: 'infer', owners: [owner] })
  Account.fromConfig({
    address: 'infer',
    // @ts-expect-error Addresses derive from the config alone.
    factory: '0x9999999999999999999999999999999999999999',
    owners: [owner],
  })
  // @ts-expect-error Current configs require `salt`.
  Account.fromConfig({
    address: owner.address,
    owners: [owner],
    threshold: 1,
    version: 1,
  })
  // @ts-expect-error Address-only accounts use the string overload.
  Account.fromConfig({
    address: owner.address,
  })
})

test('fromConfig accepts upgraded configs at any version', () => {
  Account.fromConfig({
    address: owner.address,
    kind: 'upgraded',
    owners: [owner],
  })
  Account.fromConfig({
    address: owner.address,
    kind: 'upgraded',
    owners: [owner],
    threshold: 1,
    version: 3n,
  })
  Account.fromConfig({
    address: owner.address,
    kind: 'upgraded',
    owners: [owner],
    // @ts-expect-error Upgraded accounts derive `salt` from `address`.
    salt: '0x0000000000000000000000000000000000000000000000000000000000000000',
  })
  Account.fromConfig({
    address: owner.address,
    // @ts-expect-error Upgraded accounts set `kind` instead of `upgrade`.
    upgrade: { owners: [owner], threshold: 1 },
  })
})

test('fromConfig rejects non-root owner accounts', () => {
  const child = Account.fromConfig({ owners: [owner] })
  const accessKey = Account.fromSecp256k1(`0x${'2'.repeat(64)}`, {
    access: child,
  })
  // @ts-expect-error Nested owners are unsupported.
  Account.fromConfig({ owners: [child] })
  // @ts-expect-error Weighted nested owners are unsupported.
  Account.fromConfig({ owners: [{ owner: child, weight: 1 }] })
  // @ts-expect-error Access-key owners are unsupported.
  Account.fromConfig({ owners: [accessKey] })
  // @ts-expect-error Weighted access-key owners are unsupported.
  Account.fromConfig({ owners: [{ owner: accessKey, weight: 1 }] })
})

test('fromConfig accepts primitive owner accounts', () => {
  const ethereumOwner = privateKeyToAccount(`0x${'1'.repeat(64)}`)
  Account.fromConfig({ owners: [owner, ethereumOwner, owner.address] })
  Account.fromConfig({ owners: [{ owner: ethereumOwner, weight: 2 }] })
})

test('fromConfig accepts custom local owners', () => {
  const customOwner = toAccount(privateKeyToAccount(`0x${'1'.repeat(64)}`))
  Account.fromConfig({ owners: [customOwner] })
  Account.fromConfig({ owners: [{ owner: customOwner, weight: 2 }] })
})

test('fromConfig returns an access key account with access', () => {
  const parent = Account.fromSecp256k1(
    '0x0000000000000000000000000000000000000000000000000000000000000002',
  )
  const configurable = Account.fromConfig({ owners: [owner] })
  const accessKey = Account.fromConfig({ owners: [owner] }, { access: parent })

  expectTypeOf(configurable).toEqualTypeOf<
    Account.ConfigurableAccount<AccountConfig.Config>
  >()
  expectTypeOf(accessKey).toEqualTypeOf<Account.AccessKeyAccount>()
})

test('fromMlDsa65 returns root and access key accounts', () => {
  const privateKey = `0x${'1'.repeat(64)}` as const
  const root = Account.fromMlDsa65(privateKey)
  const accessKey = Account.fromMlDsa65(privateKey, { access: root })

  expectTypeOf(root).toEqualTypeOf<Account.RootAccount>()
  expectTypeOf(
    Account.fromMlDsa65(privateKey, {}),
  ).toEqualTypeOf<Account.RootAccount>()
  expectTypeOf(accessKey).toEqualTypeOf<Account.AccessKeyAccount>()
  expectTypeOf(
    Account.fromMlDsa65(privateKey, { access: root.address }),
  ).toEqualTypeOf<Account.AccessKeyAccount>()

  Account.fromConfig({ owners: [root] })
  // @ts-expect-error Access-key owners are unsupported.
  Account.fromConfig({ owners: [accessKey] })
})

test('fromSlhDsa128 returns root and access key accounts', () => {
  const privateKey = `0x${'1'.repeat(128)}` as const
  const root = Account.fromSlhDsa128(privateKey)
  const rootWithOptions = Account.fromSlhDsa128(privateKey, {})
  const accessKeyFromAccount = Account.fromSlhDsa128(privateKey, {
    access: root,
  })
  const accessKeyFromAddress = Account.fromSlhDsa128(privateKey, {
    access: root.address,
  })

  expectTypeOf(root).toEqualTypeOf<Account.RootAccount>()
  expectTypeOf(rootWithOptions).toEqualTypeOf<Account.RootAccount>()
  expectTypeOf(root.source).toEqualTypeOf<'root'>()
  expectTypeOf(root.signKeyAuthorization).toEqualTypeOf<
    Account.RootAccount['signKeyAuthorization']
  >()

  expectTypeOf(accessKeyFromAccount).toEqualTypeOf<Account.AccessKeyAccount>()
  expectTypeOf(accessKeyFromAddress).toEqualTypeOf<Account.AccessKeyAccount>()
  expectTypeOf(accessKeyFromAccount.source).toEqualTypeOf<'accessKey'>()
  expectTypeOf(accessKeyFromAccount.accessKeyAddress).toEqualTypeOf<
    Account.AccessKeyAccount['accessKeyAddress']
  >()
  expectTypeOf(accessKeyFromAccount.sign).toEqualTypeOf<
    Account.AccessKeyAccount['sign']
  >()
  // @ts-expect-error Access-key accounts do not expose signKeyAuthorization.
  accessKeyFromAccount.signKeyAuthorization

  Account.fromConfig({ owners: [root] })
  // @ts-expect-error Access-key owners are unsupported.
  Account.fromConfig({ owners: [accessKeyFromAccount] })

  const rootClient = createClient({ account: root })
  const accessKeyClient = createClient({ account: accessKeyFromAccount })
  expectTypeOf(rootClient.account).toEqualTypeOf<Account.RootAccount>()
  expectTypeOf(
    accessKeyClient.account,
  ).toEqualTypeOf<Account.AccessKeyAccount>()
})

# privateKeyToLeanSphincsAccount [A function to create a leanSPHINCS Account.]

A leanSPHINCS Account is a smart account whose [frame transactions](/docs/frames/leanSphincs) an [EIP-8504](https://eips.ethereum.org/EIPS/eip-8504) leanSPHINCS key approves. leanSPHINCS is a hash-based signature scheme, so its signatures stay secure against quantum attackers.

Frame transactions sent from the Account get a leanSPHINCS verification frame automatically, and their gas is estimated by signing and simulating the transaction. The Account signs only frame transactions.

:::warning
leanSPHINCS is experimental. Do not use it in production yet.
:::

:::info
Viem uses the WebAssembly leanSPHINCS implementation from [Ox](https://oxlib.sh) for key generation and signing.
:::

## Import

```ts twoslash
import { privateKeyToLeanSphincsAccount } from 'viem/accounts'
```

## Usage

Pass the 32-byte leanSPHINCS private key and the address of the smart account that holds its public key. Then send frame transactions from the Account.

```ts twoslash
import { createWalletClient, http } from 'viem'
import { privateKeyToLeanSphincsAccount } from 'viem/accounts'
import { calls } from 'viem/frames'

const account = await privateKeyToLeanSphincsAccount('0x...', { // [!code focus]
  address: '0x...', // [!code focus]
}) // [!code focus]
// @log: {
// @log:   address: '0x...',
// @log:   publicKey: '0x...',
// @log:   sign: [Function],
// @log:   signMessage: [Function],
// @log:   signTransaction: [Function],
// @log:   signTypedData: [Function],
// @log:   source: 'leanSphincs',
// @log:   type: 'local',
// @log: }

const client = createWalletClient({ account, transport: http() })

const hash = await client.sendTransaction({
  chain: null,
  frames: [calls([{ to: '0x...', value: 1n }])],
})
```

### Deploying the Smart Account

The smart account holds the key's 32-byte public key (`PK.seed ‖ PK.root`). Compute it with Ox before you deploy the account.

```ts twoslash
import { LeanSphincs } from 'ox'
import { generatePrivateKey } from 'viem/accounts'

const privateKey = generatePrivateKey()
const { getPublicKey } = await LeanSphincs.wasm()
const publicKey = getPublicKey({ privateKey }) // [!code focus]
```

## Return Value

`Promise<LeanSphincsAccount>`

The leanSPHINCS Account. Its `sign` function returns a 7,740-byte signature over a 32-byte hash, and `signTransaction` signs frame transactions only.

## Parameters

### privateKey

- **Type:** `Hex`

The 32-byte leanSPHINCS private key (`SK.seed`). Any 32 random bytes are a valid key, such as one from `generatePrivateKey`.

```ts twoslash
import { privateKeyToLeanSphincsAccount } from 'viem/accounts'

const account = await privateKeyToLeanSphincsAccount(
  '0x1111111111111111111111111111111111111111111111111111111111111111', // [!code focus]
  { address: '0x...' },
)
```

### options.address

- **Type:** `Address`

The address of the smart account that verifies the key's signatures and approves its transactions.

```ts twoslash
import { privateKeyToLeanSphincsAccount } from 'viem/accounts'

const account = await privateKeyToLeanSphincsAccount('0x...', {
  address: '0x...', // [!code focus]
})
```

## Errors

| Error | Description |
| --- | --- |
| `LeanSphincs.InvalidPrivateKeySizeError` | The private key is not 32 bytes. |
| `PrivateKeyToLeanSphincsAccount.UnsupportedError` | A method other than frame transaction signing was called. |

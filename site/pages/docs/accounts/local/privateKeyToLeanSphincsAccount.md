# privateKeyToLeanSphincsAccount [A function to create a leanSPHINCS Account.]

A leanSPHINCS Account holds an [EIP-8504](https://eips.ethereum.org/EIPS/eip-8504) leanSPHINCS key. leanSPHINCS is a hash-based signature scheme, so its signatures stay secure against quantum attackers.

The Account has no address of its own: it owns a smart account that verifies its signatures, and approves that account's [frame transactions](/docs/frames/leanSphincs).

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

Pass a 32-byte private key to `privateKeyToLeanSphincsAccount`, then use the Account as the owner of a smart account with [`leanSphincs`](/docs/frames/leanSphincs).

```ts twoslash
import {
  generatePrivateKey,
  privateKeyToLeanSphincsAccount,
} from 'viem/accounts'
import { calls, leanSphincs } from 'viem/frames'

const owner = await privateKeyToLeanSphincsAccount(generatePrivateKey()) // [!code focus]
// @log: {
// @log:   publicKey: '0x...',
// @log:   sign: [Function],
// @log:   type: 'leanSphincs',
// @log: }

const frames = [
  leanSphincs({ account: '0x...', owner, executionGas: 1_600_000n, stateGas: 0n }),
  calls([{ to: '0x...', value: 1n, executionGas: 21_000n, stateGas: 0n }]),
]
```

## Return Value

`Promise<LeanSphincsAccount>`

The leanSPHINCS Account: its 32-byte `publicKey` (`PK.seed ‖ PK.root`) and a `sign` function that returns a 7,740-byte signature over a 32-byte hash.

## Parameters

### privateKey

- **Type:** `Hex`

The 32-byte leanSPHINCS private key (`SK.seed`). Any 32 random bytes are a valid key, such as one from `generatePrivateKey`.

```ts twoslash
import { privateKeyToLeanSphincsAccount } from 'viem/accounts'

const owner = await privateKeyToLeanSphincsAccount(
  '0x1111111111111111111111111111111111111111111111111111111111111111', // [!code focus]
)
```

## Errors

| Error | Description |
| --- | --- |
| `LeanSphincs.InvalidPrivateKeySizeError` | The private key is not 32 bytes. |

import {
  type LeanSphincsAccount,
  privateKeyToAccount,
  privateKeyToLeanSphincsAccount,
} from 'viem/accounts'
import { Frame } from 'viem/frames'
import { expectTypeOf, test } from 'vitest'

test('takes a leanSPHINCS owner', async () => {
  const owner = await privateKeyToLeanSphincsAccount('0x')
  expectTypeOf(owner).toEqualTypeOf<LeanSphincsAccount>()

  expectTypeOf(
    Frame.leanSphincs({
      account: '0x0000000000000000000000000000000000000000',
      owner,
      executionGas: 1n,
      stateGas: 0n,
    }),
  ).toEqualTypeOf<Frame.Frame>()

  Frame.leanSphincs({
    account: '0x0000000000000000000000000000000000000000',
    // @ts-expect-error A secp256k1 account cannot sign for a leanSPHINCS smart account.
    owner: privateKeyToAccount('0x'),
    executionGas: 1n,
    stateGas: 0n,
  })
})

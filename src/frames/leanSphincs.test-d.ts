import { privateKeyToAccount } from 'viem/accounts'
import { Frame } from 'viem/frames'
import { expectTypeOf, test } from 'vitest'

test('takes a leanSPHINCS account', () => {
  expectTypeOf(Frame.leanSphincs).parameter(0).toHaveProperty('account')

  Frame.leanSphincs({
    // @ts-expect-error A secp256k1 account cannot approve a leanSPHINCS smart account.
    account: privateKeyToAccount('0x'),
  })
})

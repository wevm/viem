import { createClient, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { tempoModerato } from 'viem/chains'
import { type Actions, tempoActions } from 'viem/tempo'
import { expectTypeOf, test } from 'vitest'

const client = createClient({
  chain: tempoModerato,
  transport: http(),
}).extend(tempoActions())

test('prepareSwap returns zero or two calls, or no route', async () => {
  const args = {
    account: '0x0000000000000000000000000000000000000001',
    amountOut: 100n,
    tokenIn: ['0x20c0000000000000000000000000000000000001'],
    tokenOut: '0x20c0000000000000000000000000000000000002',
  } as const
  const calls = await client.dex.prepareSwap(args)
  expectTypeOf(calls).toEqualTypeOf<Actions.dex.prepareSwap.ReturnValue>()
  expectTypeOf(calls?.length).toEqualTypeOf<0 | 2 | undefined>()
})

test('prepareSwap requires an account only when the client has none', () => {
  const args = {
    amountOut: 100n,
    tokenIn: ['0x20c0000000000000000000000000000000000001'],
    tokenOut: '0x20c0000000000000000000000000000000000002',
  } as const
  const clientWithAccount = createClient({
    account: privateKeyToAccount(
      '0x0000000000000000000000000000000000000000000000000000000000000001',
    ),
    chain: tempoModerato,
    transport: http(),
  }).extend(tempoActions())

  clientWithAccount.dex.prepareSwap(args)
  // @ts-expect-error missing account
  client.dex.prepareSwap(args)
})

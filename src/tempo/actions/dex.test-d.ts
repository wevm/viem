import { createClient, http } from 'viem'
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

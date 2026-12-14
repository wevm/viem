import { expectTypeOf, test } from 'vitest'
import { tempoModerato } from '../../chains/index.js'
import { createClient } from '../../clients/createClient.js'
import { http } from '../../clients/transports/http.js'
import { decorator } from '../Decorator.js'
import type * as dex from './dex.js'

const client = createClient({
  chain: tempoModerato,
  transport: http(),
}).extend(decorator())

test('prepareSwap returns zero or two calls, or no route', async () => {
  const args = {
    account: '0x0000000000000000000000000000000000000001',
    amountOut: 100n,
    tokenIn: ['0x20c0000000000000000000000000000000000001'],
    tokenOut: '0x20c0000000000000000000000000000000000002',
  } as const
  const calls = await client.dex.prepareSwap(args)
  expectTypeOf(calls).toEqualTypeOf<dex.prepareSwap.ReturnValue>()
  expectTypeOf(calls?.length).toEqualTypeOf<0 | 2 | undefined>()
})

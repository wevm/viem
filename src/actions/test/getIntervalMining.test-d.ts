import { createTestClient, http } from 'viem'
import { getIntervalMining } from 'viem/actions'
import { expectTypeOf, test } from 'vitest'

test('infers a nullable mining interval', () => {
  const client = createTestClient({ mode: 'anvil', transport: http() })

  expectTypeOf(getIntervalMining(client)).toEqualTypeOf<
    Promise<number | null>
  >()
  expectTypeOf(client.getIntervalMining()).toEqualTypeOf<
    Promise<number | null>
  >()
  expectTypeOf(
    client.request({ method: 'anvil_getIntervalMining' }),
  ).toEqualTypeOf<Promise<number | null>>()
})

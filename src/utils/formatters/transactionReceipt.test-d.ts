import { formatTransactionReceipt } from 'viem'
import { expectTypeOf, test } from 'vitest'

test('blockTimestamp', () => {
  const receipt = formatTransactionReceipt({ blockTimestamp: '0x2a' })

  expectTypeOf(receipt.blockTimestamp).toEqualTypeOf<bigint | undefined>()
})

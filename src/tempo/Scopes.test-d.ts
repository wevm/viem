import { expectTypeOf, test } from 'vitest'
import type * as Scopes from './Scopes.js'
import type * as Transaction from './Transaction.js'

test('assertTransaction accepts Tempo transactions', () => {
  expectTypeOf<Transaction.TransactionRequestTempo>().toExtend<Scopes.Transaction>()
  expectTypeOf<Transaction.TransactionSerializableTempo>().toExtend<Scopes.Transaction>()
})

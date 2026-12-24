import type { AbiError, AbiEvent, AbiFunction } from 'abitype'
import {
  type Hex,
  toErrorHash,
  toErrorSelector,
  toErrorSignature,
  toEventHash,
  toEventSelector,
  toEventSignature,
  toFunctionHash,
  toFunctionSelector,
  toFunctionSignature,
} from 'viem'
import { expectTypeOf, test } from 'vitest'

declare const error: AbiError

test('error utilities accept an error definition', () => {
  expectTypeOf(toErrorSelector(error)).toEqualTypeOf<Hex>()
  expectTypeOf(toErrorSelector('error Error(string)')).toEqualTypeOf<Hex>()
  expectTypeOf(toErrorHash(error)).toEqualTypeOf<Hex>()
  expectTypeOf(toErrorSignature(error)).toEqualTypeOf<string>()
})

test('aliases of the signature utilities accept an `AbiError`', () => {
  expectTypeOf(toEventHash)
    .parameter(0)
    .toEqualTypeOf<string | AbiFunction | AbiEvent | AbiError>()
  expectTypeOf(toEventSelector)
    .parameter(0)
    .toEqualTypeOf<string | AbiFunction | AbiEvent | AbiError>()
  expectTypeOf(toEventSignature)
    .parameter(0)
    .toEqualTypeOf<string | AbiFunction | AbiEvent | AbiError>()
  expectTypeOf(toFunctionHash)
    .parameter(0)
    .toEqualTypeOf<string | AbiFunction | AbiEvent | AbiError>()
  expectTypeOf(toFunctionSignature)
    .parameter(0)
    .toEqualTypeOf<string | AbiFunction | AbiEvent | AbiError>()
})

test('`toFunctionSelector` rejects an `AbiError`', () => {
  // @ts-expect-error an error is not a function
  toFunctionSelector(error)
  expectTypeOf(toFunctionSelector)
    .parameter(0)
    .toEqualTypeOf<string | AbiFunction>()
})

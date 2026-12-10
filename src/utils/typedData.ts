import type { TypedData, TypedDataDomain, TypedDataParameter } from 'abitype'

import {
  AbiEncodingArrayLengthMismatchError,
  BytesSizeMismatchError,
} from '../errors/abi.js'
import { InvalidAddressError } from '../errors/address.js'
import {
  InvalidDomainError,
  InvalidPrimaryTypeError,
  InvalidStringValueError,
  type InvalidStringValueErrorType,
  InvalidStructTypeError,
  InvalidTypedDataTypeError,
} from '../errors/typedData.js'
import type { ErrorType } from '../errors/utils.js'
import type { Hex } from '../types/misc.js'
import type { TypedDataDefinition } from '../types/typedData.js'
import { type IsAddressErrorType, isAddress } from './address/isAddress.js'
import { type SizeErrorType, size } from './data/size.js'
import { type NumberToHexErrorType, numberToHex } from './encoding/toHex.js'
import { bytesRegex, integerRegex } from './regex.js'
import {
  type HashDomainErrorType,
  hashDomain,
} from './signature/hashTypedData.js'
import { stringify } from './stringify.js'

export type SerializeTypedDataErrorType =
  | HashDomainErrorType
  | IsAddressErrorType
  | NumberToHexErrorType
  | SizeErrorType
  | ErrorType

export function serializeTypedData<
  const typedData extends TypedData | Record<string, unknown>,
  primaryType extends keyof typedData | 'EIP712Domain',
>(parameters: TypedDataDefinition<typedData, primaryType>) {
  const {
    domain: domain_,
    message: message_,
    primaryType,
    types,
  } = parameters as unknown as TypedDataDefinition

  const normalizeData = (
    struct: readonly TypedDataParameter[],
    data_: Record<string, unknown>,
  ) => {
    const data = { ...data_ }
    for (const param of struct) {
      const { name, type } = param
      if (type === 'address') data[name] = (data[name] as string).toLowerCase()
    }
    return data
  }

  const domain = (() => {
    if (!types.EIP712Domain) return {}
    if (!domain_) return {}
    return normalizeData(types.EIP712Domain, domain_)
  })()

  const message = (() => {
    if (primaryType === 'EIP712Domain') return undefined
    return normalizeData(types[primaryType], message_)
  })()

  return stringify({ domain, message, primaryType, types })
}

export type ValidateTypedDataErrorType =
  | HashDomainErrorType
  | InvalidStringValueErrorType
  | IsAddressErrorType
  | NumberToHexErrorType
  | SizeErrorType
  | ErrorType

export function validateTypedData<
  const typedData extends TypedData | Record<string, unknown>,
  primaryType extends keyof typedData | 'EIP712Domain',
>(parameters: TypedDataDefinition<typedData, primaryType>) {
  const { domain, message, primaryType, types } =
    parameters as unknown as TypedDataDefinition

  const validateData = (
    struct: readonly TypedDataParameter[],
    data: Record<string, unknown>,
  ) => {
    for (const param of struct) {
      const { name, type } = param
      const value = data[name]

      const integerMatch = type.match(integerRegex)
      if (
        integerMatch &&
        (typeof value === 'number' || typeof value === 'bigint')
      ) {
        const [_type, base, size_] = integerMatch
        // If number cannot be cast to a sized hex value, it is out of range
        // and will throw.
        numberToHex(value, {
          signed: base === 'int',
          size: Number.parseInt(size_, 10) / 8,
        })
      }

      if (type === 'address' && typeof value === 'string' && !isAddress(value))
        throw new InvalidAddressError({ address: value })

      // A missing value is left to the encoder.
      if (
        type === 'string' &&
        value !== undefined &&
        value !== null &&
        typeof value !== 'string'
      )
        throw new InvalidStringValueError({ value })

      const bytesMatch = type.match(bytesRegex)
      if (bytesMatch) {
        const [_type, size_] = bytesMatch
        if (size_ && size(value as Hex) !== Number.parseInt(size_, 10))
          throw new BytesSizeMismatchError({
            expectedSize: Number.parseInt(size_, 10),
            givenSize: size(value as Hex),
          })
      }

      if (Object.hasOwn(types, type))
        validateData(types[type]!, value as Record<string, unknown>)

      if (type.endsWith(']')) validateArray(type, value)
    }
  }

  // Validate fixed array lengths in every dimension, and the items inside
  // arrays.
  const validateArray = (type: string, value: unknown) => {
    // A missing or non-array value is left to the encoder.
    if (!Array.isArray(value)) return
    const inner = type.slice(0, type.lastIndexOf('['))
    const length = type.slice(type.lastIndexOf('[') + 1, -1)
    if (length && value.length !== Number.parseInt(length, 10))
      throw new AbiEncodingArrayLengthMismatchError({
        expectedLength: Number.parseInt(length, 10),
        givenLength: value.length,
        type,
      })
    for (const item of value)
      if (inner.endsWith(']')) validateArray(inner, item)
      else if (Object.hasOwn(types, inner)) {
        if (item) validateData(types[inner]!, item as Record<string, unknown>)
      } else validateData([{ name: 'item', type: inner }], { item })
  }

  // Validate struct types and their field types, including structs that are
  // only referenced as array elements.
  for (const type of Object.keys(types)) validateReference(type)
  for (const struct of Object.values(types))
    for (const field of struct ?? []) validateField(field.type, types)

  // Validate domain types.
  if (types.EIP712Domain && domain) {
    if (typeof domain !== 'object') throw new InvalidDomainError({ domain })
    validateData(types.EIP712Domain, domain)
  }

  // Validate message types.
  if (primaryType !== 'EIP712Domain') {
    if (types[primaryType]) validateData(types[primaryType], message)
    else throw new InvalidPrimaryTypeError({ primaryType, types })
  }
}

export type GetTypesForEIP712DomainErrorType = ErrorType

export function getTypesForEIP712Domain({
  domain,
}: {
  domain?: TypedDataDomain | undefined
}): TypedDataParameter[] {
  // A field is part of the schema when it is present on the domain (not
  // `undefined` or `null`).
  return [
    domain?.name != null && { name: 'name', type: 'string' },
    domain?.version != null && { name: 'version', type: 'string' },
    domain?.chainId != null && { name: 'chainId', type: 'uint256' },
    domain?.verifyingContract != null && {
      name: 'verifyingContract',
      type: 'address',
    },
    domain?.salt != null && { name: 'salt', type: 'bytes32' },
  ].filter(Boolean) as TypedDataParameter[]
}

export type DomainSeparatorErrorType =
  | GetTypesForEIP712DomainErrorType
  | HashDomainErrorType
  | ErrorType

export function domainSeparator({ domain }: { domain: TypedDataDomain }): Hex {
  return hashDomain({
    domain: domain as never,
    types: {
      EIP712Domain: getTypesForEIP712Domain({ domain }),
    },
  })
}

/** @internal */
function validateField(
  type: string,
  types: Record<string, readonly TypedDataParameter[]>,
) {
  const baseType = stripArraySuffix(type)
  if (baseType === 'int' || baseType === 'uint')
    throw new InvalidTypedDataTypeError({ type })
  // A field type must be a struct defined in `types` or an EIP-712 atomic or
  // dynamic type, so a type such as `uint7` or `bytes0` is not hashed.
  if (!Object.hasOwn(types, baseType) && !isSolidityType(baseType))
    throw new InvalidTypedDataTypeError({ type })
}

/**
 * Removes every trailing array suffix (`[]` or `[N]`) from a type, so
 * `Foo[2][]` becomes `Foo`. Scans backward from the end, which stays linear in
 * the length of the type.
 *
 * @internal
 */
export function stripArraySuffix(type: string) {
  let end = type.length
  while (type[end - 1] === ']') {
    const start = type.lastIndexOf('[', end - 2)
    if (start === -1 || !/^[0-9]*$/.test(type.slice(start + 1, end - 1))) break
    end = start
  }
  return type.slice(0, end)
}

/** @internal */
function isSolidityType(type: string) {
  return (
    type === 'address' ||
    type === 'bool' ||
    type === 'string' ||
    bytesRegex.test(type) ||
    integerRegex.test(type)
  )
}

/** @internal */
function validateReference(type: string) {
  // Struct type must contain only letters, digits, `_`, `$` and `:`, and must
  // not be a Solidity type, so it cannot shadow a Solidity type or an array of
  // one. A struct such as `intent` or `bytesInfo` is valid, while `uint7` or
  // `bytes33` is rejected, since other implementations parse it as a Solidity
  // type.
  if (
    !/^[A-Za-z0-9_$:]+$/.test(type) ||
    type === 'address' ||
    type === 'bool' ||
    type === 'string' ||
    /^(u?int|bytes)[0-9]*$/.test(type)
  )
    throw new InvalidStructTypeError({ type })
}

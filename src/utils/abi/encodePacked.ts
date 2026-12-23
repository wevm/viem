import type {
  AbiParameterToPrimitiveType,
  AbiType,
  Address,
  SolidityAddress,
  SolidityArrayWithoutTuple,
  SolidityBool,
  SolidityBytes,
  SolidityInt,
  SolidityString,
} from 'abitype'

import {
  AbiEncodingArrayLengthMismatchError,
  type AbiEncodingArrayLengthMismatchErrorType,
  AbiEncodingLengthMismatchError,
  type AbiEncodingLengthMismatchErrorType,
  BytesSizeMismatchError,
  type BytesSizeMismatchErrorType,
  UnsupportedPackedAbiType,
} from '../../errors/abi.js'
import {
  InvalidAddressError,
  type InvalidAddressErrorType,
} from '../../errors/address.js'
import { BaseError } from '../../errors/base.js'
import type { ErrorType } from '../../errors/utils.js'
import type { Hex } from '../../types/misc.js'
import { type IsAddressErrorType, isAddress } from '../address/isAddress.js'
import { type ConcatHexErrorType, concatHex } from '../data/concat.js'
import { type PadErrorType, pad } from '../data/pad.js'
import {
  type BoolToHexErrorType,
  boolToHex,
  type NumberToHexErrorType,
  numberToHex,
  type StringToHexErrorType,
  stringToHex,
} from '../encoding/toHex.js'
import { arrayRegex, bytesRegex, integerRegex } from '../regex.js'

type PackedAbiType =
  | SolidityAddress
  | SolidityBool
  | SolidityBytes
  | SolidityInt
  | SolidityString
  | SolidityArrayWithoutTuple

type EncodePackedValues<
  packedAbiTypes extends readonly PackedAbiType[] | readonly unknown[],
> = {
  [K in keyof packedAbiTypes]: packedAbiTypes[K] extends AbiType
    ? AbiParameterToPrimitiveType<{ type: packedAbiTypes[K] }>
    : unknown
}

export type EncodePackedErrorType =
  | AbiEncodingLengthMismatchErrorType
  | ConcatHexErrorType
  | EncodeErrorType
  | ErrorType

export function encodePacked<
  const packedAbiTypes extends readonly PackedAbiType[] | readonly unknown[],
>(types: packedAbiTypes, values: EncodePackedValues<packedAbiTypes>): Hex {
  if (types.length !== values.length)
    throw new AbiEncodingLengthMismatchError({
      expectedLength: types.length as number,
      givenLength: values.length as number,
    })

  const data: Hex[] = []
  for (let i = 0; i < (types as unknown[]).length; i++) {
    const type = types[i]
    const value = values[i]
    data.push(encode(type, value))
  }
  return concatHex(data)
}

type EncodeErrorType =
  | AbiEncodingArrayLengthMismatchErrorType
  | BoolToHexErrorType
  | BytesSizeMismatchErrorType
  | InvalidAddressErrorType
  | IsAddressErrorType
  | NumberToHexErrorType
  | PadErrorType
  | StringToHexErrorType
  | UnsupportedPackedAbiType
  | ErrorType

function encode<const packedAbiType extends PackedAbiType | unknown>(
  type: packedAbiType,
  value: EncodePackedValues<[packedAbiType]>[0],
  isArray = false,
): Hex {
  if (type === 'address') {
    const address = value as Address
    if (!isAddress(address)) throw new InvalidAddressError({ address })
    return pad(address.toLowerCase() as Hex, {
      size: isArray ? 32 : null,
    }) as Address
  }
  if (type === 'string') {
    if (typeof value !== 'string')
      throw new BaseError(
        `Invalid string value (type: ${typeof value}). Expected: \`string\`.`,
      )
    return stringToHex(value)
  }
  if (type === 'bytes') {
    const hex = value as Hex
    // Odd-length hex is left-padded to whole bytes, matching `hexToBytes`.
    return hex.length % 2 ? `0x0${hex.slice(2)}` : hex
  }
  if (type === 'bool')
    return pad(boolToHex(value as boolean), { size: isArray ? 32 : 1 })

  const intMatch = (type as string).match(integerRegex)
  if (intMatch) {
    const [_type, baseType, bits = '256'] = intMatch
    const size = Number.parseInt(bits, 10) / 8
    const signed = baseType === 'int'
    // Array elements are padded to 32 bytes, so check the declared width here.
    // `numberToHex` at that width throws the same error as a standalone value.
    if (isArray && size < 32) {
      const max = 2 ** (signed ? size * 8 - 1 : size * 8)
      if ((value as number) >= max || (value as number) < (signed ? -max : 0))
        numberToHex(value as number, { size, signed })
    }
    return numberToHex(value as number, {
      size: isArray ? 32 : size,
      signed,
    })
  }

  const bytesMatch = (type as string).match(bytesRegex)
  if (bytesMatch) {
    const hex = value as Hex
    const bytes: Hex = hex.length % 2 ? `0x0${hex.slice(2)}` : hex
    const expectedSize = Number.parseInt(bytesMatch[1]!, 10)
    const givenSize = (bytes.length - 2) / 2
    if (givenSize !== expectedSize)
      throw new BytesSizeMismatchError({ expectedSize, givenSize })
    return pad(bytes, { dir: 'right', size: isArray ? 32 : null })
  }

  const arrayMatch = (type as string).match(arrayRegex)
  if (arrayMatch && Array.isArray(value)) {
    const [_type, childType, length] = arrayMatch
    if (length) {
      const expectedLength = Number(length)
      if (value.length !== expectedLength)
        throw new AbiEncodingArrayLengthMismatchError({
          expectedLength,
          givenLength: value.length,
          type: type as string,
        })
    }

    const data: Hex[] = []
    for (let i = 0; i < value.length; i++) {
      data.push(encode(childType, value[i], true))
    }
    if (data.length === 0) return '0x'
    return concatHex(data)
  }

  throw new UnsupportedPackedAbiType(type)
}

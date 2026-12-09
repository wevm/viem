import type { TypedData } from 'abitype'

import { stringify } from '../utils/stringify.js'
import { BaseError } from './base.js'

export type InvalidDomainErrorType = InvalidDomainError & {
  name: 'InvalidDomainError'
}
export class InvalidDomainError extends BaseError {
  constructor({ domain }: { domain: unknown }) {
    super(`Invalid domain "${stringify(domain)}".`, {
      metaMessages: ['Must be a valid EIP-712 domain.'],
      name: 'InvalidDomainError',
    })
  }
}

export type InvalidPrimaryTypeErrorType = InvalidPrimaryTypeError & {
  name: 'InvalidPrimaryTypeError'
}
export class InvalidPrimaryTypeError extends BaseError {
  constructor({
    primaryType,
    types,
  }: { primaryType: string; types: TypedData | Record<string, unknown> }) {
    super(
      `Invalid primary type \`${primaryType}\` must be one of \`${JSON.stringify(Object.keys(types))}\`.`,
      {
        docsPath: '/api/glossary/Errors#typeddatainvalidprimarytypeerror',
        metaMessages: ['Check that the primary type is a key in `types`.'],
        name: 'InvalidPrimaryTypeError',
      },
    )
  }
}

export type InvalidStringValueErrorType = InvalidStringValueError & {
  name: 'InvalidStringValueError'
}
export class InvalidStringValueError extends BaseError {
  constructor({ value }: { value: unknown }) {
    const type = Array.isArray(value)
      ? 'array'
      : value instanceof Uint8Array
        ? 'Uint8Array'
        : typeof value
    // Only primitives that print safely are shown.
    const shown =
      typeof value === 'bigint'
        ? ` \`${value}n\``
        : typeof value === 'number' || typeof value === 'boolean'
          ? ` \`${value}\``
          : ''
    super(`Expected a string, got ${type}${shown}.`, {
      name: 'InvalidStringValueError',
    })
  }
}

export type InvalidStructTypeErrorType = InvalidStructTypeError & {
  name: 'InvalidStructTypeError'
}
export class InvalidStructTypeError extends BaseError {
  constructor({ type }: { type: string }) {
    super(`Struct type "${type}" is invalid.`, {
      metaMessages: [
        'Struct type must contain only letters, digits, "_", "$" and ":", and must not be a Solidity type.',
      ],
      name: 'InvalidStructTypeError',
    })
  }
}

export type InvalidTypedDataTypeErrorType = InvalidTypedDataTypeError & {
  name: 'InvalidTypedDataTypeError'
}
export class InvalidTypedDataTypeError extends BaseError {
  constructor({ type }: { type: string }) {
    // Suggest the canonical type only for the `int`/`uint` aliases.
    const isAlias = /^u?int(\[[0-9]*\])*$/.test(type)
    super(`Type "${type}" is not a valid EIP-712 type.`, {
      metaMessages: isAlias
        ? [`Use "${type.replace(/^(u?int)/, '$&256')}" instead.`]
        : undefined,
      name: 'InvalidTypedDataTypeError',
    })
  }
}

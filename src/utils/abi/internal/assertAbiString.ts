import { BaseError } from '../../../errors/base.js'

/** @internal */
export function assertAbiString(value: unknown): asserts value is string {
  if (typeof value !== 'string')
    throw new BaseError(
      `Invalid string value (type: ${typeof value}). Expected: \`string\`.`,
    )
}

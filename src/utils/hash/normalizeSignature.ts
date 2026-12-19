import { BaseError } from '../../errors/base.js'
import type { ErrorType } from '../../errors/utils.js'

type NormalizeSignatureParameters = string
type NormalizeSignatureReturnType = string
export type NormalizeSignatureErrorType = ErrorType

export function normalizeSignature(
  signature: NormalizeSignatureParameters,
): NormalizeSignatureReturnType {
  let active = true
  let current = ''
  let level = 0
  let result = ''
  let valid = false

  for (let i = 0; i < signature.length; i++) {
    const char = signature[i]
    const whitespace =
      char === ' ' || char === '\t' || char === '\n' || char === '\r'

    // If the character is a separator, we want to reactivate.
    if (char === '(' || char === ')' || char === ',') active = true

    // If the character is a "level" token, we want to increment/decrement.
    if (char === '(') level++
    if (char === ')') level--

    // If we aren't active, we don't want to mutate the result.
    if (!active) continue

    // If level === 0, we are at the definition level.
    if (level === 0) {
      if (
        whitespace &&
        (result === 'event' ||
          result === 'function' ||
          result === 'error' ||
          result === '')
      )
        result = ''
      else {
        result += char

        // If we are at the end of the definition, we must be finished.
        if (char === ')') {
          valid = true
          break
        }
      }

      continue
    }

    // Ignore whitespace
    if (whitespace) {
      // A space directly after a `(` or `,` separator is leading whitespace.
      // Otherwise, it ends the type, so we want to deactivate.
      if (!current.endsWith(',') && !current.endsWith('(')) {
        current = ''
        active = false
      }
      continue
    }

    result += char
    current += char
  }

  if (!valid) throw new BaseError('Unable to normalize signature.')

  // `uint` and `int` are aliases of `uint256` and `int256`, and `tuple(...)` is
  // the same type as `(...)`. Signatures and selectors use the canonical forms.
  return result
    .replace(/([(,])tuple(?=\()/g, '$1')
    .replace(/[(,]u?int(?=[),[])/g, '$&256')
}

import { BaseError } from '../../errors/base.js'
import type { ErrorType } from '../../errors/utils.js'

type NormalizeSignatureParameters = string
type NormalizeSignatureReturnType = string
export type NormalizeSignatureErrorType = ErrorType

export function normalizeSignature(
  signature: NormalizeSignatureParameters,
): NormalizeSignatureReturnType {
  let active = true
  let last = ''
  let level = 0
  let result = ''
  let valid = false

  for (let i = 0; i < signature.length; i++) {
    const char = signature[i]

    // If the character is a separator, we want to reactivate.
    if (char === '(' || char === ')' || char === ',') active = true

    // If the character is a "level" token, we want to increment/decrement.
    if (char === '(') {
      // Whitespace between the name and its parameters is not part of the name.
      if (level === 0) result = result.trimEnd()
      level++
    }
    if (char === ')') level--

    // If we aren't active, we don't want to mutate the result.
    if (!active) continue

    // Match the whitespace that human-readable ABI parsing accepts (`\s`).
    // Check the common space first to keep the regex off the hot path.
    const code = char.charCodeAt(0)
    const whitespace =
      code === 32 || ((code < 33 || code > 126) && whitespaceRegex.test(char))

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
      if (last !== ',' && last !== '(') {
        last = ''
        active = false
      }
      continue
    }

    result += char
    last = char
  }

  if (!valid) throw new BaseError('Unable to normalize signature.')

  // `uint` and `int` are aliases of `uint256` and `int256`, and `tuple(...)` is
  // the same type as `(...)`. Signatures and selectors use the canonical forms.
  return result
    .replace(/([(,])tuple(?=\()/g, '$1')
    .replace(/[(,]u?int(?=[),[])/g, '$&256')
}

const whitespaceRegex = /\s/

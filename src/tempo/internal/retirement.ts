import * as Hex from 'ox/Hex'

/**
 * Whether an account's code retires the account's own key (EIP-8151): code
 * other than an EIP-7702 delegation indicator (`0xef0100 || address`).
 * Tempo marks migrated and registered configurable accounts with the
 * one-byte `0xef` code marker, which retires their original key.
 *
 * @internal
 */
export function isRetiredCode(code: Hex.Hex | undefined): boolean {
  if (!code || code === '0x') return false
  if (Hex.size(code) === 23 && Hex.slice(code, 0, 3) === '0xef0100')
    return false
  return true
}

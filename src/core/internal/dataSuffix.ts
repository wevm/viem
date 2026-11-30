import { Hex } from 'ox'

export type DataSuffix =
  | Hex.Hex
  | {
      required?: boolean | undefined
      value: Hex.Hex
    }

/**
 * Appends a data suffix to calldata. An odd-length suffix is left-padded to a
 * whole number of bytes so the calldata stays byte-aligned.
 */
export function append(
  data: Hex.Hex | undefined,
  suffix: DataSuffix | undefined,
) {
  const value = typeof suffix === 'string' ? suffix : suffix?.value
  if (!value) return data
  return Hex.concat(
    data ?? '0x',
    value.length % 2 ? `0x0${value.slice(2)}` : value,
  )
}

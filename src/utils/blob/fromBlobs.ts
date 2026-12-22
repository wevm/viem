import { bytesPerFieldElement } from '../../constants/blob.js'
import type { ErrorType } from '../../errors/utils.js'
import type { ByteArray, Hex } from '../../types/misc.js'
import { type HexToBytesErrorType, hexToBytes } from '../encoding/toBytes.js'
import { type BytesToHexErrorType, bytesToHex } from '../encoding/toHex.js'

type To = 'hex' | 'bytes'

export type FromBlobsParameters<
  blobs extends readonly Hex[] | readonly ByteArray[] =
    | readonly Hex[]
    | readonly ByteArray[],
  to extends To | undefined = undefined,
> = {
  /** Blobs to transform to data. */
  blobs: blobs | readonly Hex[] | readonly ByteArray[]
  to?: to | To | undefined
}

export type FromBlobsReturnType<to extends To> =
  | (to extends 'bytes' ? ByteArray : never)
  | (to extends 'hex' ? Hex : never)

export type FromBlobsErrorType =
  | BytesToHexErrorType
  | HexToBytesErrorType
  | ErrorType

export function fromBlobs<
  const blobs extends readonly Hex[] | readonly ByteArray[],
  to extends To =
    | (blobs extends readonly Hex[] ? 'hex' : never)
    | (blobs extends readonly ByteArray[] ? 'bytes' : never),
>(parameters: FromBlobsParameters<blobs, to>): FromBlobsReturnType<to> {
  const to =
    parameters.to ?? (typeof parameters.blobs[0] === 'string' ? 'hex' : 'bytes')
  const blobs = (
    typeof parameters.blobs[0] === 'string'
      ? parameters.blobs.map((x) => hexToBytes(x as Hex))
      : parameters.blobs
  ) as ByteArray[]

  // Only the final blob contains a terminator: its last 0x80 byte, when that
  // byte is data. A 0x80 leading a field element (or none at all) means nothing
  // terminates. Preceding blobs contain only data.
  const last = blobs[blobs.length - 1]
  const terminator = last ? last.lastIndexOf(0x80) : -1
  const lastEnd =
    terminator % bytesPerFieldElement > 0 ? terminator : (last?.length ?? 0)

  // Each field element is a zero byte followed by 31 data bytes.
  const dataSize = (end: number) =>
    Math.floor(end / bytesPerFieldElement) * (bytesPerFieldElement - 1) +
    Math.max(0, (end % bytesPerFieldElement) - 1)

  let length = dataSize(lastEnd)
  for (let index = 0; index < blobs.length - 1; index++)
    length += dataSize(blobs[index]!.length)

  const data = new Uint8Array(length)
  let size = 0
  for (let index = 0; index < blobs.length; index++) {
    const blob = blobs[index]!
    const end = index === blobs.length - 1 ? lastEnd : blob.length
    // Skip the zero byte leading each field element. Copying 31 bytes one by
    // one beats a `subarray` view plus `set`, and allocates nothing.
    for (let position = 1; position < end; position += bytesPerFieldElement) {
      const stop = Math.min(position + bytesPerFieldElement - 1, end)
      for (let i = position; i < stop; i++) data[size++] = blob[i]!
    }
  }

  return (to === 'hex' ? bytesToHex(data) : data) as FromBlobsReturnType<to>
}

import type { AbiError } from 'abitype'

import type { ErrorType } from '../../errors/utils.js'
import { type SliceErrorType, slice } from '../data/slice.js'
import {
  type ToSignatureHashErrorType,
  toSignatureHash,
} from './toSignatureHash.js'

export type ToErrorSelectorErrorType =
  | ToSignatureHashErrorType
  | SliceErrorType
  | ErrorType

/**
 * Returns the error selector for a given error definition.
 *
 * - Docs: https://viem.sh/docs/utilities/toErrorSelector
 *
 * @example
 * const selector = toErrorSelector('error Error(string reason)')
 * // 0x08c379a0
 */
export const toErrorSelector = (error: string | AbiError) =>
  slice(toSignatureHash(error), 0, 4)

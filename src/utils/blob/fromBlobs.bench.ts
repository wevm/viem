import { bench, describe } from 'vitest'

import {
  bytesPerFieldElement,
  fieldElementsPerBlob,
} from '../../constants/blob.js'
import { fromBlobs } from './fromBlobs.js'
import { toBlobs } from './toBlobs.js'

describe('fromBlobs: decode a full blob', () => {
  const data = new Uint8Array(
    fieldElementsPerBlob * (bytesPerFieldElement - 1) - 1,
  ).map((_, i) => (i * 7919) % 256)
  const blobs = toBlobs({ data })

  bench('viem: `fromBlobs`', () => {
    fromBlobs({ blobs })
  })
})

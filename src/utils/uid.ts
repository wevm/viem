/** Minimum characters generated per refill. */
const chunkSize = 512

let index = chunkSize
let buffer = ''

export function uid(length = 11) {
  if (index + length > buffer.length) {
    // Generate a whole chunk, and never less than one value of `length`.
    const size = Math.max(chunkSize, length)
    buffer = ''
    index = 0
    for (let i = 0; i < Math.ceil(size / 2); i++)
      buffer += ((256 + Math.random() * 256) | 0).toString(16).substring(1)
  }
  const id = buffer.substring(index, index + length)
  // Advance past the value handed out, so consecutive values never overlap.
  index += length
  return id
}

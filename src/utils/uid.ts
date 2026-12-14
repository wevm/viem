/** Characters generated per refill. */
const size = 512

const hexes = /*#__PURE__*/ Array.from({ length: 256 }, (_v, i) =>
  i.toString(16).padStart(2, '0'),
)

let index = size
let buffer = ''

export function uid(length = 11) {
  if (index + length > buffer.length) {
    // Generate a whole chunk, and never less than one value of `length`.
    const target = Math.max(size, length)
    buffer = ''
    index = 0
    while (buffer.length < target) {
      // Each random 32-bit word supplies 4 bytes (8 characters).
      const word = (Math.random() * 2 ** 32) >>> 0
      buffer +=
        hexes[word & 255]! +
        hexes[(word >>> 8) & 255] +
        hexes[(word >>> 16) & 255] +
        hexes[word >>> 24]
    }
  }
  // Advance past the value handed out, so consecutive values never overlap.
  return buffer.substring(index, (index += length))
}

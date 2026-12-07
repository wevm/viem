---
"viem": patch
---

Fixed `watchBlocks` over a subscription calling `onBlock` with `undefined` instead of `onError` when fetching a new block failed, and passing `undefined` instead of the `emitOnBegin` block as the next `prevBlock`.

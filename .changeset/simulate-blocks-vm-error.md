---
"viem": patch
---

Fixed `simulateBlocks` and `simulateCalls` reporting a VM error (e.g. out of gas, invalid opcode) as "returned no data"; the node's error message is now kept.

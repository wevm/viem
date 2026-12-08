---
"viem": minor
---

Added an optional `maxMissedBlocks` polling limit to `watchBlocks` and `watchBlockNumber` to skip directly to the latest block when a gap exceeds the configured bound.

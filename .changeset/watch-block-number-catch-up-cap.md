---
"viem": patch
---

Limited the default catch-up of `watchBlockNumber` to 100 missed block numbers, so a longer gap emits only the latest block number.

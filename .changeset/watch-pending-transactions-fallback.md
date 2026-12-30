---
"viem": patch
---

Fixed `watchPendingTransactions` to subscribe through a WebSocket or IPC transport inside `fallback` when `poll: false` is set.

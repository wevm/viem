---
"viem": patch
---

Fixed WebSocket and IPC requests hanging until timeout when the server echoed a numeric JSON-RPC id as a string.

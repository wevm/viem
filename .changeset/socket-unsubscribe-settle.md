---
"viem": patch
---

pr: #5584

Fixed WebSocket and IPC subscription `unsubscribe` hanging when the socket closed or errored, and kept unawaited failures from raising unhandled rejections.

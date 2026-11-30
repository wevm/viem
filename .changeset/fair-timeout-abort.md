---
"viem": patch
---

Fixed `withTimeout` to reject at the deadline when `signal` is enabled and the operation ignores cancellation.

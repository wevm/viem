---
"viem": patch
---

Fixed `prepareTransactionRequest` not resetting the nonce manager when it failed after consuming a nonce, and made `createNonceManager` release only the latest consumed nonce on `reset` so that nonces consumed before a failed prepare or send are kept.

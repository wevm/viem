---
"viem": patch
---

Fixed `sendTransaction` and `sendTransactionSync` ignoring the client chain's `serializers.transaction` when `chain: null` is passed, matching `signTransaction`.

---
"viem": patch
---

pr: #5665

Added `viem/op-stack` support for the post-exec transaction type (`0x7d`) from OP Stack Upgrade 22 (Lagoon): `Transaction.fromRpc` and the OP Stack chain codecs now return it as `type: 'postExec'`, and the new `TxEnvelopePostExec` module serializes and deserializes its envelope.

---
"viem": patch
---

pr: #5595

Fixed `fallback` ranking so that a failing transport no longer stays first when every sampled latency is 0 ms.

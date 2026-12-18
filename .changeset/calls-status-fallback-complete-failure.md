---
"viem": patch
---

Fixed `getCallsStatus`, `sendCallsSync`, and `waitForCallsStatus` reporting a partial failure (`600`) instead of a complete failure (`500`) for an `experimental_fallback` batch whose sent calls all reverted and whose other calls failed to send.

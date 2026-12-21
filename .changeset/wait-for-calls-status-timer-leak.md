---
"viem": patch
---

Fixed `waitForCallsStatus` leaving a timeout timer pending when concurrent callers share an observer.

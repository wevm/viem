---
"viem": patch
---

`createSiweMessage` now rejects a `requestId` that includes `U+2028` or `U+2029`, as it already does for `statement`. `parseSiweMessage` cannot read these back, so the message would not round-trip.

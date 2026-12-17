---
"viem": patch
---

Fixed `createSiweMessage` to throw `SiweInvalidMessageFieldError` for an `issuedAt`, `expirationTime` or `notBefore` outside the years `0000` to `9999` instead of writing a date-time that `parseSiweMessage` cannot read.

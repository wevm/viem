---
"viem": minor
---

Added full TIP-1190 SLH-DSA support to `viem/tempo`: `SlhDsaSha2_128s` / `SlhDsaShake256s` exports, `Account.fromSlhDsaSha2_128s` / `Account.fromSlhDsaShake256s` (all 11 TIP-1190 signing roles), `configV1` configurable accounts, V1 precompile ABIs/selectors/actions (`deriveAccountV1`, `updateConfigV1`, `upgradeAccountV1`, `recover32`, `verify32`), and `SignatureType::SlhDsa128` access keys.

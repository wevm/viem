---
"viem": patch
---

Bumped `ox` to `0.16.4`, which strips Base64 padding in time linear in the length of the input, such as when `getEnsAvatar` decodes on-chain token metadata.

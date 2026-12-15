---
"viem": patch
---

Fixed `gravity` (Gravity Alpha Mainnet, chain 1625) defaulting to `https://rpc.gravity.xyz`, which now serves Gravity Mainnet (chain 127001), and removed its block explorer, which now indexes Gravity Mainnet too. `gravity.blockExplorers` is now `undefined`, so guard access with `gravity.blockExplorers?.default.url`.

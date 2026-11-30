---
"viem": patch
---

pr: #5639

Fixed `Actions.wallet.getAssets` sending the chain ID keys of the `assets` filter as decimal strings instead of hex-encoding them as ERC-7811 `wallet_getAssets` requires.

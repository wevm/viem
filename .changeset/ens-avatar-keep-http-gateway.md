---
"viem": patch
---

Fixed `getEnsAvatar` rewriting `http(s)://<host>/ipfs/...` and `/ipns/...` avatar, NFT metadata, and image URLs onto `https://ipfs.io` when `assetGatewayUrls.ipfs` is not passed.

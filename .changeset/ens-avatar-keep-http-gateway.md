---
"viem": patch
---

Fixed `getEnsAvatar` rewriting `http(s)://<host>/ipfs/...` and `/ipns/...` avatar, NFT metadata and image URLs onto `https://ipfs.io`, which made them fail to resolve. These URLs are now fetched from their own host unless `assetGatewayUrls.ipfs` is passed.

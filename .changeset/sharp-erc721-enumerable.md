---
"viem": patch
---

pr: #5650

Fixed `Abis.erc721` declaring the ERC721Enumerable `tokenOfOwnerByIndex` function as a `tokenByIndex` overload and added the ERC-165 `supportsInterface` function that ERC-721 requires.

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @notice Test verifier for leanSPHINCS as EIP-8504 pins it (EthLib `Cryptography/Sphincs` at c4474ed):
/// Keccak-256, FORS of 24 trees of height 10, WOTS+C (64 chains of 4 positions, target sum 128), and a
/// hypertree of layers 8, 8 and 10 from the bottom. A public key is `PK.seed ‖ PK.root` (16 bytes each), a
/// signature is 7,740 bytes, and a message is 32 bytes. Written for clarity over gas; not audited.
contract LeanSphincsVerifier {
    uint256 internal constant signatureSize = 7740;
    uint256 internal constant forsOffset = 16;
    uint256 internal constant openingSize = 176;
    uint256 internal constant layersOffset = 4240;

    /// @notice Returns whether `signature` signs `message` under `publicKey`.
    function verify(bytes32 publicKey, bytes32 message, bytes calldata signature) external pure returns (bool) {
        if (signature.length != signatureSize) return false;

        bytes16 seed = bytes16(publicKey);
        bytes16 root = bytes16(publicKey << 128);
        // Scratch for every addressed hash: PK.seed ‖ ADRS ‖ payload (up to 64 chain ends).
        bytes memory buffer = new bytes(48 + 1024);
        assembly {
            mstore(add(buffer, 0x20), seed)
        }

        (uint256 idx, uint256[24] memory leaves) = _digest(bytes16(signature[0:16]), seed, root, message);
        bytes16 node = _fors(buffer, signature, idx, leaves);

        uint256 offset = layersOffset;
        for (uint256 layer = 0; layer < 3; layer++) {
            bool ok;
            (ok, node) = _layer(buffer, signature[offset:], layer, idx, node);
            if (!ok) return false;
            offset += 4 + 1024 + 8 * 16;
        }
        return node == root;
    }

    /// @dev `H_msg` and FIPS 205 Algorithm 19: the 24 FORS leaves, then the bottom leaf index.
    function _digest(bytes16 randomizer, bytes16 seed, bytes16 root, bytes32 message)
        internal
        pure
        returns (uint256 idx, uint256[24] memory leaves)
    {
        uint256 d0 = uint256(keccak256(abi.encodePacked(randomizer, seed, root, message, uint32(0))));
        uint256 d1 = uint256(keccak256(abi.encodePacked(randomizer, seed, root, message, uint32(1))));
        for (uint256 kappa = 0; kappa < 24; kappa++) {
            leaves[kappa] = (d0 >> (246 - 10 * kappa)) & 0x3ff;
        }
        uint256 tree = (((d0 & 0xffff) << 8) | (d1 >> 248)) & 0x3ffff;
        uint256 leaf = (d1 >> 240) & 0xff;
        idx = (tree << 8) | leaf;
    }

    /// @dev Recovers the FORS public key of the bottom leaf `idx`.
    function _fors(bytes memory buffer, bytes calldata signature, uint256 idx, uint256[24] memory leaves)
        internal
        pure
        returns (bytes16)
    {
        uint256 tree = idx >> 8;
        uint256 keyPair = idx & 0xff;
        bytes16[24] memory roots;
        for (uint256 kappa = 0; kappa < 24; kappa++) {
            roots[kappa] = _forsTree(buffer, signature, tree, keyPair, kappa, leaves[kappa]);
        }
        for (uint256 kappa = 0; kappa < 24; kappa++) {
            _put(buffer, kappa * 16, roots[kappa]);
        }
        return _hashN(buffer, _adrs(0, tree, 4, keyPair, 0, 0), 24 * 16);
    }

    /// @dev Climbs FORS tree `kappa` from its opened leaf `j` to its root.
    function _forsTree(
        bytes memory buffer,
        bytes calldata signature,
        uint256 tree,
        uint256 keyPair,
        uint256 kappa,
        uint256 j
    ) internal pure returns (bytes16 node) {
        uint256 base = forsOffset + kappa * openingSize;
        node = _hash1(buffer, _adrs(0, tree, 3, keyPair, 0, (kappa << 10) + j), bytes16(signature[base:base + 16]));
        for (uint256 level = 0; level < 10; level++) {
            uint256 at = base + 16 + level * 16;
            bytes16 sibling = bytes16(signature[at:at + 16]);
            uint256 adrs = _adrs(0, tree, 3, keyPair, level + 1, (kappa << (9 - level)) + (j >> 1));
            node = j & 1 == 0 ? _hash2(buffer, adrs, node, sibling) : _hash2(buffer, adrs, sibling, node);
            j >>= 1;
        }
    }

    /// @dev Recovers one layer's root from the node it signs, or fails when the counter gives no codeword.
    function _layer(bytes memory buffer, bytes calldata sig, uint256 layer, uint256 idx, bytes16 message)
        internal
        pure
        returns (bool, bytes16)
    {
        uint256 height = layer == 2 ? 10 : 8;
        uint256 key;
        uint256 leaf;
        {
            uint256 tree = idx >> (layer * 8 + height);
            leaf = (idx >> (layer * 8)) & ((1 << height) - 1);
            key = _adrs(layer, tree, 0, leaf, 0, 0);
        }

        bytes16 node;
        {
            // The WOTS_ENC type (7) over the signed node and the big-endian counter.
            uint256 codeword = uint128(_hash(buffer, key | (7 << 96), abi.encodePacked(message, bytes4(sig[0:4]))));
            uint256 sum;
            for (uint256 i = 0; i < 64; i++) {
                sum += (codeword >> (126 - 2 * i)) & 3;
            }
            if (sum != 128) return (false, 0);
            node = _otsLeaf(buffer, sig[4:], key, codeword);
        }
        // The TREE type (2) with the key pair word zero.
        key = (key & ~uint256(0xffffffff << 64)) | (2 << 96);
        return (true, _climb(buffer, sig[1028:1028 + height * 16], key, leaf, node));
    }

    /// @dev Walks each chain from its signed position to its end, then hashes the ends into the key's leaf.
    function _otsLeaf(bytes memory buffer, bytes calldata values, uint256 key, uint256 codeword)
        internal
        pure
        returns (bytes16)
    {
        // Chain steps reuse the payload area, so the ends are written into it only after the last step.
        bytes16[64] memory ends;
        for (uint256 i = 0; i < 64; i++) {
            bytes16 value = bytes16(values[i * 16:i * 16 + 16]);
            for (uint256 mu = (codeword >> (126 - 2 * i)) & 3; mu < 3; mu++) {
                value = _hash1(buffer, key | (i << 32) | mu, value);
            }
            ends[i] = value;
        }
        for (uint256 i = 0; i < 64; i++) {
            _put(buffer, i * 16, ends[i]);
        }
        // The WOTS_PK type (1) in place of WOTS_HASH (0), with the chain and hash words zero.
        return _hashN(buffer, key | (1 << 96), 64 * 16);
    }

    /// @dev Climbs a hypertree tree from leaf `j` along its authentication path.
    function _climb(
        bytes memory buffer,
        bytes calldata path,
        uint256 base,
        uint256 j,
        bytes16 node
    ) internal pure returns (bytes16) {
        for (uint256 level = 0; level < path.length / 16; level++) {
            bytes16 sibling = bytes16(path[level * 16:level * 16 + 16]);
            uint256 adrs = base | ((level + 1) << 32) | (j >> 1);
            node = j & 1 == 0 ? _hash2(buffer, adrs, node, sibling) : _hash2(buffer, adrs, sibling, node);
            j >>= 1;
        }
        return node;
    }

    /// @dev FIPS 205 address: layer (4) ‖ tree (12) ‖ type (4) ‖ key pair (4) ‖ word 2 (4) ‖ word 3 (4).
    function _adrs(uint256 layer, uint256 tree, uint256 kind, uint256 keyPair, uint256 word2, uint256 word3)
        internal
        pure
        returns (uint256)
    {
        return (layer << 224) | (tree << 128) | (kind << 96) | (keyPair << 64) | (word2 << 32) | word3;
    }

    function _put(bytes memory buffer, uint256 at, bytes16 value) internal pure {
        assembly {
            let p := add(add(buffer, 0x50), at)
            mstore(p, or(value, and(mload(p), 0xffffffffffffffffffffffffffffffff)))
        }
    }

    function _hash1(bytes memory buffer, uint256 adrs, bytes16 a) internal pure returns (bytes16 result) {
        assembly {
            mstore(add(buffer, 0x30), adrs)
            mstore(add(buffer, 0x50), a)
            result := keccak256(add(buffer, 0x20), 64)
        }
    }

    function _hash2(bytes memory buffer, uint256 adrs, bytes16 a, bytes16 b) internal pure returns (bytes16 result) {
        assembly {
            mstore(add(buffer, 0x30), adrs)
            mstore(add(buffer, 0x50), a)
            mstore(add(buffer, 0x60), b)
            result := keccak256(add(buffer, 0x20), 80)
        }
    }

    function _hashN(bytes memory buffer, uint256 adrs, uint256 length) internal pure returns (bytes16 result) {
        assembly {
            mstore(add(buffer, 0x30), adrs)
            result := keccak256(add(buffer, 0x20), add(48, length))
        }
    }

    function _hash(bytes memory buffer, uint256 adrs, bytes memory payload) internal pure returns (bytes16) {
        bytes16 seed;
        assembly {
            seed := mload(add(buffer, 0x20))
        }
        return bytes16(keccak256(abi.encodePacked(seed, adrs, payload)));
    }
}

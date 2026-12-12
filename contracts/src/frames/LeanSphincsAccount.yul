/// @notice Test EIP-8141 account that approves a frame transaction proved by a leanSPHINCS signature.
/// Deployed with the Keccak-256 hash of the 36-byte public key appended to its creation code. A `VERIFY`
/// frame approves when the transaction proves the claim `(LEANSPHINCS_VERIFIER, keccak256(publicKey), sigHash)`,
/// which a leading proof frame evaluated by the protocol verifier establishes. Any other call, such as a
/// plain transfer, does nothing.
object "LeanSphincsAccount" {
    code {
        codecopy(0, sub(codesize(), 32), 32)
        sstore(0, mload(0))
        datacopy(0, dataoffset("runtime"), datasize("runtime"))
        return(0, datasize("runtime"))
    }
    object "runtime" {
        code {
            // Frames run as the entry point (0xaa); ordinary calls do nothing.
            if iszero(eq(origin(), 0xaa)) { stop() }
            // TXPARAM (0xb0) 0x0a: the current frame index. FRAMEPARAM (0xb3) 0x02: its mode.
            let frame := verbatim_1i_1o(hex"b0", 0x0a)
            if iszero(eq(verbatim_2i_1o(hex"b3", frame, 0x02), 1)) { stop() }

            // HASCLAIM (0xb4) of the leanSPHINCS verifier (0x81a3), the public key hash, and
            // TXPARAM (0xb0) 0x08: the canonical signature hash.
            let sigHash := verbatim_1i_1o(hex"b0", 0x08)
            if iszero(verbatim_3i_1o(hex"b4", 0x81a3, sload(0), sigHash)) { revert(0, 0) }

            // APPROVE (0xaa) with the scope this frame allows: FRAMEPARAM (0xb3) 0x06.
            verbatim_3i_0o(hex"aa", 0, 0, verbatim_2i_1o(hex"b3", frame, 0x06))
        }
    }
}

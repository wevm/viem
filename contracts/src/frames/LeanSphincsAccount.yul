/// @notice Test EIP-8141 account that approves a frame transaction signed with leanSPHINCS.
/// Deployed with the 32-byte public key (`PK.seed ‖ PK.root`) and the verifier address appended to its
/// creation code. A `VERIFY` frame calls it with a 32-byte signature index as data; the entry at that index
/// must be an `arbitrary` signature of 7,740 bytes with an empty `msg`, which signs the transaction's
/// signature hash. Any other call, such as a plain transfer, does nothing.
object "LeanSphincsAccount" {
    code {
        codecopy(0, sub(codesize(), 64), 64)
        sstore(0, mload(0))
        sstore(1, mload(32))
        datacopy(0, dataoffset("runtime"), datasize("runtime"))
        return(0, datasize("runtime"))
    }
    object "runtime" {
        code {
            if iszero(eq(calldatasize(), 32)) { stop() }

            let index := calldataload(0)
            // SIGPARAM (0xb4): scheme (0x01), msg (0x02) and signature length (0x03) of the entry.
            if verbatim_2i_1o(hex"b4", index, 0x01) { revert(0, 0) }
            if verbatim_2i_1o(hex"b4", index, 0x02) { revert(0, 0) }
            let length := verbatim_2i_1o(hex"b4", index, 0x03)
            if iszero(eq(length, 7740)) { revert(0, 0) }

            // verify(bytes32 publicKey, bytes32 message, bytes signature)
            mstore(0x00, shl(224, 0xde12c640))
            mstore(0x04, sload(0))
            // TXPARAM (0xb0) 0x08: the canonical signature hash.
            mstore(0x24, verbatim_1i_1o(hex"b0", 0x08))
            mstore(0x44, 0x60)
            mstore(0x64, length)
            // SIGDATACOPY (0xb5): memOffset, dataOffset, length, signatureIndex.
            verbatim_4i_0o(hex"b5", 0x84, 0, length, index)

            let ok := staticcall(gas(), sload(1), 0x00, add(0x84, length), 0x00, 0x20)
            if iszero(and(ok, eq(mload(0x00), 1))) { revert(0, 0) }

            // APPROVE (0xaa) with the scope this frame allows: FRAMEPARAM (0xb3) 0x06 of the current frame.
            let frame := verbatim_1i_1o(hex"b0", 0x0a)
            verbatim_3i_0o(hex"aa", 0, 0, verbatim_2i_1o(hex"b3", frame, 0x06))
        }
    }
}

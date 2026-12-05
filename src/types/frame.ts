import type {
  Frame as Frame_ox,
  FrameProof as FrameProof_ox,
  FrameReceipt as FrameReceipt_ox,
} from 'ox'

/** An EIP-8141 call with execution mode, approval flags, and per-frame gas budgets. */
export type Frame<quantity = bigint> = Frame_ox.Frame<quantity>

/** A claim `(verifier, key, message)` and the witness that proves it, carried by a leading proof frame. */
export type FrameProof<quantity = bigint> = FrameProof_ox.FrameProof<quantity>

/** The execution status, gas usage, and logs of an individual EIP-8141 frame. */
export type FrameReceipt<quantity = bigint> =
  FrameReceipt_ox.FrameReceipt<quantity>

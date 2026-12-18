import type { ErrorType } from '../../errors/utils.js'
import type { Block } from '../../types/block.js'
import type { Hex } from '../../types/misc.js'
import { type NumberToHexErrorType, numberToHex } from '../encoding/toHex.js'
import { type ToRlpErrorType, toRlp } from '../encoding/toRlp.js'

export type SerializeBlockHeaderParameters = Pick<
  Block<bigint, boolean, 'latest'>,
  | 'difficulty'
  | 'extraData'
  | 'gasLimit'
  | 'gasUsed'
  | 'logsBloom'
  | 'miner'
  | 'mixHash'
  | 'nonce'
  | 'number'
  | 'parentHash'
  | 'receiptsRoot'
  | 'sha3Uncles'
  | 'stateRoot'
  | 'timestamp'
  | 'transactionsRoot'
> &
  Partial<
    Pick<
      Block,
      | 'baseFeePerGas'
      | 'blobGasUsed'
      | 'blockAccessListHash'
      | 'excessBlobGas'
      | 'parentBeaconBlockRoot'
      | 'requestsHash'
      | 'slotNumber'
      | 'withdrawalsRoot'
    >
  >

export type SerializeBlockHeaderReturnType = Hex

export type SerializeBlockHeaderErrorType =
  | NumberToHexErrorType
  | ToRlpErrorType
  | ErrorType

/**
 * Serializes a block header into its RLP encoding. The keccak256 hash of the
 * result is the block hash.
 *
 * Fields added by later forks are included up to the first one the block does not have.
 * Only the Ethereum header format is supported: chains with their own header
 * format (such as zkSync or Tempo) do not hash to their block hash.
 *
 * - Docs: https://viem.sh/docs/utilities/serializeBlockHeader
 *
 * @param block - The block to serialize the header of. {@link SerializeBlockHeaderParameters}
 * @returns The RLP-encoded block header. {@link SerializeBlockHeaderReturnType}
 *
 * @example
 * import { createPublicClient, http, keccak256, serializeBlockHeader } from 'viem'
 * import { mainnet } from 'viem/chains'
 *
 * const client = createPublicClient({
 *   chain: mainnet,
 *   transport: http(),
 * })
 * const block = await client.getBlock()
 * const header = serializeBlockHeader(block)
 * keccak256(header) === block.hash
 * // true
 */
export function serializeBlockHeader(
  block: SerializeBlockHeaderParameters,
): SerializeBlockHeaderReturnType {
  const {
    baseFeePerGas,
    blobGasUsed,
    blockAccessListHash,
    difficulty,
    excessBlobGas,
    extraData,
    gasLimit,
    gasUsed,
    logsBloom,
    miner,
    mixHash,
    nonce,
    number,
    parentBeaconBlockRoot,
    parentHash,
    receiptsRoot,
    requestsHash,
    sha3Uncles,
    slotNumber,
    stateRoot,
    timestamp,
    transactionsRoot,
    withdrawalsRoot,
  } = block

  const quantity = (value: bigint) => (value ? numberToHex(value) : '0x')
  const header: Hex[] = [
    parentHash,
    sha3Uncles,
    miner,
    stateRoot,
    transactionsRoot,
    receiptsRoot,
    logsBloom,
    quantity(difficulty),
    quantity(number),
    quantity(gasLimit),
    quantity(gasUsed),
    quantity(timestamp),
    extraData,
    mixHash,
    nonce,
  ]
  for (const field of [
    baseFeePerGas,
    withdrawalsRoot,
    blobGasUsed,
    excessBlobGas,
    parentBeaconBlockRoot,
    requestsHash,
    blockAccessListHash,
    slotNumber,
  ]) {
    if (field === undefined || field === null) break
    header.push(typeof field === 'bigint' ? quantity(field) : field)
  }

  return toRlp(header)
}

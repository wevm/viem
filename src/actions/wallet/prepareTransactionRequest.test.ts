import { createNonceManager } from 'viem'
import { generatePrivateKey } from 'viem/accounts'
import { getTransactionCount, setNonce } from 'viem/actions'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'
import { kzg } from '~test/kzg.js'
import { createRpcProxy } from '~test/utils.js'
import { privateKeyToAccount } from '../../accounts/privateKeyToAccount.js'
import { eip1559NetworkCache } from '../../actions/public/estimateFeesPerGas.js'
import * as getBlock from '../../actions/public/getBlock.js'
import { mine } from '../../actions/test/mine.js'
import { setBalance } from '../../actions/test/setBalance.js'
import { setNextBlockBaseFeePerGas } from '../../actions/test/setNextBlockBaseFeePerGas.js'
import {
  BaseError,
  createClient,
  FeePayerNonceMismatchError,
  http,
  MethodNotFoundRpcError,
  TransactionExecutionError,
  toBlobs,
} from '../../index.js'
import type { Hex } from '../../types/misc.js'
import { defineTransactionRequest } from '../../utils/formatters/transactionRequest.js'
import { defineChain, nonceManager } from '../../utils/index.js'
import { jsonRpc } from '../../utils/nonceManager.js'
import { parseEther } from '../../utils/unit/parseEther.js'
import { parseGwei } from '../../utils/unit/parseGwei.js'
import { wait } from '../../utils/wait.js'
import * as fillTransaction from '../public/fillTransaction.js'
import {
  defaultParameters,
  prepareTransactionRequest,
  supportsFillTransaction,
} from './prepareTransactionRequest.js'

const client = anvilMainnet.getClient()

const sourceAccount = accounts[0]
const targetAccount = accounts[1]

async function setup() {
  await setBalance(client, {
    address: sourceAccount.address,
    value: sourceAccount.balance,
  })
  await setBalance(client, {
    address: targetAccount.address,
    value: targetAccount.balance,
  })
  await setNextBlockBaseFeePerGas(client, {
    baseFeePerGas: parseGwei('10'),
  })
  await mine(client, { blocks: 1 })
}

// Records, for each request, the requests that were pending when it was sent.
function createRecordingClient(chain = anvilMainnet.chain) {
  const pending = new Map<number, string>()
  const requests: Record<string, string[]> = {}
  const recordingClient = createClient({
    chain,
    transport: http(anvilMainnet.rpcUrl.http, {
      onFetchRequest(_, init) {
        const { id, method } = JSON.parse(init.body as string)
        requests[method] = [...pending.values()].sort()
        pending.set(id, method)
      },
      async onFetchResponse(response) {
        const { id } = await response.clone().json()
        pending.delete(id)
      },
    }),
  })
  supportsFillTransaction.set(recordingClient.uid, false)
  return { client: recordingClient, requests }
}

describe('without `eth_fillTransaction`', () => {
  beforeEach(() => {
    vi.spyOn(fillTransaction, 'fillTransaction').mockRejectedValue(
      new BaseError('Method not found', {
        cause: new MethodNotFoundRpcError(new Error('Method not found')),
      }),
    )
  })

  afterEach(() => {
    vi.spyOn(fillTransaction, 'fillTransaction').mockRestore()
  })

  test('default', async () => {
    await setup()

    const block = await getBlock.getBlock(client)
    const {
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce: _nonce,
      ...rest
    } = await prepareTransactionRequest(client, {
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(maxFeePerGas).toEqual(
      (block.baseFeePerGas! * 120n) / 100n + maxPriorityFeePerGas!,
    )
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": undefined,
        "chainId": 1,
        "gas": 21000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('legacy fees', async () => {
    await setup()

    eip1559NetworkCache.clear()

    vi.spyOn(getBlock, 'getBlock').mockResolvedValueOnce({
      baseFeePerGas: undefined,
    } as any)

    const { nonce: _nonce, ...request } = await prepareTransactionRequest(
      client,
      {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        value: parseEther('1'),
      },
    )
    expect(request).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "gasPrice": 11700000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "legacy",
        "value": 1000000000000000000n,
      }
    `)

    eip1559NetworkCache.clear()
  })

  test('args: account', async () => {
    await setup()

    const {
      maxFeePerGas: _maxFeePerGas,
      nonce: _nonce,
      ...rest
    } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxPriorityFeePerGas": 1000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: chain', async () => {
    await setup()

    const {
      maxFeePerGas: _maxFeePerGas,
      nonce: _nonce,
      ...rest
    } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxPriorityFeePerGas": 1000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)

    // The gas estimate includes the calldata added by the chain's formatter.
    const { gas } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chain: defineChain({
        ...anvilMainnet.chain,
        formatters: {
          transactionRequest: defineTransactionRequest({
            format: ({ memo }: { memo?: Hex | undefined }) => ({
              data: memo,
              memo,
            }),
          }),
        },
      }),
      memo: '0xdeadbeef',
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(gas).toMatchInlineSnapshot(`21160n`)
  })

  test('args: chainId', async () => {
    await setup()

    const {
      maxFeePerGas: _maxFeePerGas,
      nonce: _nonce,
      ...rest
    } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chainId: 69,
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 69,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxPriorityFeePerGas": 1000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: nonce', async () => {
    await setup()

    const { maxFeePerGas: _maxFeePerGas, ...rest } =
      await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        nonce: 5,
        value: parseEther('1'),
      })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 5,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: gasPrice', async () => {
    await setup()

    const { nonce: _nonce, ...request } = await prepareTransactionRequest(
      client,
      {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        gasPrice: parseGwei('10'),
        value: parseEther('1'),
      },
    )
    expect(request).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "gasPrice": 10000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "legacy",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: gasPrice (on chain w/ block.baseFeePerGas)', async () => {
    await setup()

    const { nonce: _nonce, ...request } = await prepareTransactionRequest(
      client,
      {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        gasPrice: parseGwei('10'),
        value: parseEther('1'),
      },
    )
    expect(request).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "gasPrice": 10000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "legacy",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: maxFeePerGas', async () => {
    await setup()

    const { nonce: _nonce, ...rest } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      maxFeePerGas: parseGwei('100'),
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 100000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: maxFeePerGas (under default tip)', async () => {
    await setup()

    await expect(() =>
      prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        maxFeePerGas: parseGwei('0.1'),
        value: parseEther('1'),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [MaxFeePerGasTooLowError: \`maxFeePerGas\` cannot be less than the \`maxPriorityFeePerGas\` (1 gwei).

      Version: viem@x.y.z]
    `)
  })

  test('args: maxFeePerGas (zero, under default tip)', async () => {
    await setup()

    await expect(() =>
      prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        maxFeePerGas: 0n,
        value: parseEther('1'),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [MaxFeePerGasTooLowError: \`maxFeePerGas\` cannot be less than the \`maxPriorityFeePerGas\` (1 gwei).

      Version: viem@x.y.z]
    `)
  })

  test('args: maxFeePerGas (on legacy)', async () => {
    await setup()

    vi.spyOn(getBlock, 'getBlock').mockResolvedValueOnce({
      baseFeePerGas: undefined,
    } as any)

    await expect(() =>
      prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        maxFeePerGas: parseGwei('10'),
        value: parseEther('1'),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [Eip1559FeesNotSupportedError: Chain does not support EIP-1559 fees.

      Version: viem@x.y.z]
    `)
  })

  test('args: maxPriorityFeePerGas', async () => {
    await setup()

    const { nonce: _nonce, ...rest } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      maxPriorityFeePerGas: parseGwei('5'),
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 17000000000n,
        "maxPriorityFeePerGas": 5000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: maxPriorityFeePerGas === 0', async () => {
    await setup()

    const { nonce: _nonce, ...rest } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      maxPriorityFeePerGas: 0n,
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 12000000000n,
        "maxPriorityFeePerGas": 0n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: maxPriorityFeePerGas (on legacy)', async () => {
    await setup()

    vi.spyOn(getBlock, 'getBlock').mockResolvedValueOnce({
      baseFeePerGas: undefined,
    } as any)

    await expect(() =>
      prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        maxFeePerGas: parseGwei('5'),
        value: parseEther('1'),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [Eip1559FeesNotSupportedError: Chain does not support EIP-1559 fees.

      Version: viem@x.y.z]
    `)
  })

  test('args: maxFeePerGas + maxPriorityFeePerGas', async () => {
    await setup()

    const { nonce: _nonce, ...rest } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      maxFeePerGas: parseGwei('10'),
      maxPriorityFeePerGas: parseGwei('5'),
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 10000000000n,
        "maxPriorityFeePerGas": 5000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: gasPrice + maxPriorityFeePerGas', async () => {
    await setup()

    await expect(() =>
      // @ts-expect-error
      prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        gasPrice: parseGwei('10'),
        maxPriorityFeePerGas: parseGwei('20'),
        type: 'legacy',
        value: parseEther('1'),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [Eip1559FeesNotSupportedError: Chain does not support EIP-1559 fees.

      Version: viem@x.y.z]
    `)
  })

  test('args: type', async () => {
    await setup()

    const { nonce: _nonce, ...rest } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      type: 'eip1559',
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 13000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: blobs', async () => {
    await setup()

    const {
      blobs: _blobs,
      nonce: _nonce,
      ...rest
    } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      blobs: toBlobs({ data: '0x1234' }),
      gas: 21001n,
      kzg,
      maxFeePerBlobGas: parseGwei('20'),
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "blobVersionedHashes": [
          "0x01d34d7bd213433308d1f63023dc70fd585064cd108ee69be0637a09f4028ea3",
        ],
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21001n,
        "kzg": {
          "blobToKzgCommitment": [Function],
          "computeBlobKzgProof": [Function],
        },
        "maxFeePerBlobGas": 20000000000n,
        "maxFeePerGas": 13000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip4844",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: parameters', async () => {
    await setup()

    const result = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: ['gas'],
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(result).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "value": 1000000000000000000n,
      }
    `)

    const result2 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: ['gas', 'fees'],
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(result2).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 13000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)

    const result3 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: ['gas', 'fees', 'nonce'],
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(result3).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 13000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)

    const result4 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: ['gas', 'fees', 'nonce', 'type'],
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(result4).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 13000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)

    const {
      blobs: _blobs,
      sidecars,
      ...result5
    } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      blobs: toBlobs({ data: '0x1234' }),
      kzg,
      maxFeePerBlobGas: parseGwei('20'),
      parameters: ['sidecars'],
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(
      sidecars.map(({ blob: _blob, ...rest }) => rest),
    ).toMatchInlineSnapshot(`
        [
          {
            "commitment": "0xae5f688fc774ce26be308660c003c9c528a85410ce7f3138e37f424b7a31f61afaff45d74996ac5a5d83d061857b8006",
            "proof": "0xb0bab7126f83bd4ad1ae36a51f64fdef1bd198174c1a355660bf462b98075546960d33101ae778128a7693a2b110d218",
          },
        ]
      `)
    expect(result5).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "kzg": {
          "blobToKzgCommitment": [Function],
          "computeBlobKzgProof": [Function],
        },
        "maxFeePerBlobGas": 20000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('behavior: sponsor fill feeToken overrides prefilled feeToken', async () => {
    const requestFeeToken = '0x20c0000000000000000000000000000000000001'
    const sponsorFeeToken = '0x20c0000000000000000000000000000000000000'
    const fillTransactionSpy = vi
      .spyOn(fillTransaction, 'fillTransaction')
      .mockResolvedValueOnce({
        transaction: {
          feePayerSignature: {
            r: '0x1',
            s: '0x2',
            yParity: 0,
          },
          feeToken: sponsorFeeToken,
          gas: 21000n,
        },
      } as never)

    try {
      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        feePayer: true,
        feeToken: requestFeeToken,
        parameters: ['gas'],
        to: targetAccount.address,
        value: parseEther('1'),
      } as never)
      const tempoRequest = request as {
        feePayerSignature?: unknown
        feeToken?: string | undefined
      }

      expect(tempoRequest.feePayerSignature).toBeDefined()
      expect(tempoRequest.feeToken).toBe(sponsorFeeToken)
    } finally {
      fillTransactionSpy.mockRestore()
    }
  })

  test('behavior: chain default priority fee', async () => {
    await setup()

    const block = await getBlock.getBlock(client)

    // client chain
    const client_1 = createClient({
      chain: {
        ...anvilMainnet.chain,
        fees: {
          defaultPriorityFee: () => parseGwei('69'),
        },
      },
      transport: http(),
    })
    const request_1 = await prepareTransactionRequest(client_1, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(request_1.maxFeePerGas).toEqual(
      (block.baseFeePerGas! * 120n) / 100n + parseGwei('69'),
    )

    // client chain (async)
    const client_2 = createClient({
      chain: {
        ...anvilMainnet.chain,
        fees: {
          defaultPriorityFee: async () => parseGwei('69'),
        },
      },
      transport: http(),
    })
    const request_2 = await prepareTransactionRequest(client_2, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(request_2.maxFeePerGas).toEqual(
      (block.baseFeePerGas! * 120n) / 100n + parseGwei('69'),
    )

    // client chain (bigint)
    const client_3 = createClient({
      chain: {
        ...anvilMainnet.chain,
        fees: {
          defaultPriorityFee: parseGwei('69'),
        },
      },
      transport: http(),
    })
    const request_3 = await prepareTransactionRequest(client_3, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(request_3.maxFeePerGas).toEqual(
      (block.baseFeePerGas! * 120n) / 100n + parseGwei('69'),
    )

    // chain override (bigint)
    const request_4 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chain: {
        ...anvilMainnet.chain,
        fees: {
          defaultPriorityFee: () => parseGwei('69'),
        },
      },
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(request_4.maxFeePerGas).toEqual(
      (block.baseFeePerGas! * 120n) / 100n + parseGwei('69'),
    )

    // chain override (async)
    const request_5 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chain: {
        ...anvilMainnet.chain,
        fees: {
          defaultPriorityFee: async () => parseGwei('69'),
        },
      },
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(request_5.maxFeePerGas).toEqual(
      (block.baseFeePerGas! * 120n) / 100n + parseGwei('69'),
    )

    // chain override (bigint)
    const request_6 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chain: {
        ...anvilMainnet.chain,
        fees: {
          defaultPriorityFee: parseGwei('69'),
        },
      },
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(request_6.maxFeePerGas).toEqual(
      (block.baseFeePerGas! * 120n) / 100n + parseGwei('69'),
    )

    // chain override (bigint zero base fee)
    const request_7 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chain: {
        ...anvilMainnet.chain,
        fees: {
          defaultPriorityFee: 0n,
        },
      },
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(request_7.maxPriorityFeePerGas).toEqual(0n)

    // chain override (async zero base fee)
    const request_8 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chain: {
        ...anvilMainnet.chain,
        fees: {
          defaultPriorityFee: async () => 0n,
        },
      },
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(request_8.maxPriorityFeePerGas).toEqual(0n)
  })

  describe('behavior: chain.prepareTransactionRequest', () => {
    test('chain override with prepareTransactionRequest', async () => {
      await setup()

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          async prepareTransactionRequest(args) {
            return {
              ...args,
              data: '0xdeadbeef',
            }
          },
        }),
        to: targetAccount.address,
        value: parseEther('1'),
      })
      expect(request.data).toEqual('0xdeadbeef')
    })

    test('chain override modifying gas', async () => {
      await setup()

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          async prepareTransactionRequest(args) {
            return {
              ...args,
              gas: 50000n,
            }
          },
        }),
        parameters: ['fees', 'nonce', 'type'],
        to: targetAccount.address,
        value: parseEther('1'),
      })
      expect(request.gas).toEqual(50000n)
    })

    test('preserves a sender derived by the chain hook', async () => {
      await setup()

      const hookClient = createClient({
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          async prepareTransactionRequest(args) {
            const { account: _, ...request } = args
            return { ...request, from: targetAccount.address }
          },
        }),
        transport: http(anvilMainnet.rpcUrl.http),
      })
      const request = await prepareTransactionRequest(hookClient, {
        to: sourceAccount.address,
        value: 0n,
      })

      expect(request.account).toBeUndefined()
      expect(request.from).toBe(targetAccount.address)
    })

    test('client chain with prepareTransactionRequest', async () => {
      await setup()

      const client_1 = createClient({
        chain: defineChain({
          ...anvilMainnet.chain,
          async prepareTransactionRequest(args) {
            return {
              ...args,
              data: '0xcafebabe',
            }
          },
        }),
        transport: http(),
      })
      const request = await prepareTransactionRequest(client_1, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        value: parseEther('1'),
      })
      expect(request.data).toEqual('0xcafebabe')
    })

    test('runAt: beforeFillTransaction (default)', async () => {
      await setup()

      const phases: string[] = []

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          async prepareTransactionRequest(args, options) {
            phases.push(options?.phase ?? 'beforeFillTransaction')
            return {
              ...args,
              data: '0xdeadbeef',
            }
          },
        }),
        gas: 100000n,
        to: targetAccount.address,
        value: parseEther('1'),
      })

      expect(request.data).toEqual('0xdeadbeef')
      expect(phases).toEqual(['beforeFillTransaction'])
    })

    test('runAt: beforeFillParameters', async () => {
      await setup()

      const phases: string[] = []

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          prepareTransactionRequest: [
            async (args, options) => {
              phases.push(options?.phase ?? 'unknown')
              return {
                ...args,
                data: '0xdeadbeef',
              }
            },
            { runAt: ['beforeFillParameters'] },
          ],
        }),
        gas: 100000n,
        to: targetAccount.address,
        value: parseEther('1'),
      })

      expect(request.data).toEqual('0xdeadbeef')
      expect(phases).toEqual(['beforeFillParameters'])
    })

    test('runAt: afterFillParameters', async () => {
      await setup()

      const phases: string[] = []

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          prepareTransactionRequest: [
            async (args, options) => {
              phases.push(options?.phase ?? 'unknown')
              return {
                ...args,
                data: '0xdeadbeef',
              }
            },
            { runAt: ['afterFillParameters'] },
          ],
        }),
        gas: 100000n,
        to: targetAccount.address,
        value: parseEther('1'),
      })

      expect(request.data).toEqual('0xdeadbeef')
      expect(phases).toEqual(['afterFillParameters'])
    })

    test('runAt: multiple phases', async () => {
      await setup()

      const phases: string[] = []

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          prepareTransactionRequest: [
            async (args, options) => {
              phases.push(options?.phase ?? 'unknown')
              return {
                ...args,
                data:
                  options?.phase === 'beforeFillParameters'
                    ? '0xdead'
                    : '0xbeef',
              }
            },
            { runAt: ['beforeFillParameters', 'afterFillParameters'] },
          ],
        }),
        gas: 100000n,
        to: targetAccount.address,
        value: parseEther('1'),
      })

      // Final data should be from the last phase
      expect(request.data).toEqual('0xbeef')
      expect(phases).toEqual(['beforeFillParameters', 'afterFillParameters'])
    })

    test('runAt: can access filled parameters in afterFillParameters', async () => {
      await setup()

      let capturedGas: bigint | undefined

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          prepareTransactionRequest: [
            async (args, options) => {
              if (options?.phase === 'afterFillParameters') {
                capturedGas = args.gas
              }
              return args
            },
            { runAt: ['afterFillParameters'] },
          ],
        }),
        to: targetAccount.address,
        value: parseEther('1'),
      })

      // Gas should have been filled before afterFillParameters runs
      expect(capturedGas).toBeDefined()
      expect(capturedGas).toEqual(request.gas)
    })
  })

  test('behavior: fetches chainId from RPC when not provided', async () => {
    await setup()

    // Create a client without a chain to force chainId to be fetched from RPC
    const clientWithoutChain = createClient({
      transport: http(anvilMainnet.rpcUrl.http),
    })

    const request = await prepareTransactionRequest(clientWithoutChain, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chain: null,
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // chainId should be fetched from the RPC (mainnet = 1)
    expect(request.chainId).toEqual(1)
  })

  test('behavior: nonce manager', async () => {
    await setup()

    const account = privateKeyToAccount(sourceAccount.privateKey, {
      nonceManager,
    })

    const args = {
      account,
      nonceManager: account.nonceManager,
      to: targetAccount.address,
      value: parseEther('1'),
      parameters: ['nonce'],
    } as const

    const request_1 = await prepareTransactionRequest(client, args)
    expect(request_1.nonce).toBe(953)

    const request_2 = await prepareTransactionRequest(client, args)
    expect(request_2.nonce).toBe(954)

    const [request_3, request_4, request_5] = await Promise.all([
      prepareTransactionRequest(client, args),
      prepareTransactionRequest(client, args),
      prepareTransactionRequest(client, args),
    ])

    expect(request_3.nonce).toBe(955)
    expect(request_4.nonce).toBe(956)
    expect(request_5.nonce).toBe(957)
  })

  test('behavior: consumes the nonce manager nonce concurrently with the other parameters', async () => {
    await setup()

    const { client: recordingClient, requests } = createRecordingClient()
    const args = {
      account: privateKeyToAccount(sourceAccount.privateKey),
      nonceManager: createNonceManager({ source: jsonRpc() }),
      to: targetAccount.address,
      type: 'eip1559',
      value: parseEther('1'),
    } as const

    const { account: _, ...request } = await prepareTransactionRequest(
      recordingClient,
      args,
    )

    expect(request).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 13000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "nonceManager": {
          "consume": [Function],
          "get": [Function],
          "increment": [Function],
          "reset": [Function],
        },
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
    expect(requests).toMatchInlineSnapshot(`
      {
        "eth_estimateGas": [],
        "eth_getBlockByNumber": [
          "eth_getTransactionCount",
        ],
        "eth_getTransactionCount": [],
        "eth_maxPriorityFeePerGas": [
          "eth_getBlockByNumber",
          "eth_getTransactionCount",
        ],
      }
    `)

    const nonces = await Promise.all(
      [0, 1, 2].map(async () => {
        const { nonce } = await prepareTransactionRequest(recordingClient, args)
        return nonce
      }),
    )

    expect(nonces).toMatchInlineSnapshot(`
      [
        954,
        955,
        956,
      ]
    `)
  })

  test('behavior: nonce manager error takes precedence over concurrent errors', async () => {
    await setup()

    const url = await createRpcProxy(
      anvilMainnet.rpcUrl.http,
      async ({ method }) => {
        if (method === 'eth_getTransactionCount') {
          await wait(100)
          return { error: { code: -32000, message: 'nonce unavailable' } }
        }
        if (method === 'eth_getBlockByNumber')
          return { error: { code: -32000, message: 'block unavailable' } }
        return undefined
      },
    )
    const proxyClient = createClient({
      chain: anvilMainnet.chain,
      transport: http(url, { retryCount: 0 }),
    })
    supportsFillTransaction.set(proxyClient.uid, false)

    const error = await prepareTransactionRequest(proxyClient, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      nonceManager: createNonceManager({ source: jsonRpc() }),
      to: targetAccount.address,
      type: 'eip1559',
      value: parseEther('1'),
    }).catch((error) => error)

    expect(error.details).toMatchInlineSnapshot(`"nonce unavailable"`)
  })

  test('behavior: failed prepare releases the consumed nonce', async () => {
    await setup()

    const account = privateKeyToAccount(
      '0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      {
        nonceManager: createNonceManager({ source: jsonRpc() }),
      },
    )
    await setBalance(client, {
      address: account.address,
      value: parseEther('1'),
    })
    await setNonce(client, {
      address: account.address,
      nonce: 0,
    })
    await mine(client, { blocks: 1 })

    await expect(
      prepareTransactionRequest(client, {
        account,
        nonceManager: account.nonceManager,
        to: targetAccount.address,
        value: parseEther('10'),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [EstimateGasExecutionError: The total cost (gas * gas fee + value) of executing this transaction exceeds the balance of the account.

      This error could arise when the account does not have enough funds to:
       - pay for the total gas fee,
       - pay for the value to send.
       
      The cost of the transaction is calculated as \`gas * gas fee + value\`, where:
       - \`gas\` is the amount of gas needed for transaction to execute,
       - \`gas fee\` is the gas fee,
       - \`value\` is the amount of ether to send to the recipient.
       
      Estimate Gas Arguments:
        from:                  0xFCAd0B19bB29D4674531d6f115237E16AfCE377c
        to:                    0x70997970c51812dc3a010c7d01b50e0d17dc79c8
        value:                 10 ETH
        maxFeePerGas:          11.5 gwei
        maxPriorityFeePerGas:  1 gwei
        nonce:                 0

      Details: Insufficient funds for gas * price + value
      Version: viem@x.y.z]
    `)

    const pendingNonce = await getTransactionCount(client, {
      address: account.address,
      blockTag: 'pending',
    })
    const { account: _, ...request } = await prepareTransactionRequest(client, {
      account,
      nonceManager: account.nonceManager,
      to: targetAccount.address,
      value: parseEther('0.1'),
    })

    expect({ pendingNonce, request }).toMatchInlineSnapshot(`
      {
        "pendingNonce": 0,
        "request": {
          "chainId": 1,
          "from": "0xFCAd0B19bB29D4674531d6f115237E16AfCE377c",
          "gas": 21000n,
          "maxFeePerGas": 11500000000n,
          "maxPriorityFeePerGas": 1000000000n,
          "nonce": 0,
          "nonceManager": {
            "consume": [Function],
            "get": [Function],
            "increment": [Function],
            "reset": [Function],
          },
          "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
          "type": "eip1559",
          "value": 100000000000000000n,
        },
      }
    `)
  })

  test('behavior: fetches nonce, block, and priority fee concurrently', async () => {
    await setup()

    const { client: recordingClient, requests } = createRecordingClient()

    const request = await prepareTransactionRequest(recordingClient, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      type: 'eip1559',
      value: parseEther('1'),
    })

    const { account: _, ...rest } = request
    expect(rest).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 13000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
    expect(requests).toMatchInlineSnapshot(`
      {
        "eth_estimateGas": [],
        "eth_getBlockByNumber": [
          "eth_getTransactionCount",
        ],
        "eth_getTransactionCount": [],
        "eth_maxPriorityFeePerGas": [
          "eth_getBlockByNumber",
          "eth_getTransactionCount",
        ],
      }
    `)
  })

  test('behavior: fetches nonce, block, and priority fee in sequence with chain fee hooks', async () => {
    await setup()

    const { client: recordingClient, requests } = createRecordingClient(
      defineChain({
        ...anvilMainnet.chain,
        fees: { baseFeeMultiplier: () => 1.2 },
      }),
    )

    await prepareTransactionRequest(recordingClient, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      type: 'eip1559',
      value: parseEther('1'),
    })

    expect(requests).toMatchInlineSnapshot(`
      {
        "eth_estimateGas": [],
        "eth_getBlockByNumber": [],
        "eth_getTransactionCount": [],
        "eth_maxPriorityFeePerGas": [],
      }
    `)
  })

  test('behavior: skips the block for legacy fees', async () => {
    await setup()

    const { client: recordingClient, requests } = createRecordingClient()

    const request = await prepareTransactionRequest(recordingClient, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      type: 'legacy',
      value: parseEther('1'),
    })

    const { account: _, ...rest } = request
    expect(rest).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "gasPrice": 11700000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "legacy",
        "value": 1000000000000000000n,
      }
    `)
    expect(requests).toMatchInlineSnapshot(`
      {
        "eth_estimateGas": [],
        "eth_gasPrice": [
          "eth_getTransactionCount",
        ],
        "eth_getTransactionCount": [],
      }
    `)
  })

  test('behavior: fetches the block for legacy fees with chain fee hooks', async () => {
    await setup()

    const { client: recordingClient, requests } = createRecordingClient(
      defineChain({
        ...anvilMainnet.chain,
        fees: { baseFeeMultiplier: () => 1.2 },
      }),
    )

    await prepareTransactionRequest(recordingClient, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      type: 'legacy',
      value: parseEther('1'),
    })

    expect(requests).toMatchInlineSnapshot(`
      {
        "eth_estimateGas": [],
        "eth_gasPrice": [],
        "eth_getBlockByNumber": [],
        "eth_getTransactionCount": [],
      }
    `)
  })

  test('behavior: nonce error takes precedence over concurrent errors', async () => {
    await setup()

    const url = await createRpcProxy(
      anvilMainnet.rpcUrl.http,
      async ({ method }) => {
        if (method === 'eth_getTransactionCount') {
          await wait(100)
          return { error: { code: -32000, message: 'nonce unavailable' } }
        }
        if (method === 'eth_getBlockByNumber')
          return { error: { code: -32000, message: 'block unavailable' } }
        return undefined
      },
    )
    const proxyClient = createClient({
      chain: anvilMainnet.chain,
      transport: http(url, { retryCount: 0 }),
    })
    supportsFillTransaction.set(proxyClient.uid, false)

    const error = await prepareTransactionRequest(proxyClient, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      type: 'eip1559',
      value: parseEther('1'),
    }).catch((error) => error)

    expect(error.details).toMatchInlineSnapshot(`"nonce unavailable"`)
  })
  test('behavior: estimates the priority fee with the type detection block', async () => {
    await setup()

    // A new client has not detected the network's transaction type yet.
    const { client: recordingClient, requests } = createRecordingClient()

    const request = await prepareTransactionRequest(recordingClient, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      value: parseEther('1'),
    })

    const { account: _, ...rest } = request
    expect(rest).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 13000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
    expect(requests).toMatchInlineSnapshot(`
      {
        "eth_estimateGas": [],
        "eth_getBlockByNumber": [
          "eth_getTransactionCount",
        ],
        "eth_getTransactionCount": [],
        "eth_maxPriorityFeePerGas": [
          "eth_getBlockByNumber",
          "eth_getTransactionCount",
        ],
      }
    `)
  })

  test('behavior: estimates the priority fee after the type detection block with chain fee hooks', async () => {
    await setup()

    const { client: recordingClient, requests } = createRecordingClient(
      defineChain({
        ...anvilMainnet.chain,
        fees: { baseFeeMultiplier: () => 1.5 },
      }),
    )

    const { account: _, ...request } = await prepareTransactionRequest(
      recordingClient,
      {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        value: parseEther('1'),
      },
    )

    expect(request).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 16000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
    expect(requests).toMatchInlineSnapshot(`
      {
        "eth_estimateGas": [],
        "eth_getBlockByNumber": [],
        "eth_getTransactionCount": [],
        "eth_maxPriorityFeePerGas": [],
      }
    `)
  })

  test('behavior: discards the concurrent priority fee on legacy networks', async () => {
    await setup()

    const url = await createRpcProxy(
      anvilMainnet.rpcUrl.http,
      async ({ method }) => {
        if (method !== 'eth_getBlockByNumber') return undefined
        const block = await client.request({
          method,
          params: ['latest', false],
        })
        return { result: { ...block, baseFeePerGas: undefined } }
      },
    )
    const proxyClient = createClient({
      chain: anvilMainnet.chain,
      transport: http(url),
    })
    supportsFillTransaction.set(proxyClient.uid, false)

    const request = await prepareTransactionRequest(proxyClient, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      value: parseEther('1'),
    })

    const { account: _, ...rest } = request
    expect(rest).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "gasPrice": 11700000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "legacy",
        "value": 1000000000000000000n,
      }
    `)
  })
})

describe('with `eth_fillTransaction`', () => {
  beforeEach(() => {
    supportsFillTransaction.clear()
  })

  test('default', async () => {
    await setup()

    const transactionRequest = await prepareTransactionRequest(client, {
      parameters: defaultParameters,
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(transactionRequest).toMatchInlineSnapshot(`
      {
        "account": undefined,
        "chainId": 1,
        "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: account', async () => {
    await setup()

    const transaction = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: defaultParameters,
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(transaction).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: account (null)', async () => {
    await setup()

    const client = anvilMainnet.getClient({
      account: privateKeyToAccount(generatePrivateKey()),
    })
    const args = {
      account: null,
      parameters: ['gas'],
      to: targetAccount.address,
      value: parseEther('1'),
    } as const

    const transaction = await prepareTransactionRequest(client, args)

    expect(args).toMatchInlineSnapshot(`
      {
        "account": null,
        "parameters": [
          "gas",
        ],
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "value": 1000000000000000000n,
      }
    `)
    expect(transaction).toMatchInlineSnapshot(`
      {
        "account": null,
        "chainId": 1,
        "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: chain', async () => {
    await setup()

    const transaction = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: defaultParameters,
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(transaction).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: nonce', async () => {
    await setup()

    const transaction = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: defaultParameters,
      to: targetAccount.address,
      nonce: 5,
      value: parseEther('1'),
    })
    expect(transaction).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 5,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: gasPrice', async () => {
    await setup()

    const transaction = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: defaultParameters,
      to: targetAccount.address,
      gasPrice: parseGwei('10'),
      value: parseEther('1'),
    })
    expect(transaction).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "gasPrice": 10000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "legacy",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: gasPrice (on chain w/ block.baseFeePerGas)', async () => {
    await setup()

    const transaction = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: defaultParameters,
      to: targetAccount.address,
      gasPrice: parseGwei('10'),
      value: parseEther('1'),
    })
    expect(transaction).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "gasPrice": 10000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "legacy",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: maxFeePerGas', async () => {
    await setup()

    const transaction = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: defaultParameters,
      to: targetAccount.address,
      maxFeePerGas: parseGwei('100'),
      value: parseEther('1'),
    })
    expect(transaction).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 100000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: maxFeePerGas (under default tip)', async () => {
    await setup()

    await expect(() =>
      prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        parameters: defaultParameters,
        to: targetAccount.address,
        maxFeePerGas: parseGwei('0.1'),
        value: parseEther('1'),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [TipAboveFeeCapError: The provided tip (\`maxPriorityFeePerGas\` = 1 gwei) cannot be higher than the fee cap (\`maxFeePerGas\` = 0.1 gwei).

      Version: viem@x.y.z]
    `)
  })

  test('args: maxFeePerGas (zero, under default tip)', async () => {
    await setup()

    await expect(() =>
      prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        parameters: defaultParameters,
        to: targetAccount.address,
        maxFeePerGas: 0n,
        value: parseEther('1'),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [TipAboveFeeCapError: The provided tip (\`maxPriorityFeePerGas\` = 1 gwei) cannot be higher than the fee cap (\`maxFeePerGas\` = 0 gwei).

      Version: viem@x.y.z]
    `)
  })

  test('args: maxPriorityFeePerGas', async () => {
    await setup()

    const { nonce: _nonce, ...rest } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: defaultParameters,
      to: targetAccount.address,
      maxPriorityFeePerGas: parseGwei('5'),
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 17000000000n,
        "maxPriorityFeePerGas": 5000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: maxPriorityFeePerGas === 0', async () => {
    await setup()

    const { nonce: _nonce, ...rest } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: defaultParameters,
      to: targetAccount.address,
      maxPriorityFeePerGas: 0n,
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 0n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: maxFeePerGas + maxPriorityFeePerGas', async () => {
    await setup()

    const { nonce: _nonce, ...rest } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: defaultParameters,
      to: targetAccount.address,
      maxFeePerGas: parseGwei('10'),
      maxPriorityFeePerGas: parseGwei('5'),
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 10000000000n,
        "maxPriorityFeePerGas": 5000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: gasPrice + maxPriorityFeePerGas', async () => {
    await setup()

    await expect(() =>
      // @ts-expect-error
      prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        parameters: defaultParameters,
        to: targetAccount.address,
        gasPrice: parseGwei('10'),
        maxPriorityFeePerGas: parseGwei('20'),
        type: 'legacy',
        value: parseEther('1'),
      }),
    ).rejects.toThrowErrorMatchingInlineSnapshot(`
      [Eip1559FeesNotSupportedError: Chain does not support EIP-1559 fees.

      Version: viem@x.y.z]
    `)
  })

  test('args: type', async () => {
    await setup()

    const { nonce: _nonce, ...rest } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: defaultParameters,
      to: targetAccount.address,
      type: 'eip1559',
      value: parseEther('1'),
    })
    expect(rest).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
  })

  test('args: type (legacy, eip2930)', async () => {
    await setup()

    // A known legacy estimate, so the result shows where `gasPrice` came from.
    const client_ = createClient({
      chain: {
        ...anvilMainnet.chain,
        fees: {
          async estimateFeesPerGas({ type }) {
            if (type !== 'legacy') return null
            return { gasPrice: parseGwei('42') } as never
          },
        },
      },
      transport: http(),
    })

    const { nonce: _legacyNonce, ...legacy } = await prepareTransactionRequest(
      client_,
      {
        account: sourceAccount.address,
        parameters: defaultParameters,
        to: targetAccount.address,
        type: 'legacy',
        value: parseEther('1'),
      },
    )
    const { nonce: _eip2930Nonce, ...eip2930 } =
      await prepareTransactionRequest(client_, {
        account: sourceAccount.address,
        parameters: defaultParameters,
        to: targetAccount.address,
        type: 'eip2930',
        value: parseEther('1'),
      })

    expect({ legacy, eip2930 }).toMatchInlineSnapshot(`
      {
        "eip2930": {
          "account": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "chainId": 1,
          "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "gas": 21000n,
          "gasPrice": 42000000000n,
          "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
          "type": "eip2930",
          "value": 1000000000000000000n,
        },
        "legacy": {
          "account": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "chainId": 1,
          "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          "gas": 21000n,
          "gasPrice": 42000000000n,
          "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
          "type": "legacy",
          "value": 1000000000000000000n,
        },
      }
    `)
  })

  test('args: fees (chain `estimateFeesPerGas`)', async () => {
    await setup()

    const client_ = createClient({
      chain: {
        ...anvilMainnet.chain,
        fees: {
          async estimateFeesPerGas() {
            return {
              maxFeePerGas: parseGwei('20'),
              maxPriorityFeePerGas: parseGwei('2'),
            }
          },
        },
      },
      transport: http(),
    })
    // `eth_fillTransaction` would fill the fees before the hook runs.
    supportsFillTransaction.set(client_.uid, false)

    const fees = {
      none: {},
      maxFeePerGas: { maxFeePerGas: parseGwei('15') },
      maxPriorityFeePerGas: { maxPriorityFeePerGas: parseGwei('1') },
    }
    const results = Object.fromEntries(
      await Promise.all(
        Object.entries(fees).map(async ([name, fees]) => {
          const { maxFeePerGas, maxPriorityFeePerGas } =
            await prepareTransactionRequest(client_, {
              account: sourceAccount.address,
              parameters: ['fees'],
              to: targetAccount.address,
              type: 'eip1559',
              ...fees,
            })
          return [name, { maxFeePerGas, maxPriorityFeePerGas }]
        }),
      ),
    )

    // Fees set on the request are kept, as they are without the hook.
    expect(results).toMatchInlineSnapshot(`
      {
        "maxFeePerGas": {
          "maxFeePerGas": 15000000000n,
          "maxPriorityFeePerGas": 2000000000n,
        },
        "maxPriorityFeePerGas": {
          "maxFeePerGas": 19000000000n,
          "maxPriorityFeePerGas": 1000000000n,
        },
        "none": {
          "maxFeePerGas": 20000000000n,
          "maxPriorityFeePerGas": 2000000000n,
        },
      }
    `)
  })

  test('args: parameters', async () => {
    await setup()

    const result = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: ['gas'],
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(result).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)

    const result2 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: ['gas', 'fees'],
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(result2).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)

    const result3 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: ['gas', 'fees', 'nonce'],
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(result3).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)

    const result4 = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: ['gas', 'fees', 'nonce', 'type'],
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(result4).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)

    const {
      blobs: _blobs,
      sidecars,
      ...result5
    } = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      blobs: toBlobs({ data: '0x1234' }),
      kzg,
      maxFeePerBlobGas: parseGwei('20'),
      parameters: ['sidecars'],
      to: targetAccount.address,
      value: parseEther('1'),
    })
    expect(
      sidecars.map(({ blob: _blob, ...rest }) => rest),
    ).toMatchInlineSnapshot(`
        [
          {
            "commitment": "0xae5f688fc774ce26be308660c003c9c528a85410ce7f3138e37f424b7a31f61afaff45d74996ac5a5d83d061857b8006",
            "proof": "0xb0bab7126f83bd4ad1ae36a51f64fdef1bd198174c1a355660bf462b98075546960d33101ae778128a7693a2b110d218",
          },
        ]
      `)
    expect(result5).toMatchInlineSnapshot(`
      {
        "account": {
          "address": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          "nonceManager": undefined,
          "publicKey": "0x048318535b54105d4a7aae60c08fc45f9687181b4fdfc625bd1a753fa7397fed753547f11ca8696646f2f3acb08e31016afac23e630c5d11f59f61fef57b0d2aa5",
          "sign": [Function],
          "signAuthorization": [Function],
          "signMessage": [Function],
          "signTransaction": [Function],
          "signTypedData": [Function],
          "source": "privateKey",
          "type": "local",
        },
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "kzg": {
          "blobToKzgCommitment": [Function],
          "computeBlobKzgProof": [Function],
        },
        "maxFeePerBlobGas": 20000000000n,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "value": 1000000000000000000n,
      }
    `)
  })

  describe('behavior: chain.prepareTransactionRequest', () => {
    test('chain override with prepareTransactionRequest', async () => {
      await setup()

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          async prepareTransactionRequest(args) {
            return {
              ...args,
              data: '0xdeadbeef',
            }
          },
        }),
        to: targetAccount.address,
        value: parseEther('1'),
      })
      expect(request.data).toEqual('0xdeadbeef')
    })

    test('chain override modifying gas', async () => {
      await setup()

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          async prepareTransactionRequest(args) {
            return {
              ...args,
              gas: 50000n,
            }
          },
        }),
        parameters: ['fees', 'nonce', 'type'],
        to: targetAccount.address,
        value: parseEther('1'),
      })
      expect(request.gas).toEqual(50000n)
    })

    test('client chain with prepareTransactionRequest', async () => {
      await setup()

      const client_1 = createClient({
        chain: defineChain({
          ...anvilMainnet.chain,
          async prepareTransactionRequest(args) {
            return {
              ...args,
              data: '0xcafebabe',
            }
          },
        }),
        transport: http(),
      })
      const request = await prepareTransactionRequest(client_1, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        to: targetAccount.address,
        value: parseEther('1'),
      })
      expect(request.data).toEqual('0xcafebabe')
    })

    test('runAt: beforeFillTransaction (default)', async () => {
      await setup()

      const phases: string[] = []

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          async prepareTransactionRequest(args, options) {
            phases.push(options?.phase ?? 'beforeFillTransaction')
            return {
              ...args,
              data: '0xdeadbeef',
            }
          },
        }),
        to: targetAccount.address,
        value: parseEther('1'),
      })

      expect(request.data).toEqual('0xdeadbeef')
      expect(phases).toEqual(['beforeFillTransaction'])
    })

    test('runAt: beforeFillParameters', async () => {
      await setup()

      const phases: string[] = []

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          prepareTransactionRequest: [
            async (args, options) => {
              phases.push(options?.phase ?? 'unknown')
              return {
                ...args,
                data: '0xdeadbeef',
              }
            },
            { runAt: ['beforeFillParameters'] },
          ],
        }),
        to: targetAccount.address,
        value: parseEther('1'),
      })

      expect(request.data).toEqual('0xdeadbeef')
      expect(phases).toEqual(['beforeFillParameters'])
    })

    test('runAt: afterFillParameters', async () => {
      await setup()

      const phases: string[] = []

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          prepareTransactionRequest: [
            async (args, options) => {
              phases.push(options?.phase ?? 'unknown')
              return {
                ...args,
                data: '0xdeadbeef',
              }
            },
            { runAt: ['afterFillParameters'] },
          ],
        }),
        to: targetAccount.address,
        value: parseEther('1'),
      })

      expect(request.data).toEqual('0xdeadbeef')
      expect(phases).toEqual(['afterFillParameters'])
    })

    test('runAt: multiple phases', async () => {
      await setup()

      const phases: string[] = []

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          prepareTransactionRequest: [
            async (args, options) => {
              phases.push(options?.phase ?? 'unknown')
              return {
                ...args,
                data:
                  options?.phase === 'beforeFillParameters'
                    ? '0xdead'
                    : '0xbeef',
              }
            },
            { runAt: ['beforeFillParameters', 'afterFillParameters'] },
          ],
        }),
        to: targetAccount.address,
        value: parseEther('1'),
      })

      // Final data should be from the last phase
      expect(request.data).toEqual('0xbeef')
      expect(phases).toEqual(['beforeFillParameters', 'afterFillParameters'])
    })

    test('runAt: can access filled parameters in afterFillParameters', async () => {
      await setup()

      let capturedGas: bigint | undefined

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: defineChain({
          ...anvilMainnet.chain,
          prepareTransactionRequest: [
            async (args, options) => {
              if (options?.phase === 'afterFillParameters') {
                capturedGas = args.gas
              }
              return args
            },
            { runAt: ['afterFillParameters'] },
          ],
        }),
        to: targetAccount.address,
        value: parseEther('1'),
      })

      // Gas should have been filled before afterFillParameters runs
      expect(capturedGas).toBeDefined()
      expect(capturedGas).toEqual(request.gas)
    })
  })

  test('behavior: fetches chainId from RPC when not provided', async () => {
    await setup()

    // Create a client without a chain to force chainId to be fetched from RPC
    const clientWithoutChain = createClient({
      transport: http(anvilMainnet.rpcUrl.http),
    })

    const request = await prepareTransactionRequest(clientWithoutChain, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chain: null,
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // chainId should be fetched from the RPC (mainnet = 1)
    expect(request.chainId).toEqual(1)
  })

  describe('behavior: filled chainId', () => {
    async function createClientWithFilledChainId(
      chain: typeof anvilMainnet.chain | undefined,
    ) {
      const url = await createRpcProxy(
        anvilMainnet.rpcUrl.http,
        async ({ method, params }) => {
          if (method !== 'eth_fillTransaction') return undefined
          const response = await fetch(anvilMainnet.rpcUrl.http, {
            body: JSON.stringify({ id: 0, jsonrpc: '2.0', method, params }),
            headers: { 'Content-Type': 'application/json' },
            method: 'POST',
          })
          const { result } = await response.json()
          return { result: { ...result, tx: { ...result.tx, chainId: '0x2' } } }
        },
      )
      return createClient({ chain, transport: http(url) })
    }

    test('rejects a value that differs from the chain', async () => {
      await setup()
      const client = await createClientWithFilledChainId(anvilMainnet.chain)

      await expect(
        prepareTransactionRequest(client, {
          account: privateKeyToAccount(sourceAccount.privateKey),
          to: targetAccount.address,
          value: parseEther('1'),
        }),
      ).rejects.toThrowErrorMatchingInlineSnapshot(`
        [ChainMismatchError: The current chain of the wallet (id: 2) does not match the target chain for the transaction (id: 1 – Ethereum (Local)).

        Current Chain ID:  2
        Expected Chain ID: 1 – Ethereum (Local)

        Version: viem@x.y.z]
      `)
    })

    test('rejects a value that differs from the chainId argument', async () => {
      await setup()
      const client = await createClientWithFilledChainId(undefined)

      await expect(
        prepareTransactionRequest(client, {
          account: privateKeyToAccount(sourceAccount.privateKey),
          chain: null,
          chainId: 1,
          to: targetAccount.address,
          value: parseEther('1'),
        }),
      ).rejects.toThrowErrorMatchingInlineSnapshot(`
        [ChainMismatchError: The current chain of the wallet (id: 2) does not match the target chain for the transaction (id: 1 – Unknown).

        Current Chain ID:  2
        Expected Chain ID: 1 – Unknown

        Version: viem@x.y.z]
      `)
    })

    test('uses the value without a chain or chainId argument', async () => {
      await setup()
      const client = await createClientWithFilledChainId(undefined)

      const request = await prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        chain: null,
        to: targetAccount.address,
        value: parseEther('1'),
      })

      expect(request.chainId).toMatchInlineSnapshot(`2`)
    })
  })

  test('behavior: keeps requested fees when the node returns a fee payer signature', async () => {
    const url = await createRpcProxy(anvilMainnet.rpcUrl.http, ({ method }) => {
      if (method !== 'eth_fillTransaction') return undefined
      return {
        result: {
          raw: '0x',
          tx: {
            chainId: '0x1',
            feePayerSignature: { r: '0x1', s: '0x1', yParity: '0x0' },
            from: sourceAccount.address,
            gas: '0x989680',
            input: '0x',
            maxFeePerGas: '0x16bcc41e90000',
            maxPriorityFeePerGas: '0x16bcc41e90000',
            nonce: '0x1',
            to: targetAccount.address,
            type: '0x2',
            value: '0x1',
          },
        },
      }
    })
    const client = createClient({
      chain: anvilMainnet.chain,
      transport: http(url),
    })

    const { account: _account, ...request } = await prepareTransactionRequest(
      client,
      {
        account: privateKeyToAccount(sourceAccount.privateKey),
        gas: 21_000n,
        maxFeePerGas: parseGwei('20'),
        maxPriorityFeePerGas: parseGwei('1'),
        to: targetAccount.address,
        value: 1n,
      },
    )

    expect(request).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 20000000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 1,
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1n,
      }
    `)
  })

  test('behavior: nonce manager', async () => {
    await setup()

    const account = privateKeyToAccount(sourceAccount.privateKey, {
      nonceManager,
    })

    const args = {
      account,
      nonceManager: account.nonceManager,
      to: targetAccount.address,
      value: parseEther('1'),
      parameters: defaultParameters,
    } as const

    const request_1 = await prepareTransactionRequest(client, args)
    expect(request_1.nonce).toBe(958)

    const request_2 = await prepareTransactionRequest(client, args)
    expect(request_2.nonce).toBe(959)

    const [request_3, request_4, request_5] = await Promise.all([
      prepareTransactionRequest(client, args),
      prepareTransactionRequest(client, args),
      prepareTransactionRequest(client, args),
    ])

    expect(request_3.nonce).toBe(960)
    expect(request_4.nonce).toBe(961)
    expect(request_5.nonce).toBe(962)
  })

  test('behavior: awaits the nonce manager nonce before `eth_fillTransaction`', async () => {
    await setup()

    const { client: recordingClient, requests } = createRecordingClient()
    supportsFillTransaction.delete(recordingClient.uid)

    const { account: _, ...request } = await prepareTransactionRequest(
      recordingClient,
      {
        account: privateKeyToAccount(sourceAccount.privateKey),
        nonceManager: createNonceManager({ source: jsonRpc() }),
        to: targetAccount.address,
        value: parseEther('1'),
      },
    )

    expect(request).toMatchInlineSnapshot(`
      {
        "chainId": 1,
        "from": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
        "gas": 21000n,
        "maxFeePerGas": 11700000000n,
        "maxPriorityFeePerGas": 1000000000n,
        "nonce": 953,
        "nonceManager": {
          "consume": [Function],
          "get": [Function],
          "increment": [Function],
          "reset": [Function],
        },
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "eip1559",
        "value": 1000000000000000000n,
      }
    `)
    expect(requests).toMatchInlineSnapshot(`
      {
        "eth_fillTransaction": [],
        "eth_getTransactionCount": [],
      }
    `)
  })
})

describe('behavior: attemptFill', () => {
  beforeEach(() => {
    supportsFillTransaction.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('behavior: do not attempt fill when supportsFillTransaction is false', async () => {
    await setup()

    supportsFillTransaction.set(client.uid, false)

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      to: targetAccount.address,
      value: parseEther('1'),
    })

    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: sponsorship bypasses cached unsupported fill state', async () => {
    supportsFillTransaction.set(client.uid, false)

    const fillTransactionSpy = vi
      .spyOn(fillTransaction, 'fillTransaction')
      .mockResolvedValue({
        raw: '0x',
        transaction: {
          chainId: 1,
          feePayerSignature: { r: '0x1', s: '0x2', yParity: 0 },
          gas: 21_000n,
          maxFeePerGas: 2n,
          maxPriorityFeePerGas: 1n,
          nonce: 0,
          type: 'eip1559',
        },
      } as never)

    const request = await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chainId: 1,
      feePayer: true,
      gas: 21_000n,
      maxFeePerGas: 2n,
      maxPriorityFeePerGas: 1n,
      nonce: 0,
      parameters: ['nonce'],
      to: targetAccount.address,
      type: 'eip1559',
    } as never)

    expect(fillTransactionSpy).toHaveBeenCalledOnce()
    expect((request as any).feePayerSignature).toBeDefined()
  })

  test('error: rejects fee-payer-signed nonce mismatch', async () => {
    vi.spyOn(fillTransaction, 'fillTransaction').mockRejectedValueOnce(
      new TransactionExecutionError(
        new FeePayerNonceMismatchError({
          filledNonce: 2,
          requestedNonce: 1,
        }),
        { account: null } as never,
      ),
    )

    await expect(
      prepareTransactionRequest(client, {
        account: privateKeyToAccount(sourceAccount.privateKey),
        feePayer: true,
        nonce: 1,
        parameters: ['nonce'],
        to: targetAccount.address,
      } as never),
    ).rejects.toThrow(
      'The filled transaction nonce does not match the requested nonce.',
    )
  })

  test('behavior: do not attempt fill when all parameters are already provided', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chainId: 1,
      gas: 21000n,
      maxFeePerGas: parseGwei('100'),
      maxPriorityFeePerGas: parseGwei('5'),
      nonce: 5,
      to: targetAccount.address,
      value: parseEther('1'),
    })

    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: do not attempt fill when parameters do not include fees or gas', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: ['nonce', 'chainId', 'type'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: do not attempt fill when chainId is already provided', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      chainId: 1,
      parameters: ['chainId'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction should not be called because chainId is already a number
    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: do not attempt fill when nonce is already provided', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      nonce: 5,
      parameters: ['nonce'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction should not be called because nonce is already a number
    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: do not attempt fill when gasPrice is provided', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      gasPrice: parseGwei('10'),
      parameters: ['fees'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction should not be called because gasPrice is already provided
    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: do not attempt fill when maxFeePerGas and maxPriorityFeePerGas are provided', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      maxFeePerGas: parseGwei('100'),
      maxPriorityFeePerGas: parseGwei('5'),
      parameters: ['fees'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction should not be called because fee params are already provided
    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: attempt fill when maxFeePerGas is provided but maxPriorityFeePerGas is not', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      maxFeePerGas: parseGwei('100'),
      parameters: ['fees'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction should be called because maxPriorityFeePerGas is missing
    expect(fillTransactionSpy).toHaveBeenCalled()
  })

  test('behavior: do not attempt fill when gas is provided', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      gas: 21000n,
      maxFeePerGas: parseGwei('100'),
      maxPriorityFeePerGas: parseGwei('5'),
      parameters: ['gas'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction should not be called because gas is already provided
    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: attempt fill when gas is not provided', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      maxFeePerGas: parseGwei('100'),
      maxPriorityFeePerGas: parseGwei('5'),
      parameters: ['gas'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction should be called because gas needs to be estimated
    expect(fillTransactionSpy).toHaveBeenCalled()
  })

  test('behavior: do not attempt fill when blobs and kzg are provided with blobVersionedHashes parameter', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      blobs: toBlobs({ data: '0x1234' }),
      kzg,
      maxFeePerBlobGas: parseGwei('20'),
      parameters: ['blobVersionedHashes', 'gas'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction should not be called because blobs and kzg are provided with blobVersionedHashes parameter
    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: do not attempt fill when blobs and kzg are provided with sidecars parameter', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      blobs: toBlobs({ data: '0x1234' }),
      kzg,
      gas: 21000n,
      maxFeePerBlobGas: parseGwei('20'),
      parameters: ['gas', 'sidecars'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction should not be called because blobs and kzg are provided with sidecars parameter
    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: do not attempt fill when blobVersionedHashes parameter is set but blobs or kzg are missing', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      maxFeePerGas: parseGwei('100'),
      maxPriorityFeePerGas: parseGwei('5'),
      gas: 21000n,
      parameters: ['blobVersionedHashes', 'fees'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction should not be called because:
    // 1. fees check passes (maxFeePerGas and maxPriorityFeePerGas are provided)
    // 2. blob check returns false (blobs/kzg are missing)
    expect(fillTransactionSpy).not.toHaveBeenCalled()
  })

  test('behavior: attempt fill when only blobVersionedHashes parameter is set without blobs/kzg but gas is missing', async () => {
    await setup()

    const fillTransactionSpy = vi.spyOn(fillTransaction, 'fillTransaction')

    await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      parameters: ['blobVersionedHashes', 'gas'],
      to: targetAccount.address,
      value: parseEther('1'),
    })

    // fillTransaction will be called because 'gas' is in parameters and gas is not provided
    expect(fillTransactionSpy).toHaveBeenCalled()
  })

  test('behavior: ignores relay transaction `calls` and preserves custom capabilities', async () => {
    const userCalls = [{ to: targetAccount.address, data: '0xdeadbeef' }]
    const relayCalls = [
      {
        to: '0x0000000000000000000000000000000000000001',
        data: '0xbadc0de',
      },
    ] as const
    const customCalls = [
      {
        to: '0x20c000000000000000000000b9537d11c60e8b50',
        data: '0x095ea7b3',
        value: '0x0',
      },
      {
        to: '0xdec0000000000000000000000000000000000000',
        data: '0xf0122b75',
        value: '0x0',
      },
    ] as const

    vi.spyOn(fillTransaction, 'fillTransaction').mockResolvedValueOnce({
      transaction: {
        chainId: 1,
        from: sourceAccount.address,
        gas: 408981n,
        maxFeePerGas: parseGwei('20'),
        maxPriorityFeePerGas: 0n,
        nonce: 0,
        type: 'tempo',
        calls: relayCalls,
        feeToken: '0x20c0000000000000000000000000000000000000',
        feePayerSignature: { r: '0x1', s: '0x1', yParity: '0x0' },
      },
      capabilities: {
        custom: {
          calls: customCalls,
        },
      },
    } as never)

    const request = (await prepareTransactionRequest(client, {
      account: privateKeyToAccount(sourceAccount.privateKey),
      calls: userCalls,
      feePayer: true,
      parameters: defaultParameters,
    } as never)) as never as Record<string, unknown>

    expect(request.calls).toEqual(userCalls)
    expect(request.to).toBeUndefined()
    expect(request.data).toBeUndefined()
    expect(request.value).toBeUndefined()
    expect(
      (
        request._capabilities as {
          custom?: { calls?: typeof customCalls }
        }
      ).custom?.calls,
    ).toEqual(customCalls)
  })
})

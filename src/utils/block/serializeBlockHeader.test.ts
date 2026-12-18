import { Instance, Pool } from 'prool'
import {
  createTestClient,
  fromRlp,
  http,
  keccak256,
  publicActions,
  serializeBlockHeader,
} from 'viem'
import { getBlock, mine } from 'viem/actions'
import { afterAll, expect, test } from 'vitest'
import { anvilMainnet } from '~test/anvil.js'
import { foundry } from '../../chains/index.js'

const client = anvilMainnet.getClient()

// The shared harness runs Prague; the block access list hash needs Amsterdam.
const pool = Pool.define({
  instance: Instance.anvil({ hardfork: 'Amsterdam' as never }),
})

afterAll(async () => {
  await pool.destroyAll()
})

test('default', async () => {
  const block = await getBlock(client, {
    blockNumber: anvilMainnet.forkBlockNumber,
  })

  const header = serializeBlockHeader(block)

  expect({
    hash: block.hash,
    header,
    headerHash: keccak256(header),
  }).toMatchInlineSnapshot(`
    {
      "hash": "0xd028bdc00aff985bdf872d6b961110d41a6fe4df5e93aeb6dffe2f38ae0a4f7d",
      "header": "0xf9025aa0019d374731477005b8d3e3236aca44d11ef53fc9eb0ab0c9e11f942636b04b1ba01dcc4de8dec75d7aab85b567b6ccd41ad312451b948a7413f0a142fd40d493479495222290dd7278aa3ddd389cc1e1d165cc4bafe5a0adea44d9167ee7c415601810dbb3f090de70edfdea34632b7e077cefad038af3a05c41008fd93b95aff0a1a453b657539b7e43d67d20c196c87fe59f5f2f1dd214a0230fa17d30bd0ca83606cd4704400735bf05cd09110bc96eeee7dbfbc0f870c9b90100a336825265c0691c36791a28c7814901910c6b230e016020408d80135c1980b01016af2c481b78027612ff562ed6c7821228e23a0ccfea2b689d740905656000544085800d0928884ad6e10a344820e9f508517102f601cc0c081464d844b6993b4dd2a082e3462944ca5a4ab4227e8ce368046230b8974506a20496000f111406a9b5004e25a580a0e9204843b3100e18454253b384b508362280d101b634a12f62148431086a90625f16a482818f0841bac44db90101000f39c532160c7460d012000688201ea0013a33920e7b384728250356c52700955c3e2bc20891e2c62572a843e142470000051461200009428f79b8428b08a4c04b899412204954a580840153b747840224c7ad83d83b578467fc55db8f6265617665726275696c642e6f7267a033fd71ca8e38da7aa264c9b9252b7d2864484826eeeae67c2aaf3ab0a756f1338800000000000000008425e3b018a096c5c22e9b58cb7141b2aecf4250fc84b0486a00a78353cdcfc9d42c214b2127830c000083180000a0a7b4e889e408381f1860000a708b6e5fd42ccd9de7fb1cb442a8e91ecb9e6f6c",
      "headerHash": "0xd028bdc00aff985bdf872d6b961110d41a6fe4df5e93aeb6dffe2f38ae0a4f7d",
    }
  `)
})

test('behavior: hardforks', async () => {
  const blockNumbers = {
    frontier: 0n,
    homestead: 1_150_000n,
    london: 12_965_000n,
    paris: 15_537_394n,
    shanghai: 17_034_870n,
    cancun: anvilMainnet.forkBlockNumber,
  }
  const blocks = await Promise.all(
    Object.entries(blockNumbers).map(
      async ([hardfork, blockNumber]) =>
        [hardfork, await getBlock(client, { blockNumber })] as const,
    ),
  )
  await mine(client, { blocks: 1 })
  blocks.push(['prague', await getBlock(client)])
  const amsterdam = createTestClient({
    chain: foundry,
    mode: 'anvil',
    transport: http((await pool.start(1)).url),
  }).extend(publicActions)
  await amsterdam.mine({ blocks: 1 })
  blocks.push(['amsterdam', await amsterdam.getBlock()])

  const headers = Object.fromEntries(
    blocks.map(([hardfork, block]) => {
      const header = serializeBlockHeader(block)
      return [
        hardfork,
        {
          fields: fromRlp(header).length,
          matchesHash: keccak256(header) === block.hash,
        },
      ]
    }),
  )

  expect(headers).toMatchInlineSnapshot(`
    {
      "amsterdam": {
        "fields": 22,
        "matchesHash": true,
      },
      "cancun": {
        "fields": 20,
        "matchesHash": true,
      },
      "frontier": {
        "fields": 15,
        "matchesHash": true,
      },
      "homestead": {
        "fields": 15,
        "matchesHash": true,
      },
      "london": {
        "fields": 16,
        "matchesHash": true,
      },
      "paris": {
        "fields": 16,
        "matchesHash": true,
      },
      "prague": {
        "fields": 21,
        "matchesHash": true,
      },
      "shanghai": {
        "fields": 17,
        "matchesHash": true,
      },
    }
  `)
})

test('behavior: slot number', () => {
  // A Hoodi Amsterdam block: Anvil does not produce `slotNumber`.
  const header = serializeBlockHeader({
    baseFeePerGas: 888462154n,
    blobGasUsed: 1310720n,
    blockAccessListHash:
      '0xe562907b892f0b9c55f6b442611a0457627ce18900f41663cdbcd272d08e17a7',
    difficulty: 0n,
    excessBlobGas: 208936741n,
    extraData: '0x726275696c6465722e6d6967616c6162732e65746820f09f909c',
    gasLimit: 200000000n,
    gasUsed: 199792360n,
    logsBloom:
      '0x00000200000000000000000000000000000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000800000000000000000000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000',
    miner: '0xc4e4d47058471b307105451671afc559111ae204',
    mixHash:
      '0x60aac99fa9781d6d7f94ded9a3164bf893d8b35a4642e94543b045ced8d21c1e',
    nonce: '0x0000000000000000',
    number: 4238381n,
    parentBeaconBlockRoot:
      '0x9f18ddf03acd25ba771ffff4aedce02c31282d12c6bd3652195969b24455fd22',
    parentHash:
      '0x2f98d6cb7c310d962f80707422834a47c0db1a821228c60684ed4b6c9d2f1ad1',
    receiptsRoot:
      '0x56102fab70e5033d2792c5824f8c608dd6323d007609da58c9fd13da84f18d5b',
    requestsHash:
      '0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    sha3Uncles:
      '0x1dcc4de8dec75d7aab85b567b6ccd41ad312451b948a7413f0a142fd40d49347',
    slotNumber: 4616134n,
    stateRoot:
      '0x3b6310b12c54de8e23d1d91f7bb8f6b09ccfb79c4b7fdb20fce44dba59ac7c08',
    timestamp: 1797607008n,
    transactionsRoot:
      '0x942c597da9d69f01bfbefa403b3e9e583e49b856564a605897e8928ce6feaa9a',
    withdrawalsRoot:
      '0x90e609f353027f02d92bf1460cf5c372ff0db549e85aa772add038e61d37b689',
  })

  expect({
    fields: fromRlp(header).length,
    hash: keccak256(header),
  }).toMatchInlineSnapshot(`
    {
      "fields": 23,
      "hash": "0xd138c44d68bb0196e1537715845ffd49af6e4ca2a9a4dcfb02ce2f113cb49f9c",
    }
  `)
})

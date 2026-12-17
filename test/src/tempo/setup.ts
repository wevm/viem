import { setTimeout } from 'node:timers/promises'
import { SlhDsaShake128s } from 'ox/wasm'
import { afterAll, beforeAll } from 'vitest'
import { setErrorConfig } from '../../../src/errors/base.js'
import { faucet } from '../../../src/tempo/actions/index.js'
import { Actions } from '../../../src/tempo/index.js'
import { accounts, addresses, getClient, nodeEnv } from './config.js'
import * as Prool from './prool.js'

const client = getClient()

beforeAll(async () => {
  setErrorConfig({ version: 'viem@x.y.z' })
  // The WASM engine signs SLH-DSA about 20x faster than the default and
  // produces the same deterministic signatures.
  await SlhDsaShake128s.install()

  if (nodeEnv === 'localnet') {
    await Prool.setup(client)
    return
  }

  await faucet.fundSync(client, {
    account: accounts[0].address,
  })
  // TODO: remove once testnet load balancing is fixed.
  await setTimeout(2000)

  if (nodeEnv === 'mainnet') {
    await Actions.fee.setUserTokenSync(client, {
      account: accounts[0],
      token: addresses.DONOTUSE,
    })
    return
  }
})

afterAll(async () => {
  if (nodeEnv !== 'localnet') return
  await Prool.zone1.stop()
  await fetch(`${Prool.rpcUrl}/stop`)
})

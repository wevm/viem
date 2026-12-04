import { fileURLToPath } from 'node:url'
import { Server } from 'prool'
import * as TestContainers from 'prool/testcontainers'
import { GenericContainer, Wait } from 'testcontainers'

export const image = 'ethpandaops/reth:bogota-devnet-2-9886f25'
export const revision = '9886f25201af45c6cc157952a7853592acb0f8bc'

export const port = Number(import.meta.env.VITE_FRAMES_PORT ?? 10545)
export const rpcUrl = `http://localhost:${port}/${Number(import.meta.env.VITEST_POOL_ID ?? 1)}`

export function createServer() {
  return Server.create({
    instance: TestContainers.Instance.testcontainer({
      container: () =>
        new GenericContainer(image)
          .withCopyFilesToContainer([
            {
              source: fileURLToPath(
                new URL('./chainspec.json', import.meta.url),
              ),
              target: '/tmp/frames.json',
            },
          ])
          .withCommand([
            'node',
            '--chain',
            '/tmp/frames.json',
            '--dev',
            '--http',
            '--http.addr',
            '0.0.0.0',
            '--http.api',
            'eth,net,web3',
            '--ipcdisable',
            // The leanSPHINCS test verifier spends ~1.4M gas, above the public mempool's 100,000.
            '--txpool.max-verify-gas',
            '2000000',
          ])
          .withLogConsumer((stream) => {
            if (import.meta.env.VITE_FRAMES_LOG)
              stream.on('data', (data) => console.log(data.toString()))
          })
          .withStartupTimeout(120_000)
          .withWaitStrategy(Wait.forLogMessage('RPC HTTP server started')),
      endpoints: { default: { port: 8545, protocol: 'http' } },
      name: 'reth-frames',
    }),
    port,
  })
}

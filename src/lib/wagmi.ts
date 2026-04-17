import { createConfig, http, injected } from 'wagmi'
import { sepolia } from 'viem/chains'
const sepoliaRpc =
  typeof process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL === 'string' &&
  process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL.length > 0
    ? process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL
    : undefined
export const wagmiConfig = createConfig({
  chains: [sepolia],
  connectors: [injected()],
  transports: {
    [sepolia.id]: http(sepoliaRpc ? sepoliaRpc : undefined),
  },
  ssr: true,
})

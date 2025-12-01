export * from "./gen/types.gen.js"
export { type Config as ContexEngineClientConfig, ContexEngineClient }

import { createClient } from "./gen/client/client.gen.js"
import { type Config } from "./gen/client/types.gen.js"
import { ContexEngineClient } from "./gen/sdk.gen.js"

export function createContexEngineClient(config?: Config & { directory?: string }) {
  if (!config?.fetch) {
    config = {
      ...config,
      fetch: (req) => {
        // @ts-ignore
        req.timeout = false
        return fetch(req)
      },
    }
  }

  if (config?.directory) {
    config.headers = {
      ...config.headers,
      "x-ContexEngine-directory": config.directory,
    }
  }

  const client = createClient(config)
  return new ContexEngineClient({ client })
}

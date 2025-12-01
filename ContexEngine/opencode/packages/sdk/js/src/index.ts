export * from "./client.js"
export * from "./server.js"

import { createContexEngineClient } from "./client.js"
import { createContexEngineServer } from "./server.js"
import type { ServerOptions } from "./server.js"

export async function createContexEngine(options?: ServerOptions) {
  const server = await createContexEngineServer({
    ...options,
  })

  const client = createContexEngineClient({
    baseUrl: server.url,
  })

  return {
    client,
    server,
  }
}

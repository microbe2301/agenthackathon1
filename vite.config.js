import { defineConfig, loadEnv } from 'vite'
import { readFileSync, existsSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { voiceApi } from './server/token.js'
import { memoryApi } from './server/memory.js'

export default defineConfig(({mode}) => {
  const keys = existsSync('keys.txt') ? parseEnv(readFileSync('keys.txt','utf8')) : {}
  const env = {...keys,...loadEnv(mode, process.cwd(), ''), ...process.env}
  const api = voiceApi(env)
  const memory = memoryApi(env)
  function install(server) {
    server.middlewares.use(api)
    server.middlewares.use(memory)
  }
  return {
    server: {fs:{deny:['.env','.env.*','**/keys.txt','*.{crt,pem}','**/.git/**','**/.venv/**']}},
    plugins:[{name:'garden-voice', configureServer:install, configurePreviewServer:install}]
  }
})

import { defineConfig, loadEnv } from 'vite'
import { readFileSync, existsSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { voiceApi } from './server/token.js'

export default defineConfig(({mode}) => {
  const keys = existsSync('keys.txt') ? parseEnv(readFileSync('keys.txt','utf8')) : {}
  const api = voiceApi({...keys,...loadEnv(mode, process.cwd(), ''), ...process.env})
  function install(server) {
    server.middlewares.use(api)
  }
  return {
    server: {fs:{deny:['.env','.env.*','**/keys.txt','*.{crt,pem}','**/.git/**','**/.venv/**']}},
    plugins:[{name:'garden-voice', configureServer:install, configurePreviewServer:install}]
  }
})

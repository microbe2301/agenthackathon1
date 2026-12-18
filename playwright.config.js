import {defineConfig} from '@playwright/test'
import {existsSync} from 'node:fs'

export default defineConfig({
  testDir:'e2e',
  use:{
    baseURL:'http://127.0.0.1:5182',
    launchOptions:existsSync('/usr/bin/chromium')?{executablePath:'/usr/bin/chromium'}:{}
  },
  webServer:{
    command:'npm run dev -- --host 127.0.0.1 --port 5182 --strictPort',
    url:'http://127.0.0.1:5182',
    env:{MAZED_API_KEY:'',LIVEKIT_API_SECRET:'',LIVEKIT_API_KEY:'',LIVEKIT_URL:''}
  }
})

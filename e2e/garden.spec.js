import { test, expect } from '@playwright/test'

const moment = 'Today someone told me they loved that Resoma connects emotions to what’s happening in the body. She said she would use it herself.'
const concern = 'I’m questioning Resoma again. Maybe it’s a stupid idea.'
const button = (p,name) => p.getByRole('button',{name,exact:true})
async function send(p,message){
  await p.getByLabel('Message',{exact:true}).fill(message)
  await button(p,'Send').click()
}

test('decline, save, reload, jump, inspect evidence, decline and accept recall',async({page:p})=>{
  await p.goto('/')
  const talk = button(p,'Talk to Resoma')
  await talk.click()
  await send(p,moment)
  await expect(p.locator('.plant')).toHaveCount(5)
  await button(p,'No, thanks').click()
  await expect(p.getByText('I won’t save it.',{exact:false})).toBeVisible()
  await send(p,moment)
  await button(p,'Yes, save it').click()
  await expect(p.locator('.highlighted')).toHaveText('Feedback on Resoma')
  await p.reload()
  await button(p,'Feedback on Resoma').click()
  await expect(p.locator('blockquote')).toHaveText(moment)
  await button(p,'Close').click()
  await button(p,'Jump to another demo day').click()
  await p.locator('.context').click()
  await expect(p.getByText('Group project',{exact:false})).toBeVisible()
  await button(p,'Close').click()
  await talk.click()
  await send(p,concern)
  await expect(p.getByText(/2 earlier days .*May 6, May 12/)).toBeVisible()
  await button(p,'No, thanks').click()
  await expect(p.locator('.highlighted')).toHaveCount(0)
  await send(p,concern)
  await button(p,'Revisit memory').click()
  await expect(p.locator('blockquote')).toHaveText(moment)
  await button(p,'Close').click()
  await expect(p.locator('.highlighted')).toHaveText('Feedback on Resoma')
})

test('photo, edit, search and permanent delete on a phone',async({page:p})=>{
  await p.setViewportSize({width:360,height:800})
  await p.goto('/')
  await button(p,'Chativity earrings').click()
  await expect(p.locator('blockquote')).toHaveText('Someone complimented my Chativity earrings. We discovered something we had in common on our phones and took a photo together.')
  await p.locator('input[type=file]').setInputFiles('public/flower-0.webp')
  await expect(p.locator('.memory-photo img')).toBeVisible()
  await button(p,'Edit memory').click()
  await p.getByLabel('Title',{exact:true}).fill('My earrings')
  await p.getByLabel('In your words').fill('We took a photo together.')
  await button(p,'Save changes').click()
  await expect(p.locator('blockquote')).toHaveText('We took a photo together.')
  await p.reload()
  await expect(p.locator('.portrait')).toBeVisible()
  await button(p,'Memories').click()
  await p.getByLabel('Search memories').fill('earrings')
  await p.getByText('My earrings').click()
  await expect(p.locator('.memory-photo img')).toBeVisible()
  await button(p,'Delete').click()
  await button(p,'Delete memory').click()
  await expect(p.getByText('No matches found.')).toBeVisible()
  await p.reload()
  await expect(p.locator('.plant')).toHaveCount(4)
  expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBe(360)
})

test('simulated final speech needs a separate yes, including after a duplicate event', async({page:p})=>{
  await p.addInitScript(()=>{
    window.SpeechRecognition=class {
      start(){window.hear=text=>{
        const event={results:[{0:{transcript:text},isFinal:true}]}
        this.onresult(event)
        this.onresult(event)
      }}
      abort(){}
    }
  })
  await p.goto('/')
  await button(p,'Talk to Resoma').click()
  await button(p,'Start microphone').click()
  await p.evaluate(text=>window.hear(text),moment)
  await expect(button(p,'Yes, save it')).toBeVisible()
  await expect(p.locator('.highlighted')).toHaveCount(0)
  await button(p,'Start microphone').click()
  await p.evaluate(()=>window.hear('Yes.'))
  await expect(p.locator('.highlighted')).toHaveText('Feedback on Resoma')
  await button(p,'Memories').click()
  await expect(p.locator('.library button')).toHaveCount(6)
})

async function mockVoice(p) {
  await p.route('**/api/voice',route=>{
    const request = route.request()
    if (request.method()==='GET') return route.fulfill({json:{configured:true}})
    expect(request.headers()['x-garden']).toBe('voice')
    return route.fulfill({json:{url:'wss://test.invalid',token:'test-only'}})
  })
  await p.route('**/livekit-client.js*',route=>route.fulfill({
    contentType:'text/javascript',
    body:`
      export const setLogLevel=()=>{}
      export const RoomEvent={ParticipantConnected:'join', TrackSubscribed:'audio'}
      export const Track={Kind:{Audio:'audio'}}
      export class Room {
        remoteParticipants = new Map()
        localParticipant = {setMicrophoneEnabled:async()=>{window.mic=true}}
        handlers = new Map()
        on(event, handler){this.handlers.set(event, handler)}
        registerRpcMethod(name,fn) {
          window.callAgent=(text)=>fn({callerIdentity:'worker',payload:JSON.stringify({text})})
        }
        async connect(){
          if(window.slowVoice) await new Promise(()=>{})
          const worker={identity:'worker',isAgent:true,attributes:{}}
          window.joinWorker=()=>{
            this.remoteParticipants.set(worker.identity,worker)
            this.handlers.get('join')(worker)
          }
          window.playWorker=()=>{
            const audio={play:async()=>{},remove(){}}
            this.handlers.get('audio')({kind:'audio',attach:()=>audio}, {}, worker)
          }
          if (!window.delayedAgent) this.remoteParticipants.set(worker.identity,worker)
        }
        async disconnect(){window.mic=false}
      }
    `
  }))
}

test('a stalled LiveKit call returns to typing', async({page:p})=>{
  await mockVoice(p)
  await p.addInitScript(()=>{ window.slowVoice = true })
  await p.clock.install()
  await p.goto('/')
  await button(p,'Talk to Resoma').click()
  await button(p,'Call with Mazed').click()
  await expect(p.getByText('Connecting to LiveKit…')).toBeVisible()
  await expect(button(p,'Cancel and type instead')).toBeVisible()
  await p.clock.fastForward(10_000)
  await expect(p.getByText(/could not establish the audio connection/)).toBeVisible()
  await expect(p.getByRole('textbox',{name:'Message'})).toBeVisible()
})

test('a late voice agent can join after 50 seconds and start playback', async({page:p})=>{
  await mockVoice(p)
  await p.addInitScript(()=>{ window.delayedAgent = true })
  await p.clock.install()
  await p.goto('/')
  await button(p,'Talk to Resoma').click()
  await button(p,'Call with Mazed').click()
  const status = p.getByRole('dialog').getByRole('status')
  await expect(status).toContainText('Room connected. Waiting for the voice agent')
  await p.clock.fastForward(50_000)
  await p.evaluate(()=>window.joinWorker())
  await expect(status).toHaveText('Voice agent connected. Waiting for audio…')
  await p.clock.fastForward(55_000)
  await p.evaluate(()=>window.playWorker())
  await expect(status).toHaveText('Live with Mazed')
  await p.clock.fastForward(30_000)
  await button(p,'End call').click()
  await expect(button(p,'Call with Mazed')).toBeVisible()
})

test('an agent already in the room has up to two minutes to provide audio', async({page:p})=>{
  await mockVoice(p)
  await p.clock.install()
  await p.goto('/')
  await button(p,'Talk to Resoma').click()
  await button(p,'Call with Mazed').click()
  await expect(p.getByText('Voice agent connected. Waiting for audio…')).toBeVisible()
  await p.clock.fastForward(119_000)
  await expect(button(p,'Cancel and type instead')).toBeVisible()
  await p.clock.fastForward(1_000)
  await expect(p.getByText(/Voice startup timed out/)).toBeVisible()
  await expect(p.getByRole('textbox',{name:'Message'})).toBeVisible()
})

test('simulated LiveKit room forwards turns, requires a tap and tears down the call', async({page:p})=>{
  await mockVoice(p)
  await p.goto('/')
  await button(p,'Talk to Resoma').click()
  await button(p,'Call with Mazed').click()
  await p.waitForFunction(()=>window.mic)
  await p.evaluate(()=>window.playWorker())
  await expect(button(p,'End call')).toBeVisible()
  expect(await p.evaluate(t=>window.callAgent(t),moment)).toContain('save it')
  expect(await p.evaluate(()=>window.callAgent('yes'))).toContain('tap')
  await expect(p.locator('.highlighted')).toHaveCount(0)
  await button(p,'Yes, save it').click()
  await expect(p.locator('.highlighted')).toHaveText('Feedback on Resoma')
  await p.waitForFunction(()=>window.mic===false)
})

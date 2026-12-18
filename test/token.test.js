import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {TokenVerifier} from 'livekit-server-sdk'
import {issueSession} from '../server/token.js'

test('signed one-room grants dispatch percept-test and allow only microphone tracks',async()=>{
  const config={LIVEKIT_API_KEY:'test',LIVEKIT_API_SECRET:randomBytes(32).toString('hex'),LIVEKIT_URL:'wss://example.test'}
  const verify = new TokenVerifier(config.LIVEKIT_API_KEY,config.LIVEKIT_API_SECRET)
  const session=await issueSession(config)
  assert.deepEqual(Object.keys(session),['url','token'])
  const claims=await verify.verify(session.token)
  const second=await verify.verify((await issueSession(config)).token)
  assert.notEqual(claims.video.room,second.video.room)
  assert.equal(claims.video.roomJoin,true)
  assert.deepEqual(claims.video.canPublishSources,['microphone'])
  assert.equal(claims.roomConfig.agents[0].agentName,'percept-test')
  assert.ok(claims.exp-claims.nbf<=301)
})

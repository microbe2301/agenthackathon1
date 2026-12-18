import { randomUUID } from 'node:crypto'
import { AccessToken, TrackSource, RoomAgentDispatch, RoomConfiguration } from 'livekit-server-sdk'

export async function issueSession(env, call = '') {
  const {LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_URL} = env
  const room = 'garden-' + randomUUID()
  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: 'visitor-' + randomUUID(), ttl: '5m',
    // Tells the voice worker why this call started (e.g. the evening check-in).
    attributes: call ? { 'resoma.call': call } : undefined,
  })
  token.addGrant({room, roomJoin:true, canSubscribe:true, canPublish:true,
    canPublishData:true, canPublishSources:[TrackSource.MICROPHONE]})
  token.roomConfig = new RoomConfiguration({
    agents:[new RoomAgentDispatch({agentName:'percept-test'})]
  })
  return {url: LIVEKIT_URL, token: await token.toJwt()}
}

// Private demo only. Never expose this unauthenticated issuer on the public web.
export function voiceApi(env) {
  const configured = Boolean(env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET &&
    env.MAZED_API_KEY && /^wss:\/\/[\w.-]+(:\d+)?\/?$/.test(env.LIVEKIT_URL))
  return async (req,res,next) => {
    const url = new URL(req.url, 'http://local')
    if (url.pathname !== '/api/voice') return next()
    const call = url.searchParams.get('call') === 'evening' ? 'evening' : ''
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json')
    if (req.method === 'GET') return res.end(JSON.stringify({configured}))
    if (!configured || req.method !== 'POST' || req.headers['x-garden'] !== 'voice' ||
        req.headers['sec-fetch-site'] !== 'same-origin') {
      res.writeHead(403)
      return res.end('{}')
    }
    try {
      res.end(JSON.stringify(await issueSession(env, call)))
    } catch {
      res.writeHead(503)
      res.end('{}')
    }
  }
}

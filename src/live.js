import { Room, RoomEvent, Track, setLogLevel } from 'livekit-client'

const AGENT_READY_TIMEOUT_MS = 120_000
const networkError = 'LiveKit could not establish the audio connection. You can try another network or continue by typing.'
const isVoiceAgent = participant =>
  participant.isAgent && !participant.attributes?.['lk.publish_on_behalf']

// One room per conversation. Don't resume a disconnected Percept session.
// handlers: briefing() -> string, action(obj) -> Promise<string>,
//           transcript({id, user, text, final}), ready({notify}).
export async function joinVoice(signal, handlers, status, kind = '') {
  setLogLevel('silent')
  status('Getting the call ready…')
  const response = await fetch('/api/voice' + (kind ? '?call=' + encodeURIComponent(kind) : ''), {
    method:'POST', headers:{'X-Garden':'voice'},
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)])
  })
  if (!response.ok) throw new Error('Voice is unavailable')
  const {url,token} = await response.json()
  signal.throwIfAborted()
  const room = new Room({reconnectPolicy:{nextRetryDelayInMs: () => null}})
  let ended = false
  let timer
  const audioElements = new Set()
  let connected = false
  let microphoneReady = false
  let playbackReady = false
  function updateAgentStatus() {
    if (ended || !microphoneReady) return
    if (playbackReady) {
      clearTimeout(timer)
      status('Live with Mazed')
      greetIfEvening()
    } else if (Array.from(room.remoteParticipants.values()).some(isVoiceAgent)) {
      status('Voice agent connected. Waiting for audio…')
    } else {
      status('Room connected. Waiting for the voice agent… The first call can take up to a minute.')
    }
  }
  function deadline(message, milliseconds) {
    clearTimeout(timer)
    timer = setTimeout(() => end(message), milliseconds)
  }
  function end(message) {
    if (ended) return
    ended = true
    clearTimeout(timer)
    if (!signal.aborted) status(message, true)
    for (const audio of audioElements) audio.remove()
    audioElements.clear()
    void room.disconnect()
  }
  signal.addEventListener('abort', () => end(''), {once:true})
  const fromAgent = identity => !ended && room.remoteParticipants.get(identity)?.isAgent
  room.registerRpcMethod('resoma.context', async ({callerIdentity}) => {
    if (!fromAgent(callerIdentity)) throw new Error('Invalid participant')
    return JSON.stringify({briefing: handlers.briefing().slice(0, 12000)})
  })
  room.registerRpcMethod('resoma.action', async ({callerIdentity, payload}) => {
    if (!fromAgent(callerIdentity)) throw new Error('Invalid participant')
    return String(await handlers.action(JSON.parse(payload))).slice(0, 2000)
  })
  // Live transcript of what is actually said (agent speech and the user's words).
  room.registerTextStreamHandler('lk.transcription', async (reader) => {
    const attrs = reader.info.attributes ?? {}
    const id = attrs['lk.segment_id'] || reader.info.id
    const localTracks = [...room.localParticipant.trackPublications.keys()]
    const user = localTracks.includes(attrs['lk.transcribed_track_id'])
    let text = ''
    for await (const chunk of reader) {
      text += chunk
      if (!ended) handlers.transcript({id, user, text, final: false})
    }
    if (!ended) handlers.transcript({id, user, text, final: true})
  })
  async function tellAgent(message) {
    const agent = [...room.remoteParticipants.values()].find(isVoiceAgent)
    if (!agent || ended) return
    try {
      await room.localParticipant.performRpc({destinationIdentity: agent.identity, method: 'resoma.event', payload: JSON.stringify(message)})
    } catch { /* the conversation continues without the nudge */ }
  }
  handlers.ready?.({ notify: event => tellAgent({event}) })
  // Evening check-in: once Resoma's audio is actually playing, ask it to speak first.
  let greeted = false
  function greetIfEvening() {
    if (kind !== 'evening' || greeted) return
    greeted = true
    setTimeout(() => tellAgent({kind: 'evening_answered'}), 400)
  }
  room.on(RoomEvent.ParticipantConnected, updateAgentStatus)
  room.on(RoomEvent.TrackSubscribed,(track, publication, participant) => {
    if (ended || track.kind !== Track.Kind.Audio || !isVoiceAgent(participant)) return
    const audio = track.attach()
    audioElements.add(audio)
    audio.play().then(() => {
      playbackReady = true
      updateAgentStatus()
    }).catch(() => end('Playback blocked. Check browser audio permissions, or type below.'))
  })
  room.on(RoomEvent.TrackUnsubscribed, track => {
    for (const element of track.detach()) {
      audioElements.delete(element)
      element.remove()
    }
  })
  room.on(RoomEvent.Disconnected, () => end(connected
    ? 'Session ended. Start a new call or type below.'
    : networkError))
  room.on(RoomEvent.ParticipantDisconnected, p => {
    if (p.isAgent || p.identity === 'Percept-1') end('Voice agent left. Start a new call or type below.')
  })
  try {
    status('Connecting to LiveKit…')
    deadline(networkError, 30000)
    await room.connect(url,token, {peerConnectionTimeout: 25000})
    if (ended) return void room.disconnect()
    connected = true
    status('Waiting for microphone access…')
    deadline('Microphone access timed out. Check browser permissions, or type below.', 15000)
    await room.localParticipant.setMicrophoneEnabled(true)
    if (ended) return void room.disconnect()
    microphoneReady = true
    // One deadline covers both worker startup and audio, even if the agent joins late.
    deadline('Voice startup timed out. Check that the Python agent is running, or type below.', AGENT_READY_TIMEOUT_MS)
    updateAgentStatus()
  } catch {
    end(connected
      ? 'Could not access the microphone. Check browser permissions, or type below.'
      : networkError)
  }
}

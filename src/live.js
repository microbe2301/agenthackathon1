import { Room, RoomEvent, Track, setLogLevel } from 'livekit-client'

const AGENT_READY_TIMEOUT_MS = 120_000
const networkError = 'LiveKit could not establish the audio connection. You can try another network or continue by typing.'
const isVoiceAgent = participant =>
  participant.isAgent && !participant.attributes?.['lk.publish_on_behalf']

// One room per conversation. Don't resume a disconnected Percept session.
export async function joinVoice(signal, reflect, status) {
  setLogLevel('silent')
  status('Getting the call ready…')
  const response = await fetch('/api/voice', {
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
  room.registerRpcMethod('resoma.reflect', async ({callerIdentity,payload}) => {
    if (ended || !room.remoteParticipants.get(callerIdentity)?.isAgent) {
      throw new Error('Invalid participant')
    }
    const {text} = JSON.parse(payload)
    if (typeof text !== 'string' || !text.trim() || text.length > 3000) return 'Please repeat that more briefly.'
    return (await reflect(text)).slice(0,3000)
  })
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
    deadline(networkError, 10000)
    await room.connect(url,token, {peerConnectionTimeout: 9000})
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

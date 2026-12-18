import React, {useEffect, useRef, useState} from 'react'
import {Mic, Phone, PhoneOff, Send, Square, Volume2, VolumeX} from 'lucide-react'
import {reply} from './logic'
import {useVoice} from './useVoice'

export default function Talk({memories, context, onSave, onRecall}) {
  const [input, setInput] = useState('')
  const [lines, setLines] = useState([])
  const [actions, setActions] = useState([])
  const [configured, setConfigured] = useState(false)
  const [call, setCall] = useState('')
  const [sound, setSound] = useState(true)
  const pending = useRef(null)
  const busy = useRef(false)
  const thread = useRef(null)
  const session = useRef(null)
  const voice = useVoice(text => send(text,'speech'))
  const active = Boolean(session.current)
  useEffect(() => {
    fetch('/api/voice').then(r=>r.json()).then(data=>setConfigured(data.configured)).catch(()=>{})
    return () => session.current?.abort()
  },[])
  useEffect(() => { thread.current.scrollTop = thread.current.scrollHeight }, [lines])

  function endCall(message = '') {
    session.current?.abort()
    session.current = null
    setCall(message)
  }
  async function connect() {
    voice.cancel()
    const controller = new AbortController()
    session.current = controller
    setCall('Connecting…')
    try {
      const {joinVoice} = await import('./live')
      await joinVoice(controller.signal, sendLive, (message, ended) => {
        if (ended) endCall(message)
        else setCall(message)
      })
    } catch {
      if (!controller.signal.aborted) endCall('Unable to start a session. You can still type.')
    }
    function sendLive(text) {
      return send(text,'agent')
    }
  }

  async function send(raw,via='local') {
    const text = raw.trim()
    if (!text || busy.current) return 'Please wait a moment.'
    busy.current = true
    if (via !== 'agent') {
      voice.cancel()
      setInput('')
    }
    let result = reply(text, memories, context, pending.current)
    // An LLM tool call alone cannot authenticate a user's confirmation.
    if (via === 'agent' && (result.saveText || result.openId)) {
      result = {
        message:'Please tap the confirmation in the garden to continue.',
        actions:[result.saveText ? 'Yes, save it' : 'Revisit memory','No, thanks'],
        pending: pending.current
      }
    }
    try {
      if (result.saveText) {
        await onSave(result.saveText)
        return result.message
      }
      if (result.openId) {
        onRecall(result.openId)
        return result.message
      }
    } catch {
      result = {message:'I couldn’t save this memory. Check your browser storage and try again.',
        actions:['Yes, save it','No, thanks'],pending:pending.current}
    } finally {
      busy.current = false
    }
    pending.current = result.pending
    setLines(old => [...old,{user:true,text},{text:result.message}])
    setActions(result.actions)
    if (via === 'speech' && sound && voice.canSpeak) voice.speak(result.message)
    return result.message
  }

  const example = context.sleepHours < context.baseline
    ? 'I’m questioning Resoma again. Maybe it’s a stupid idea.'
    : 'Today someone told me they loved that Resoma connects emotions to what’s happening in the body. She said she would use it herself.'
  return <section className="talk">
    <h2 id="dialog-title"><img src="/bloom.svg" alt="" />Talk to Resoma</h2>
    <div className="mode">{configured ? 'Mazed Percept-1 · English' : 'Browser voice · English · Scripted demo'}</div>
    <div className="thread" ref={thread} role="log">
      <p>I'm here to listen. What’s on your mind?</p>
      {!lines.length && <button className="example" onClick={()=>setInput(example)} disabled={active}>
        <small>Try a demo prompt</small>“{example}”
      </button>}
      {lines.map((l,i)=><p key={i} className={l.user?'user':''}>{l.text}</p>)}
      <div className="actions">{actions.map(a=><button key={a} onClick={()=>send(a)}>{a}</button>)}</div>
    </div>
    {configured && <button className="primary call" onClick={active?()=>endCall():connect}>
      {active?<><PhoneOff size={17}/> {call === 'Live with Mazed' ? 'End call' : 'Cancel and type instead'}</>:<><Phone size={17}/> Call with Mazed</>}
    </button>}
    {(call || voice.error || voice.listening || voice.speaking) && <div role="status">
      {call || voice.error || (voice.listening ? 'Listening…' : 'Speaking…')}
    </div>}
    {!active && <form onSubmit={e=>{e.preventDefault(); send(input)}}>
      <button type="button" className={'round '+(voice.listening?'recording':'primary')}
        aria-label={voice.listening?'Stop listening':'Start microphone'} onClick={voice.listening?voice.stop:voice.start}>
        {voice.listening?<Square size={17}/>:<Mic size={20}/>}</button>
      <input placeholder="Type a message…" aria-label="Message" value={input} onChange={e=>setInput(e.target.value)} />
      <button className="round" disabled={!input.trim()} aria-label="Send"><Send size={19}/></button>
      {voice.canSpeak && <button type="button" className="round" aria-label="Spoken replies to dictation" aria-pressed={sound}
        onClick={()=>{voice.cancel();setSound(!sound)}}>{sound?<Volume2 size={19}/>:<VolumeX size={19}/>}</button>}
    </form>}
    <small className="privacy">{configured && 'Calls share audio and responses with LiveKit and Mazed. Tap to confirm saving or opening. '}
      Browser dictation may send audio to your speech provider. Typed replies use local rules. Memories stay in this browser.</small>
  </section>
}

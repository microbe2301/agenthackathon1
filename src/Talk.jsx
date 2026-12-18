import React, {useEffect, useRef, useState} from 'react'
import {Mic, Phone, PhoneOff, Send, Square, Volume2, VolumeX} from 'lucide-react'
import {reply, agentBriefing, SCIENCE_SOURCE, META_SOURCE} from './logic'
import {useVoice} from './useVoice'
import {fixVocabulary} from './suggest'

// Show links as short, quiet labels (e.g. "doi.org/10.1037/…") instead of raw URLs.
function linkify(text) {
  return text.split(/(https:\/\/\S+)/).map((part, j) => /^https:\/\//.test(part)
    ? <a key={j} href={part} target="_blank" rel="noreferrer">{part.replace(/^https:\/\//, '')}</a>
    : part)
}

// Decorative icons for the action chips that logic.js offers (labels unchanged).
function chipIcon(label) {
  if (/^(Yes, show me|Revisit memory)$/.test(label)) return '✦'
  if (/^Why could that be\?$/.test(label)) return '🔬'
  if (/^Yes, save it$/.test(label)) return '❀'
  if (/^Bring them back$/.test(label)) return '↺'
  return null
}

export default function Talk({memories, context, onSave, onRecall, onHide, onShow = () => {}, autoCall = false, opener = null}) {
  const [input, setInput] = useState('')
  const [lines, setLines] = useState(() => opener ? [{text: opener, placeholder: true}] : [])
  const liveAction = useRef(null)
  const liveApi = useRef(null)
  const memoriesRef = useRef(memories)
  memoriesRef.current = memories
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
    fetch('/api/voice').then(r=>r.json()).then(data=>{
      setConfigured(data.configured)
      if (autoCall && data.configured && !session.current) connect('evening')
    }).catch(()=>{})
    return () => session.current?.abort()
  },[])
  useEffect(() => { thread.current.scrollTop = thread.current.scrollHeight }, [lines])

  function endCall(message = '') {
    session.current?.abort()
    session.current = null
    setCall(message)
  }
  async function connect(kind = '') {
    voice.cancel()
    const controller = new AbortController()
    session.current = controller
    setCall('Connecting…')
    try {
      const {joinVoice} = await import('./live')
      setActions([])
      liveAction.current = null
      await joinVoice(controller.signal, {briefing: () => agentBriefing(context, memoriesRef.current),
        action: liveActionFromAgent, transcript: showTranscript, ready: api => { liveApi.current = api }},
      (message, ended) => {
        if (ended) endCall(message)
        else setCall(message)
      }, kind)
    } catch {
      if (!controller.signal.aborted) endCall('Unable to start a session. You can still type.')
    }
  }

  // --- Live call: Mazed leads the conversation; the chat shows what is said. ---
  function showTranscript({id, user, text}) {
    if (!text.trim()) return
    setLines(old => {
      const kept = user ? old : old.filter(l => !l.placeholder)
      const i = kept.findIndex(l => l.id === id)
      if (i < 0) return [...kept, {id, user, text}]
      const next = [...kept]
      next[i] = {...next[i], text}
      return next
    })
  }
  async function liveActionFromAgent(action) {
    const all = memoriesRef.current
    if (action.type === 'propose_save' && action.text) {
      liveAction.current = {type: 'save', text: fixVocabulary(action.text)}
      setActions(['Yes, save it', 'No, thanks'])
      return 'A "Yes, save it" button is now shown. It is saved only when she taps it.'
    }
    if (action.type === 'show_memory') {
      const memory = all.find(m => m.id === action.id)
      if (!memory) return 'There is no memory with that id. Check the MEMORY GARDEN list.'
      onShow(memory.id)
      setLines(old => [...old, {memory}])
      return `Shown in the app: "${memory.title}" from ${memory.date}. Her own words: "${memory.text}"`
    }
    if (action.type === 'propose_put_away') {
      const person = (action.person || '').trim().toLowerCase()
      const ids = all.filter(m => !m.hidden && m.mood === 'good' && (m.people ?? []).some(p => p.toLowerCase() === person)).map(m => m.id)
      if (!ids.length) return 'There are no happy memories with ' + action.person + ' in the garden.'
      liveAction.current = {type: 'hide', ids, person: action.person}
      setActions(['Put them away', 'Keep them'])
      return 'A "Put them away" button is now shown for ' + ids.length + ' happy memories with ' + action.person + '. Nothing is deleted.'
    }
    if (action.type === 'bring_back') {
      const person = (action.person || '').trim().toLowerCase()
      const ids = all.filter(m => m.hidden && (!person || (m.people ?? []).some(p => p.toLowerCase() === person))).map(m => m.id)
      if (!ids.length) return 'Nothing is put away right now.'
      await onHide(ids, false)
      return 'Brought back ' + ids.length + ' memories.'
    }
    if (action.type === 'show_sources') {
      setLines(old => [...old, {sources: true}])
      return 'The two references are now shown in the app.'
    }
    return 'Unknown action.'
  }
  async function tapLive(label) {
    const pendingAction = liveAction.current
    liveAction.current = null
    setActions([])
    if (!pendingAction) return
    try {
      if (pendingAction.type === 'save' && label === 'Yes, save it') {
        const saved = await onSave(pendingAction.text, {keepOpen: true})
        liveApi.current?.notify('tapped "Yes, save it". The moment is now saved in her garden' + (saved?.title ? ' as "' + saved.title + '"' : '') + '.')
      } else if (pendingAction.type === 'hide' && label === 'Put them away') {
        await onHide(pendingAction.ids, true)
        liveApi.current?.notify('tapped "Put them away". Her happy memories with ' + pendingAction.person + ' are now hidden (not deleted).')
      } else {
        liveApi.current?.notify('declined ("' + label + '").')
      }
    } catch {
      liveApi.current?.notify('tried, but the app could not save the change.')
    }
  }

  async function send(raw,via='local') {
    const text = fixVocabulary(raw.trim())
    if (!text || busy.current) return 'Please wait a moment.'
    busy.current = true
    if (via !== 'agent') {
      voice.cancel()
      setInput('')
    }
    let result = reply(text, memories, context, pending.current)
    // An LLM tool call alone cannot authenticate a user's confirmation.
    if (via === 'agent' && (result.saveText || result.openId || result.hideIds)) {
      result = {
        message:'Please tap the confirmation in the garden to continue.',
        actions: result.hideIds ? ['Put them away','Keep them'] : [result.saveText ? 'Yes, save it' : 'Revisit memory','No, thanks'],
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
      if (result.hideIds) await onHide(result.hideIds, true)
      if (result.restoreIds) await onHide(result.restoreIds, false)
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
    ? 'I’m doubting my startup Resoma today.'
    : 'Today someone told me they loved that Resoma connects emotions to what’s happening in the body. She said she would use it herself.'
  return <section className="talk">
    <div className="talk-head">
      <div>
        <h2 id="dialog-title">{opener ? 'Evening check-in' : 'Talk to Resoma'}</h2>
        <div className={'mode'+(active?' live':'')}>{configured ? 'Mazed Percept-1 · English' : 'Browser voice · English · Scripted demo'}</div>
      </div>
      <span className={'eq'+(active || voice.listening || voice.speaking ? ' on' : '')} aria-hidden="true">
        {[0,1,2,3,4,5].map(i => <i key={i} style={{'--i': i}} />)}
      </span>
    </div>
    <div className="thread" ref={thread} role="log">
      {!opener && <p>I'm here to listen. What’s on your mind?</p>}
      {!lines.length && <button className="example" onClick={()=>setInput(example)} disabled={active}>
        <small>Try a demo prompt</small>“{example}”
      </button>}
      {lines.map((l,i)=>{
        if (l.memory) return <figure key={i} className="live-memory">
          {l.memory.photo && <img src={l.memory.photo} alt="" />}
          <figcaption><small>{new Date(l.memory.date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})} · {l.memory.title}</small>
            <q>{l.memory.text}</q></figcaption>
        </figure>
        if (l.sources) return <p key={i} className="bot"><small className="sources"><b>Sources</b>
          <span>Palmer et al. (2024), Psychological Bulletin {linkify(META_SOURCE)}</span>
          <span>Yoo et al. (2007), Current Biology {linkify(SCIENCE_SOURCE)}</span></small></p>
        const [body, sources] = l.text.split('\n\nSources: ')
        return <p key={i} className={l.user?'user':'bot'}>{linkify(body)}
          {sources && <small className="sources"><b>Sources</b>{sources.split(' · ').map((source,k)=><span key={k}>{linkify(source)}</span>)}</small>}</p>
      })}
      <div className="actions">{actions.map(a=><button key={a} onClick={()=>active?tapLive(a):send(a)}>
        {chipIcon(a) && <span className="chip-icon" aria-hidden="true">{chipIcon(a)}</span>}{a}</button>)}</div>
    </div>
    {configured && <button className="primary call" onClick={active?()=>endCall():()=>connect()}>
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

import React, {useEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight, BookOpen, CalendarDays, Camera, ChevronLeft, ChevronRight, ChevronsRight, Moon, RotateCcw, Search, Sparkles, Sprout, Sun, X, Activity} from 'lucide-react'
import '@fontsource/cormorant-garamond/400.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/400-italic.css'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource-variable/inter'
import {describeMemory,knownPeople,peopleIn} from './logic'
import {loadContext} from './providers'
import {loadGarden,putMemory,deleteMemory} from './storage'
import {suggestMemory} from './suggest'
import Memory from './Memory'
import Talk from './Talk'
import IncomingCall from './IncomingCall'
import Flower, {Blossom, PALETTES, paletteFor} from './Flower'
import './style.css'

const dateLabel = (iso,opts={dateStyle:'medium'}) => new Date(iso+'T12:00:00').toLocaleDateString('en-US',opts)
const duration = n => Math.floor(n)+'h '+Math.round(n%1*60)+'m'
const newest = (a,b) => b.date.localeCompare(a.date) || (b.created||0)-(a.created||0)

// Talk keeps using a native <dialog>, so focus and Escape work for voice calls.
function Modal({children,close,label='dialog-title',className=''}) {
  const ref = useRef(null)
  useEffect(()=>{
    const dialog = ref.current
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} className={className} aria-labelledby={label}
    onCancel={close} onClick={e=>{if(e.target===ref.current) close()}}>
    <div><button className="round close" aria-label="Close" onClick={close}><X size={20}/></button>{children}</div>
  </dialog>
}

// Slide-over panel (memory from the left, context from the right).
function Drawer({side,close,label,children}) {
  const ref = useRef(null)
  useEffect(()=>{
    const previous = document.activeElement
    ref.current?.focus()
    const key = e => { if(e.key==='Escape') close() }
    window.addEventListener('keydown',key)
    return ()=>{window.removeEventListener('keydown',key);previous?.focus?.()}
  },[])
  return <div className={'drawer-wrap '+side}>
    <div className="scrim" onClick={close}/>
    <aside ref={ref} tabIndex={-1} className={'drawer '+side} role="dialog" aria-modal="true" aria-labelledby={label}>
      <button className="round close" aria-label="Close" onClick={close}><X size={20}/></button>
      {children}
    </aside>
  </div>
}

function Context({data,later}) {
  const short = data.sleepHours < data.baseline
  const busy = data.events.length >= 3
  return <section className="details">
    <span className="demo-only">Demo Data Only</span>
    <h2 id="dialog-title">Today’s context</h2>
    <p className="details-date">{dateLabel(data.date,{weekday:'long',month:'long',day:'numeric'})}</p>
    <div className="ctx-grid">
      <div className="ctx-card"><h3><Moon/> Sleep</h3>
        <strong>{duration(data.sleepHours)}</strong>
        <p>{duration(data.baseline)} usual{short?` · ${String(data.baseline-data.sleepHours).replace('.5','½')} h less than usual`:''}</p>
        <div className="meter"><i style={{width:Math.min(100,data.sleepHours/9*100)+'%'}}/><b style={{left:data.baseline/9*100+'%'}}/></div>
      </div>
      <div className="ctx-card"><h3><Activity/> Focus & body</h3>
        <p>{short&&busy?'A short night before a packed day. Energy and patience may run lower than usual.':short?'A shorter night than usual. Go easy on yourself.':busy?'A full schedule today. Leave room for breaks.':'Rested and a light schedule. A good day for reflection.'}</p>
      </div>
    </div>
    <h3><CalendarDays/> Uni schedule</h3>
    <ul className="schedule">{data.events.map(event=><li key={event.start}><time>{event.start} – {event.end}</time>{event.title}</li>)}</ul>
    <h3><BookOpen/> Earlier reflections</h3>
    {data.reflections.map(item=>{
      const day=data.history.find(d=>d.date===item.date)
      return <div className="reflection" key={item.date}><small>{dateLabel(item.date)} · {day.sleepHours} h sleep · {day.events.length} event{day.events.length!==1?'s':''}</small>
        <p>“{item.text}”</p></div>
    })}
    <small className="ctx-note">Fictional demo data. No health records or personal calendars are connected.</small>
  </section>
}

function Library({memories,open,restore}) {
  const [query,setQuery] = useState('')
  const away = memories.filter(m=>m.hidden)
  const filtered = memories.filter(m=>!m.hidden && [m.text,m.title,...m.topics,...(m.people??[]),m.date,m.summary].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <main className="library">
    <h1>Memories</h1>
    <label><Search size={18}/><input aria-label="Search memories" placeholder="Search memories or topics" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {!!away.length && <p className="away">{away.length} {away.length===1?'memory is':'memories are'} put away{[...new Set(away.flatMap(m=>m.people??[]))].map(p=>' · '+p)} <button onClick={()=>restore(away.map(m=>m.id))}>Bring back</button></p>}
    {!filtered.length && <p>{query?'No matches found.':'Your saved moments will appear here.'}</p>}
    {filtered.map(m=><button key={m.id} onClick={()=>open(m.id)}>
      <span className="thumb">{m.photo?<img src={m.photo} alt=""/>:<svg viewBox="40 30 120 120" aria-hidden="true"><Blossom memory={m}/></svg>}</span>
      <span><small>{dateLabel(m.date)}{m.demo?' · Demo memory':''}{!!m.people?.length&&<em className="who"> · with {m.people.join(', ')}</em>}</small>
        <strong>{m.title}</strong><span>{m.summary}</span></span><ChevronRight size={20}/>
    </button>)}
  </main>
}

const SLOTS = [
  {x:12,y:20,s:.86},{x:30,y:30,s:1},{x:50,y:16,s:1.08},{x:70,y:28,s:.96},{x:88,y:18,s:.88},
]
function Garden({memories,highlight,open}) {
  const [page,setPage] = useState(()=>Math.max(0, Math.floor(memories.findIndex(m=>m.id===highlight)/5)))
  const pages = Math.ceil(memories.length/5)
  const current = Math.min(page,Math.max(0,pages-1))
  const visible = memories.slice(current*5,current*5+5).reverse()
  return <div className="field" aria-label="Memory flowers">
    <div className="plot" data-count={visible.length}>
      {visible.map((m,i)=>{
        const slot = SLOTS[i]
        return <button key={m.id}
          className={'plant slot'+i+(m.id===highlight?' highlighted':'')}
          style={{'--x':slot.x+'%','--y':slot.y+'%','--s':slot.s,'--glow':PALETTES[paletteFor(m)].glow,'--delay':(i*-1.3)+'s'}}
          aria-label={m.title} title={m.title} onClick={()=>open(m.id)}>
          {m.id===highlight && <span className="beam" aria-hidden="true"/>}
          <span className="stem"><Flower memory={m}/></span>
          <span className="tag">{(m.photo||m.id==='chatgpt')&&<Camera size={13}/>}<span>{m.title}</span></span>
        </button>
      })}
    </div>
    {pages>1 && <div className="pages">
      <button className="round" aria-label="Newer memories" disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft/></button>
      {current+1} / {pages}
      <button className="round" aria-label="Older memories" disabled={current===pages-1} onClick={()=>setPage(current+1)}><ChevronRight/></button>
    </div>}
  </div>
}

function Hills() {
  return <svg className="hills" viewBox="0 0 1440 360" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e4e7e3"/><stop offset="1" stopColor="#d7dbd6"/></linearGradient>
      <linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9e2cf"/><stop offset="1" stopColor="#c6d2bc"/></linearGradient>
      <linearGradient id="h3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#efe4c8"/><stop offset="1" stopColor="#e5d6b0"/></linearGradient>
    </defs>
    <path className="hill h-back" d="M0 150 C220 70 420 120 640 92 C880 60 1080 130 1260 96 C1350 80 1400 90 1440 100 L1440 360 L0 360 Z" fill="url(#h1)"/>
    <path className="hill h-mid" d="M0 210 C180 160 360 200 560 176 C780 150 960 214 1180 182 C1300 166 1380 176 1440 186 L1440 360 L0 360 Z" fill="url(#h2)"/>
    <path className="hill h-front" d="M0 280 C240 240 420 282 700 258 C960 236 1160 290 1440 262 L1440 360 L0 360 Z" fill="url(#h3)"/>
  </svg>
}

function Fireflies({count=24}) {
  const flies = useMemo(()=>Array.from({length:count},(_,i)=>{
    const r = n => ((Math.sin(i*12.9898+n*78.233)*43758.5453)%1+1)%1
    return {left:r(1)*100+'%',top:15+r(2)*70+'%',delay:-r(3)*12+'s',dur:9+r(4)*10+'s',gold:i%3!==0,size:2+r(5)*3}
  }),[count])
  return <div className="fireflies" aria-hidden="true">{flies.map((f,i)=><i key={i} className={f.gold?'gold':''}
    style={{left:f.left,top:f.top,animationDelay:f.delay+','+f.delay,animationDuration:f.dur+',3.2s',width:f.size,height:f.size}}/>)}</div>
}

function Logo() {
  return <svg viewBox="0 0 40 40" aria-hidden="true">
    <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c0c4cc"/><stop offset="1" stopColor="#7d838d"/></linearGradient></defs>
    <path d="M5 25 C10 17 15 17 20 25 S30 33 35 25" stroke="url(#lg)" strokeWidth="3.2" fill="none" strokeLinecap="round"/>
    <path d="M22 5 L15 20 H21 L18 33 L27 15 H21 Z" fill="#c9a24a" stroke="#e8d5a3" strokeWidth=".8" strokeLinejoin="round"/>
  </svg>
}

// Signature interaction: the flower unfurls and reveals the memory in its heart.
function BloomReveal({memory,onOpen,onClose}) {
  useEffect(()=>{
    const key = e => { if(e.key==='Escape') onClose() }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[])
  const quote = memory.text.length>120 ? memory.text.slice(0,117).replace(/\s+\S*$/,'')+'…' : memory.text
  return <div className="bloom-overlay" role="dialog" aria-modal="true" aria-labelledby="bloom-title">
    <div className="bloom-backdrop" onClick={onClose}/>
    <div className="bloom-stage" style={{'--glow':PALETTES[paletteFor(memory)].glow}}>
      <svg className="bloom-svg" viewBox="14 6 172 172" aria-hidden="true"><Blossom memory={{...memory,photo:null}} petals={8} unfurl/></svg>
      <div className={'bloom-core'+(memory.photo?' has-photo':'')} style={memory.photo?{backgroundImage:`url(${memory.photo})`}:undefined}>
        <div className="bloom-text">
          <span className="bloom-date">{dateLabel(memory.date,{month:'short',day:'numeric',year:'numeric'})}</span>
          <h2 id="bloom-title">{memory.title}</h2>
          <p>“{quote}”</p>
          <button className="bloom-open" onClick={onOpen} autoFocus>Open memory card →</button>
        </div>
      </div>
    </div>
    <button className="round close bloom-close" aria-label="Close" onClick={onClose}><X size={20}/></button>
  </div>
}

// Keep in sync with EVENING_OPENER in agent.py (spoken first on an evening call).
export const EVENING_OPENER = 'Hey, it’s Resoma. I saw you had your long uni day today, and you didn’t get much sleep last night, so I just wanted to check in. How are you feeling?'

function App(){
  const [memories,setMemories] = useState([])
  const [later,setLater] = useState(false)
  const [evening,setEvening] = useState(false)
  const [ringing,setRinging] = useState(false)
  const [callIn,setCallIn] = useState(false)
  const [library,setLibrary] = useState(false)
  const [selected,setSelected] = useState(null)
  const [panel,setPanel] = useState('')
  const [highlight,setHighlight] = useState(null)
  const [bloom,setBloom] = useState(null)
  const [notice,setNotice] = useState('')
  const [storage,setStorage] = useState('loading')
  const data = loadContext({later})
  const memory = memories.find(m=>m.id===selected)
  useEffect(()=>{
    loadGarden().then(items=>{
      setMemories(items.sort(newest));setStorage('ready')
      backfillTitles(items)
    }).catch(()=>setStorage('failed'))
  },[])
  // Your own memories saved before AI titles existed get one, once, in the background.
  async function backfillTitles(items){
    for(const m of items.filter(m=>!m.demo&&!m.ai)){
      const ai=await suggestMemory(m.text)
      if(!ai) return
      const item={...m,title:ai.title,summary:ai.summary,ai:true,
        topics:ai.topics?.length?ai.topics:m.topics,
        people:[...new Set([...(m.people??[]),...(ai.people??[])])],
        mood:['good','hard','neutral'].includes(ai.mood)?ai.mood:(m.mood??'neutral')}
      await putMemory(item)
      setMemories(list=>list.map(x=>x.id===item.id?item:x))
    }
  }
  useEffect(()=>{
    if(notice) {
      const t = setTimeout(()=>setNotice(''),4200)
      return ()=>clearTimeout(t)
    }
  },[notice])

  function close(){setPanel('');setSelected(null)}
  function open(id){setPanel('memory');setSelected(id)}
  function navigate(list){setLibrary(list);setHighlight(null);setNotice('')}
  async function update(item){
    await putMemory(item)
    setMemories(items=>[item,...items.filter(m=>m.id!==item.id)].sort(newest))
  }
  async function remove(id){
    await deleteMemory(id)
    setMemories(items=>items.filter(m=>m.id!==id))
    setHighlight(null)
  }
  async function save(text,{keepOpen=false}={}){
    const id=crypto.randomUUID()
    const ai=await suggestMemory(text)
    const fallback=describeMemory(text,knownPeople(memories))
    const described=ai?{...fallback,title:ai.title,summary:ai.summary,
      topics:ai.topics?.length?ai.topics:fallback.topics,
      people:[...new Set([...fallback.people,...(ai.people??[])])],
      mood:['good','hard','neutral'].includes(ai.mood)?ai.mood:fallback.mood,ai:true}:fallback
    const item={id,text,date:data.date,created:Date.now(),flower:memories.length%6,...described}
    await update(item)
    setHighlight(id)
    setNotice('Memory saved · A new flower has bloomed')
    // During a live call the conversation stays open; the flower blooms in the background.
    if(!keepOpen){close();setTimeout(()=>setBloom(id),650)}
    return item
  }
  async function hide(ids,hidden){
    const changed=memories.filter(m=>ids.includes(m.id)).map(m=>({...m,hidden}))
    for(const item of changed) await putMemory(item)
    setMemories(items=>items.map(m=>changed.find(c=>c.id===m.id)||m))
    setHighlight(null)
    setNotice(hidden?`${changed.length} ${changed.length===1?'memory':'memories'} put away · Not deleted`:'Memories are back in your garden')
  }
  function recall(id){
    setHighlight(id)
    setPanel('');setSelected(null)
    setTimeout(()=>setBloom(id),350)
  }
  function talk(){setCallIn(false);setPanel('talk');setNotice('')}
  function jump(){navigate(false);setLater(!later);setEvening(false);setRinging(false)}
  function skipToEvening(){setEvening(true);setTimeout(()=>setRinging(true),2500)}
  // Demo quick-jumps. Reset only changes the view, never stored memories.
  const quick = {
    create(){setLibrary(false);setBloom(null);setLater(false);setEvening(false);setRinging(false);talk()},
    photo(){setLibrary(false);setBloom(null);if(memories.some(m=>m.id==='chatgpt'))open('chatgpt')},
    revisit(){setLibrary(false);setBloom(null);setLater(true);setEvening(false);setRinging(false);talk()},
    evening(){setLibrary(false);setBloom(null);close();setLater(true);setEvening(true);setRinging(false);setTimeout(()=>setRinging(true),900)},
    reset(){setLibrary(false);setBloom(null);close();setLater(false);setEvening(false);setRinging(false);setHighlight(null);setNotice('')},
  }
  const visible = memories.filter(m=>!m.hidden)
  const bloomed = memories.find(m=>m.id===bloom)
  const mood = [data.sleepHours<data.baseline?'Low sleep':'Rested', data.events.length>=3?'full uni day':'light day'].join(' · ')


  return <div className={'app'+(later?' mist':'')+(evening?' evening':'')}>
    <div className="sky" aria-hidden="true"><span className="orb o1"/><span className="orb o2"/><span className="orb o3"/><span className="rain"/></div>
    <Fireflies/>
    <header>
      <button className="brand" onClick={()=>navigate(false)}>
        <span className="logo"><Logo/></span>
        <span className="brand-text">Resoma Garden<small>Every flower is a memory</small></span>
      </button>
      <nav>{['Garden','Memories'].map((name,i)=><button key={name} onClick={()=>navigate(!!i)} aria-pressed={library===!!i}>
        {i?<BookOpen/>:<Sprout/>}{name}</button>)}</nav>
      <div className="controls">
        <button className="jump" onClick={jump}>
          {later?<RotateCcw/>:<ChevronsRight/>}{later?'Return to first demo day':'Jump to another demo day'}
        </button>
        <button className="context-pill" onClick={()=>setPanel('details')}>Today’s context <small>Demo</small></button>
        <button className="primary speak" onClick={talk} disabled={storage!=='ready'}>
          <span className="speak-icon"><Sparkles size={17}/></span> Talk to Resoma
        </button>
      </div>
    </header>
    {storage==='failed' && <p role="alert" className="storage-alert">Storage unavailable. Allow site data in this browser and reload to use the garden.</p>}
    {library ? <Library memories={memories} open={open} restore={ids=>hide(ids,false)}/> :
    <main className="dashboard">
      <div className="status">
        <span className="status-pill">{evening?<Moon size={15}/>:<Sun size={15}/>}
          <b>{dateLabel(data.date,{weekday:'long',month:'long',day:'numeric'})}{evening&&' · 8:30 pm'}</b>
          <i/>{mood}<i/>{visible.length} {visible.length===1?'memory':'memories'} blooming</span>
        {later && !evening && <button className="evening-jump" onClick={skipToEvening}>
          <Moon size={15}/> Skip to this evening · 8:30 pm
        </button>}
        <div className="notice" role="status">{notice}</div>
      </div>
      <h1>How are you <em>feeling?</em></h1>
      <section className="landscape">
        <Hills/>
        <Garden key={highlight} memories={visible} highlight={highlight} open={id=>setBloom(id)}/>
      </section>
    </main>}
    <footer>
      <p className="principle">“Resoma never diagnoses and never uses a good memory to dismiss a real concern. It just helps you notice.”</p>
      <div className="quickbar" aria-label="Demo quick jumps">
        <span>Demo</span>
        <button onClick={quick.create}>1. Create</button>
        <button onClick={quick.photo}>2. Photo</button>
        <button onClick={quick.revisit}>3. Revisit</button>
        <button onClick={quick.evening}>4. Evening call</button>
        <button onClick={quick.reset}>↺ Reset</button>
      </div>
    </footer>
    {bloomed && <BloomReveal key={bloomed.id} memory={bloomed} onClose={()=>setBloom(null)} onOpen={()=>{setBloom(null);open(bloomed.id)}}/>}
    {ringing && <IncomingCall time="8:30 pm"
      reason={`Long uni day and only ${duration(data.sleepHours)} of sleep last night. Resoma noticed and is checking in.`}
      onAccept={()=>{setRinging(false);setCallIn(true);setPanel('talk');setNotice('')}}
      onDecline={()=>{setRinging(false);setNotice('Resoma will check in another time')}}/>}
    {panel==='talk' && <Modal key="talk" close={close} className="talk-dialog">
      <Talk memories={memories} context={data} onSave={save} onRecall={recall} onHide={hide} onShow={id=>setHighlight(id)}
        autoCall={callIn} opener={callIn ? EVENING_OPENER : null}/>
    </Modal>}
    {panel==='details' && <Drawer side="right" close={close} label="dialog-title"><Context data={data} later={later}/></Drawer>}
    {panel==='memory' && memory && <Drawer side="left" close={close} label="memory-title">
      <Memory key={memory.id} memory={memory} onClose={close} onSave={update} onDelete={remove}/>
    </Drawer>}
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)

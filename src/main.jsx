import React, {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight, BookOpen, CalendarDays, Camera, ChevronLeft, ChevronRight, ChevronsRight, Flower2, Mic, Moon, RotateCcw, Search, Sprout, Sun, X} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource/lora/latin-400.css'
import '@fontsource/lora/latin-400-italic.css'
import {demoContext,describeMemory} from './logic'
import {loadGarden,putMemory,deleteMemory} from './storage'
import Memory from './Memory'
import Talk from './Talk'
import './style.css'

const dateLabel = (iso,opts={dateStyle:'medium'}) => new Date(iso+'T12:00:00').toLocaleDateString('en-US',opts)
const duration = n => Math.floor(n)+'h '+Math.round(n%1*60)+'m'
const newest = (a,b) => b.date.localeCompare(a.date) || (b.created||0)-(a.created||0)

function Modal({children,close,memory}) {
  const ref = useRef(null)
  useEffect(()=>{
    const dialog = ref.current
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} aria-labelledby={memory?'memory-title':'dialog-title'}
    onCancel={close} onClick={e=>{if(e.target===ref.current) close()}}>
    <div><button className="round close" aria-label="Close" onClick={close}><X size={20}/></button>{children}</div>
  </dialog>
}

function Context({data}) {
  return <section className="details">
    <h2 id="dialog-title">Today’s context</h2>
    <p>{dateLabel(data.date)} · Fictional demo data</p>
    <h3><Moon/> Sleep</h3>
    <p>{duration(data.sleepHours)} last night · {duration(data.baseline)} usual baseline</p>
    <h3><CalendarDays/> Calendar</h3>
    {data.events.map(event=><p key={event.start}>{event.start} – {event.end} · {event.title}</p>)}
    <h3><BookOpen/> Earlier reflections</h3>
    {data.reflections.map(item=>{
      const day=data.history.find(d=>d.date===item.date)
      return <div key={item.date}><small>{dateLabel(item.date)} · {day.sleepHours} h sleep · {day.events.length} event{day.events.length!==1?'s':''}</small>
        <p>“{item.text}”</p></div>
    })}
    <small>No health records or personal calendars are connected.</small>
  </section>
}

function Library({memories,open}) {
  const [query,setQuery] = useState('')
  const filtered = memories.filter(m=>[m.text,m.title,...m.topics,m.date,m.summary].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <main className="library">
    <h1>Memories</h1>
    <label><Search size={18}/><input aria-label="Search memories" placeholder="Search memories or topics" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {!filtered.length && <p>{query?'No matches found.':'Your saved moments will appear here.'}</p>}
    {filtered.map(m=><button key={m.id} onClick={()=>open(m.id)}>
      <img src={m.photo||'/flower-'+m.flower+'.webp'} alt=""/>
      <span><small>{dateLabel(m.date)}{m.demo?' · Demo memory':''}</small>
        <strong>{m.title}</strong><span>{m.summary}</span></span><ChevronRight size={20}/>
    </button>)}
  </main>
}

function Garden({memories,highlight,open}) {
  const [page,setPage] = useState(()=>Math.max(0, Math.floor(memories.findIndex(m=>m.id===highlight)/5)))
  const pages = Math.ceil(memories.length/5)
  const current = Math.min(page,Math.max(0,pages-1))
  const visible = memories.slice(current*5,current*5+5).reverse()
  return <div className="field" aria-label="Memory flowers">
    <div className="plot" data-count={visible.length}>
      {visible.map((m,i)=><button key={m.id}
        className={'plant slot'+i+(m.id===highlight?' highlighted':'')}
        aria-label={m.title} title={m.title} onClick={()=>open(m.id)}>
        <span className="stem">
          <img alt="" className="bloom" src={'/flower-'+m.flower+'.webp'}/>
          {m.photo && <img className="portrait" src={m.photo} alt=""/>}
        </span>
        <span className="tag">{(m.photo||m.id==='chativity')&&<Camera size={15}/>}<span>{m.title}</span></span>
      </button>)}
    </div>
    {pages>1 && <div className="pages">
      <button className="round" aria-label="Newer memories" disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft/></button>
      {current+1} / {pages}
      <button className="round" aria-label="Older memories" disabled={current===pages-1} onClick={()=>setPage(current+1)}><ChevronRight/></button>
    </div>}
  </div>
}

function App(){
  const [memories,setMemories] = useState([])
  const [later,setLater] = useState(false)
  const [library,setLibrary] = useState(false)
  const [selected,setSelected] = useState(null)
  const [panel,setPanel] = useState('')
  const [highlight,setHighlight] = useState(null)
  const [notice,setNotice] = useState('')
  const [storage,setStorage] = useState('loading')
  const data = demoContext(later)
  const memory = memories.find(m=>m.id===selected)
  useEffect(()=>{
    loadGarden().then(items=>{setMemories(items.sort(newest));setStorage('ready')})
      .catch(()=>setStorage('failed'))
  },[])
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
  async function save(text){
    const id=crypto.randomUUID()
    await update({id,text,date:data.date,created:Date.now(),flower:memories.length%6,...describeMemory(text)})
    close()
    setHighlight(id)
    setNotice('Memory saved · A new flower has bloomed')
  }
  function recall(id){
    setHighlight(id)
    open(id)
  }

  return <>
    <header>
      <button className="brand" onClick={()=>navigate(false)}><img src="/bloom.svg" alt=""/> Resoma Garden</button>
      <nav>{['Garden','Memories'].map((name,i)=><button key={name} onClick={()=>navigate(!!i)} aria-pressed={library===!!i}>
        {i?<BookOpen/>:<Sprout/>}{name}</button>)}</nav>
      <button className="jump" onClick={()=>{navigate(false);setLater(!later)}}>
        {later?<RotateCcw/>:<ChevronsRight/>}{later?'Return to first demo day':'Jump to another demo day'}
      </button>
    </header>
    {storage==='failed' && <p role="alert">Storage unavailable. Allow site data in this browser and reload to use the garden.</p>}
    {library ? <Library memories={memories} open={open}/> :
    <main className="dashboard">
      <section className="landscape">
        <div className="intro">
          <div className="date"><Sun size={21}/>{dateLabel(data.date,{weekday:'long',month:'long',day:'numeric'})}</div>
          <h1>How are you <em>feeling?</em></h1>
          <button className="primary speak" onClick={()=>{setPanel('talk');setNotice('')}} disabled={storage!=='ready'}>
            <Mic size={23}/> Talk to Resoma
            <span className="wave">{[7,14,23,12,19,10,5].map(h=><i key={h} style={{height:h}}/>)}</span>
          </button>
          <div className="notice" role="status">{notice}</div>
        </div>
        <Garden key={highlight} memories={memories} highlight={highlight} open={open}/>
      </section>
      <button className="context" onClick={()=>setPanel('details')}>
        <span className="context-title">Today’s context <small>Demo data</small></span>
        <span className="metric"><i><Moon/></i><span>Sleep<strong>{duration(data.sleepHours)}</strong></span></span>
        <span className="metric"><i><CalendarDays/></i><span>Calendar<strong>{data.events.length} {data.events.length===1?'event':'events'}</strong></span></span>
        <span className="view">View details <ArrowRight size={18}/></span>
      </button>
    </main>}
    {panel && <Modal key={panel} close={close} memory={memory}>
      {panel==='details' && <Context data={data}/>}
      {panel==='talk' && <Talk memories={memories} context={data} onSave={save} onRecall={recall}/>}
      {memory && <Memory key={memory.id} memory={memory} onClose={close} onSave={update} onDelete={remove}/>}
    </Modal>}
  </>
}
createRoot(document.getElementById('root')).render(<App/>)


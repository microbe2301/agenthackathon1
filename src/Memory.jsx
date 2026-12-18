import React, { useRef, useState } from 'react'
import { CalendarDays, Camera, Flower2, Pencil, Trash2 } from 'lucide-react'
import './memory.css'

// Re-encode the selected file to keep the local copy small and strip metadata.
async function preparePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPEG, PNG or WebP photo.')
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Choose a photo under 12 MB.')
  }
  const image = new Image()
  image.src = URL.createObjectURL(file)
  try {
    await image.decode()
    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const data = canvas.toDataURL('image/jpeg', 0.84)
    if (!data.startsWith('data:image/jpeg;')) throw new Error()
    return data
  } catch {
    throw new Error('This photo could not be opened. Please try a different file.')
  } finally {
    URL.revokeObjectURL(image.src)
  }
}

export default function Memory({ memory, onSave, onDelete, onClose }) {
  const chooser = useRef(null)
  const [draft, setDraft] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { photo } = draft || memory

  async function run(action) {
    setError('')
    setBusy(true)
    try {
      await action()
    } catch (e) {
      setError(e.message || 'Changes could not be saved. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function choosePhoto(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    run(async () => {
      const photo = await preparePhoto(file)
      if (draft) setDraft({ ...draft, photo })
      else await onSave({ ...memory, photo })
    })
  }

  function submit(event) {
    event.preventDefault()
    const title = draft.title.trim()
    const text = draft.text.trim()
    if (!title || !text) {
      setError('Please include a title and your memory.')
      return
    }
    const topics = [...new Set(draft.topics.split(',').map(s => s.trim()).filter(Boolean))]
    run(async () => {
      await onSave({ ...draft, title, text, summary: draft.summary.trim(), topics })
      setDraft(null)
    })
  }

  function field(key) {
    return {
      value: draft[key],
      onChange: e => setDraft({ ...draft, [key]: e.target.value }),
    }
  }

  const photoControl = (
    <div className="memory-photo">
      {photo && <img src={photo} alt={`Photo for ${(draft || memory).title}`} />}
      {(!photo || draft) && (
        <>
          <input hidden ref={chooser} type="file" accept="image/jpeg,image/png,image/webp"
            aria-label="Select a photo" onChange={choosePhoto} />
          <div className="memory-actions">
            <button type="button" className={photo ? '' : 'memory-placeholder'}
              onClick={() => chooser.current.click()}>
              <Camera size={19} /> {photo ? 'Change photo' : 'Add photo'}
            </button>
            {photo && <button type="button" className="memory-danger"
              onClick={() => setDraft({ ...draft, photo: null })}>Remove photo</button>}
          </div>
        </>
      )}
    </div>
  )

  return (
    <section className="memory-card" aria-busy={busy}>
      <div className="memory-kicker">
        <Flower2 size={19} />
        {memory.demo ? 'Demo memory' : 'Garden memory'}
      </div>
      <h2 id="memory-title">{draft ? 'Edit memory' : memory.title}</h2>
      {draft ? (
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            <label>Title<input required {...field('title')} /></label>
            <label>Date<input type="date" required {...field('date')} /></label>
            <label>In your words<textarea rows={4} required {...field('text')} /></label>
            <label>Summary<textarea rows={2} {...field('summary')} /></label>
            <label>Topics (comma separated)<input {...field('topics')} /></label>
            {photoControl}
            <div className="memory-actions">
              <button type="button" onClick={() => { setError(''); setDraft(null) }}>Cancel</button>
              <button type="submit" className="memory-primary">Save changes</button>
            </div>
          </fieldset>
        </form>
      ) : (
        <fieldset disabled={busy}>
          <time dateTime={memory.date}>
            <CalendarDays size={15} />
            {new Date(memory.date + 'T12:00:00').toLocaleDateString('en-US', { dateStyle: 'long' })}
          </time>
          {!confirming && photoControl}
          <blockquote>{memory.text}</blockquote>
          {memory.summary && memory.summary !== memory.text && <p>{memory.summary}</p>}
          {!!memory.topics.length && <div className="memory-topics">
            {memory.topics.map(topic => <span key={topic}>{topic}</span>)}
          </div>}
          {confirming ? (
            <>
              <p role="alert">Permanently delete this memory{photo && ' and its photo'}?</p>
              <div className="memory-actions">
                <button onClick={() => { setError(''); setConfirming(false) }}>Keep it</button>
                <button className="memory-remove" onClick={() => run(async () => {
                  await onDelete(memory.id)
                  onClose()
                })}>Delete memory</button>
              </div>
            </>
          ) : (
            <div className="memory-actions">
              <button className="memory-danger" onClick={() => { setError(''); setConfirming(true) }}>
                <Trash2 size={16} /> Delete
              </button>
              <button className="memory-primary" onClick={() => {
                setError('')
                setDraft({ ...memory, topics: memory.topics.join(', ') })
              }}>
                <Pencil size={15} /> Edit memory
              </button>
            </div>
          )}
        </fieldset>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

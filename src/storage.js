// The initial garden is fictional demo data. Seeds are only added during DB
// creation/upgrade, so deletions stick. mood: 'good' | 'hard' | 'neutral'.
const examples = [
  ["sun", "Morning Light", "2026-05-04", "I watched the sun come up from the kitchen window. For once I let my tea cool without checking my phone.", "You enjoyed a quiet sunrise without your phone.", ["Morning", "Stillness"], 2, [], "good"],
  ["chatgpt", "ChatGPT Earrings", "2026-05-07", "Someone complimented my ChatGPT earrings. We discovered something we had in common on our phones and took a photo together.", "A compliment on your earrings sparked a connection and a photo.", ["ChatGPT", "Earrings", "Connection"], 0, [], "good"],
  ["walk", "Quiet Walk", "2026-05-09", "I felt relaxed on my walk today.", "You felt relaxed on a walk.", ["Walking", "Calm"], 1, [], "good"],
  ["music", "Familiar Song", "2026-05-10", "I heard an old favourite on the way home. I still knew every word.", "You rediscovered an old favourite song.", ["Music", "Nostalgia"], 3, [], "good"],
  ["evening", "Evening Sky", "2026-05-13", "The sky turned pink while I was sitting outside. I stayed until the first stars came out.", "You watched the sky change colour at dusk.", ["Evening", "Nature"], 4, [], "good"],
]

// Fictional relationship memories for the breakup demo (added in DB version 2).
const alex = [
  ["alex-lake", "Lake Day", "2026-04-12", "Alex and I spent the whole afternoon at the lake. He made me laugh until my stomach hurt.", "A carefree afternoon at the lake with Alex.", ["Relationship", "Nature"], 5, ["Alex"], "good"],
  ["alex-anniversary", "Anniversary Dinner", "2026-04-20", "Alex surprised me with dinner for our anniversary and remembered my favourite dessert.", "Alex surprised you with an anniversary dinner.", ["Relationship"], 2, ["Alex"], "good"],
  ["alex-cancelled", "Cancelled Again", "2026-04-27", "Alex cancelled our plans again an hour before and didn't answer my messages all evening. I felt like I was always the one trying.", "Alex cancelled last minute and you felt you were the only one trying.", ["Relationship"], 3, ["Alex"], "hard"],
  ["alex-party", "Laughed At", "2026-05-02", "At the party Alex joked about Resoma in front of his friends like it was a silly hobby. I laughed along, but I felt small the whole way home.", "Alex made fun of Resoma in front of friends and you felt small.", ["Relationship", "Resoma"], 1, ["Alex"], "hard"],
]

// The user's own photos: proof moments for the "doubting Resoma" demo (DB version 4).
const proof = [
  ["lisa-station", "Lisa's Yes", "2026-05-15", "At the train station Lisa told me she loves that Resoma connects emotions to what's happening in the body. She said she would use it herself.", "Lisa loved how Resoma connects emotions and body, and would use it herself.", ["Resoma", "Feedback"], 0, ["Lisa"], "good"],
  ["residency-night", "Residency Night", "2026-05-16", "Evening at The Residency Vienna. An investor I talked to told me Resoma is a great idea and asked me to keep him updated.", "At The Residency, an investor called Resoma a great idea.", ["Resoma", "Investor", "Community"], 2, [], "good"],
]

// Demo photos (Unsplash License), stored locally in public/memories/ so the demo works offline.
const photos = Object.fromEntries(['sun', 'chatgpt', 'walk', 'music', 'evening',
  'alex-lake', 'alex-anniversary', 'alex-cancelled', 'alex-party', 'lisa-station', 'residency-night'].map(id => [id, '/memories/' + id + '.jpg']))

const record = ([id, title, date, text, summary, topics, flower, people, mood]) =>
  ({ id, title, date, text, summary, topics, flower, people, mood, demo: true, photo: photos[id] })

let connection
function connect() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('resoma-garden', 4)
    request.onupgradeneeded = event => {
      const db = request.result
      const old = event.oldVersion
      const store = old < 1 ? db.createObjectStore('memories', { keyPath: 'id' })
        : request.transaction.objectStore('memories')
      if (old < 1) for (const item of examples) store.add(record(item))
      if (old === 1) {
        // Version 1 called the earrings memory "Chativity"; replace that demo seed
        // (only if it still exists, keeping a photo the user added).
        store.get('chativity').onsuccess = event => {
          const previous = event.target.result
          if (!previous) return
          store.put({ ...record(examples[1]), ...(previous.photo ? { photo: previous.photo } : {}) })
          store.delete('chativity')
        }
      }
      if (old < 2) for (const item of alex) store.put(record(item))
      if (old < 4) for (const item of proof) store.put(record(item))
      if (old >= 1 && old < 3) {
        // Give existing demo memories their photo, without re-adding deleted
        // ones or replacing a photo the user added themselves.
        for (const id of Object.keys(photos)) {
          store.get(id).onsuccess = event => {
            const memory = event.target.result
            if (memory && !memory.photo) store.put({ ...memory, photo: photos[id] })
          }
        }
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return connection
}

async function transaction(mode, run) {
  const db = await connect()
  return new Promise((resolve,reject) => {
    const tx = db.transaction('memories', mode)
    const result = run(tx.objectStore('memories'))
    tx.oncomplete = () => resolve(result.result)
    tx.onabort = () => reject(tx.error)
  })
}

export const loadGarden = () => transaction('readonly', store => store.getAll())
export const putMemory = memory => transaction('readwrite', store => store.put(memory))
export const deleteMemory = id => transaction('readwrite', store => store.delete(id))

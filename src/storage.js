// The initial garden is fictional. Only seed during DB creation so deletions stick.
const examples = [
  ["sun", "Morning light", "2026-05-04", "I watched the sun come up from the kitchen window. For once I let my tea cool without checking my phone.", "A quiet start to the day.", ["Morning", "Stillness"], 2],
  ["chativity", "Chativity earrings", "2026-05-07", "Someone complimented my Chativity earrings. We discovered something we had in common on our phones and took a photo together.", "A compliment that sparked a connection and a photo together.", ["Chativity", "Earrings", "Connection"], 0],
  ["walk", "A quiet walk", "2026-05-09", "I felt relaxed on my walk today.", "A relaxing walk.", ["Walking", "Calm"], 1],
  ["music", "A familiar song", "2026-05-10", "I heard an old favourite on the way home. I still knew every word.", "Rediscovering a song on the way home.", ["Music", "Nostalgia"], 3],
  ["evening", "Evening sky", "2026-05-13", "The sky turned pink while I was sitting outside. I stayed until the first stars came out.", "Watching the colours change at dusk.", ["Evening", "Nature"], 4],
]

let connection
function connect() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('resoma-garden', 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('memories', { keyPath: 'id' })
      for (const [id,title,date,text,summary,topics,flower] of examples) {
        store.add({id,title,date,text,summary,topics,flower,demo:true})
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


import test from 'node:test'
import assert from 'node:assert/strict'
import { demoContext, describeMemory, reply } from '../src/logic.js'

const text = 'Today someone told me they loved that Resoma connects emotions to what’s happening in the body. She said she would use it herself.'
const concern = 'I’m questioning Resoma again. Maybe it’s a stupid idea.'
const later = demoContext(true)
const memory = { id: 'memory', text, ...describeMemory(text), date: demoContext().date }
const earrings = { id: 'earrings', text: 'Someone complimented my ChatGPT earrings.' }

test('only confirm an outstanding save and retain the original wording', () => {
  const prompt = reply(text)
  assert.ok(prompt.actions.length)
  assert.equal(prompt.saveText, undefined)
  assert.equal(reply('Yes').saveText, undefined)
  for (const phrase of ['No, thanks', 'Not now', 'Yes, but wait', 'Maybe', 'Don’t save it']) {
    assert.equal(reply(phrase, [], later, prompt.pending).saveText, undefined)
  }
  const accepted = reply(prompt.actions[0], [], later, prompt.pending)
  assert.equal(accepted.saveText, text)
  assert.equal(accepted.pending, null)
  assert.deepEqual(memory.topics, ['Resoma', 'Body', 'Emotions'])
  assert.ok(text.startsWith(memory.summary))
})

test('doubt: ask first, then show the recurring pattern, then science and a relevant memory', () => {
  const memories = [earrings, memory]
  const ask = reply(concern, memories, later)
  assert.equal(ask.pending.kind, 'clarify')
  assert.doesNotMatch(ask.message, /slept/)
  const pattern = reply('No, I think it’s just feelings', memories, later, ask.pending)
  assert.match(pattern.message, /Thursdays/)
  assert.match(pattern.message, /5 and a half hours/)
  assert.match(pattern.message, /Apr 30, May 7 and May 14/)
  assert.match(pattern.message, /Did you notice/)
  const science = reply('No, I didn’t', memories, later, pattern.pending)
  assert.match(science.message, /amygdala/)
  assert.match(science.message, /bul0000410/)
  assert.equal(science.openId, undefined)
  assert.equal(reply('Yes, show me', memories, later, science.pending).openId, memory.id)
  assert.equal(reply('Not now', memories, later, science.pending).openId, undefined)
  const specific = reply('It’s a certain feature', memories, later, ask.pending)
  assert.equal(specific.pending, null)
  assert.doesNotMatch(specific.message, /Thursday/)
})

test('no pattern claims without matching data', () => {
  for (const snapshot of [null, demoContext(), { ...later, reflections: [] }, { ...later, sleepHours: null }]) {
    const ask = reply(concern, [memory], snapshot)
    const next = reply('just a feeling', [memory], snapshot, ask.pending)
    assert.doesNotMatch(next.message, /Did you notice/)
  }
})

test('no recall offer without a positive related memory', () => {
  for (const memories of [[], [earrings], [{ ...memory, text: 'They did not like Resoma.' }]]) {
    const ask = reply(concern, memories, later)
    const pattern = reply('just a feeling', memories, later, ask.pending)
    assert.equal(reply('No', memories, later, pattern.pending).pending, null)
  }
})

test('find an explicitly requested topic independent of concerns or demo data', () => {
  const memories = [memory, earrings]
  const offer = reply('Show me my earrings', memories)
  assert.equal(reply('Yes', memories, null, offer.pending).openId, earrings.id)
})

const alex = [
  { id: 'lake', title: 'Lake Day', date: '2026-04-12', text: 'Alex and I spent the afternoon at the lake.', topics: ['Relationship'], people: ['Alex'], mood: 'good' },
  { id: 'cancelled', title: 'Cancelled Again', date: '2026-04-27', text: 'Alex cancelled our plans again and didn’t answer my messages.', topics: ['Relationship'], people: ['Alex'], mood: 'hard' },
  { id: 'party', title: 'Laughed At', date: '2026-05-02', text: 'Alex joked about Resoma in front of his friends. I felt small.', topics: ['Relationship', 'Resoma'], people: ['Alex'], mood: 'hard' },
]

test('breakup: offer to put happy memories with that person away, only on consent', () => {
  const offer = reply('Alex and I broke up yesterday.', alex, later)
  assert.equal(offer.pending.kind, 'putaway')
  assert.deepEqual(offer.pending.ids, ['lake'])
  assert.equal(offer.hideIds, undefined)
  assert.deepEqual(reply('Put them away', alex, later, offer.pending).hideIds, ['lake'])
  assert.equal(reply('Keep them', alex, later, offer.pending).hideIds, undefined)
  assert.equal(reply('No', alex, later, offer.pending).hideIds, undefined)
})

test('missing an ex offers the most recent hard memory, never a hidden one', () => {
  const memories = alex.map(m => m.id === 'lake' ? { ...m, hidden: true } : m)
  const offer = reply('I miss Alex so much. Maybe I should text him.', memories, later)
  assert.match(offer.message, /I know you’re sad/)
  assert.match(offer.message, /May 2/)
  assert.equal(offer.pending.id, 'party')
  assert.equal(reply('Yes, show me', memories, later, offer.pending).openId, 'party')
  assert.equal(reply('I miss Alex', [], later).pending, null)
})

test('hidden memories can be brought back', () => {
  const memories = alex.map(m => ({ ...m, hidden: m.id === 'lake' }))
  const offer = reply('Bring back my memories with Alex', memories, later)
  assert.deepEqual(reply('Bring them back', memories, later, offer.pending).restoreIds, ['lake'])
})

test('recognise people by known names and relational phrases', async () => {
  const { peopleIn } = await import('../src/logic.js')
  assert.deepEqual(peopleIn('Alex and I broke up.'), ['Alex'])
  assert.deepEqual(peopleIn('i miss alex', ['Alex']), ['Alex'])
  assert.deepEqual(peopleIn('Lunch with Sam in May. Resoma is great.'), ['Sam'])
  assert.deepEqual(peopleIn('Today I worked on Resoma.'), [])
})

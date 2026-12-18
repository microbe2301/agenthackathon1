import test from 'node:test'
import assert from 'node:assert/strict'
import { demoContext, describeMemory, reply } from '../src/logic.js'

const text = 'Today someone told me they loved that Resoma connects emotions to what’s happening in the body. She said she would use it herself.'
const concern = 'I’m questioning Resoma again. Maybe it’s a stupid idea.'
const later = demoContext(true)
const memory = { id: 'memory', text, ...describeMemory(text), date: demoContext().date }
const earrings = { id: 'earrings', text: 'Someone complimented my Chativity earrings.' }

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

test('show dated evidence, offer a relevant memory, open and quote only on consent', () => {
  const memories = [earrings, memory]
  const offer = reply(concern, memories, later)
  assert.match(offer.message, /May 21.*5.5 h.*7.5 h/)
  assert.match(offer.message, /2 earlier days .*May 6, May 12/)
  assert.match(offer.message, /small sample/)
  assert.equal(offer.openId, undefined)
  assert.equal(offer.highlightId, undefined)
  assert.ok(!offer.message.includes(text))
  const revisited = reply('Yes please!', memories, later, offer.pending)
  assert.equal(revisited.openId, memory.id)
  assert.equal(revisited.highlightId, memory.id)
  assert.ok(revisited.message.includes(text))
  const decline = reply('No, thanks', memories, later, offer.pending)
  assert.equal(decline.pending, null)
  assert.equal(decline.openId, undefined)
  assert.equal(decline.highlightId, undefined)
  assert.ok(!decline.message.includes(text))
})

test('no recall for unrelated, negative, or removed memories', () => {
  for (const memories of [[], [earrings], [{ ...memory, text: 'They did not like Resoma.' }]]) {
    assert.equal(reply(concern, memories, later).pending, null)
  }
  const { pending } = reply(concern, [memory], later)
  assert.equal(reply('Yes', [], later, pending).openId, undefined)
})

test('missing data, duplicate days and unmatched dates cannot support a pattern', () => {
  const [day] = later.history
  for (const snapshot of [
    null, demoContext(), { ...later, sleepHours: null }, { ...later, events: null },
    { ...later, history: [day, day], reflections: Array(4).fill(later.reflections[0]) },
    { ...later, history: later.history.map(record => ({ ...record, date: '2026-03-04' })) },
    { ...later, history: later.history.map(record => ({ ...record, events: null })) },
    { ...later, history: later.history.map(record => ({ ...record, sleepHours: null })) },
  ]) {
    const offer = reply(concern, [memory], snapshot)
    assert.match(offer.message, /isn’t enough/)
    assert.doesNotMatch(offer.message, /earlier days/)
    assert.equal(reply('Revisit memory', [memory], snapshot, offer.pending).openId, memory.id)
  }
})

test('find an explicitly requested topic independent of concerns or demo data', () => {
  const memories = [memory, earrings]
  const offer = reply('Show me my earrings', memories)
  assert.equal(reply('Yes', memories, null, offer.pending).openId, earrings.id)
})

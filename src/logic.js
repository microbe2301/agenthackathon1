// The conversation consumes a dated snapshot. A device adapter can provide
// the same shape, omitting observations it didn't have permission to read.
export function demoContext(later = false) {
  const classes = [
    { title: 'University lectures', start: '09:00', end: '12:00' },
    { title: 'Studio workshop', start: '13:00', end: '16:00' },
    { title: 'Group project', start: '16:30', end: '18:00' },
  ]
  const light = [{ title: 'Design seminar', start: '10:00', end: '11:30' }]
  return {
    demo: true,
    date: later ? '2026-05-21' : '2026-05-14',
    sleepHours: later ? 5.5 : 7.5,
    baseline: 7.5,
    events: later ? classes : light,
    reflections: [
      { date: '2026-05-06', text: 'I’m questioning whether Resoma makes sense.' },
      { date: '2026-05-09', text: 'I felt relaxed on my walk.' },
      { date: '2026-05-12', text: 'I’m having doubts about Resoma.' },
    ],
    history: [
      { date: '2026-05-06', sleepHours: 6, events: classes },
      { date: '2026-05-09', sleepHours: 8, events: light },
      { date: '2026-05-12', sleepHours: 6.5, events: classes },
    ],
  }
}

const categories = [
  ['Resoma', /\bresoma\b/i],
  ['Chativity', /\bchativity\b/i],
  ['Earrings', /\bearrings?\b/i],
  ['Body', /\b(body|physical|breathing)\b/i],
  ['Emotions', /\b(emotions?|emotional|feelings?)\b/i],
  ['University', /\b(uni|university|lectures?|classes?|seminar)\b/i],
  ['Sleep', /\b(sleep|slept|insomnia|nap)\b/i],
  ['Photography', /\b(photos?|pictures?|photography)\b/i],
  ['Friendship', /\bfriends?(ship)?\b/i],
  ['Family', /\b(family|mum|mom|dad|sister|brother|parents?)\b/i],
  ['Nature', /\b(nature|walk|garden|woods|park|hike)\b/i],
  ['Work', /\b(work|meeting|job|office)\b/i],
  ['Music', /\b(music|song|concert|piano|guitar)\b/i],
]

const filler = new Set(('today yesterday tomorrow that this there these they them here someone ' +
  'something anything myself about loved liked feel feeling want would could should were have ' +
  'with like from just what when where which said told again idea stupid questioning doubt ' +
  'doubts maybe show find memory memories remember remind revisit please save time ' +
  'anxious worried about scared difficult overwhelmed feeling concern concerns').split(' '))

function keywords(text) {
  const words = text.toLowerCase().match(/[\p{L}]{4,}/gu) ?? []
  return [...new Set(words.filter(word => !filler.has(word)))]
}

function topicsFor(text) {
  return categories.filter(([, pattern]) => pattern.test(text)).map(([name]) => name)
}

function shorten(text, max) {
  if (text.length <= max) return text
  const part = text.slice(0, max - 1)
  return part.replace(/\s+\S*$/, '') + '…'
}

export function describeMemory(text) {
  const clean = text.trim().replace(/\s+/g, ' ')
  const topics = topicsFor(clean)
  if (!topics.length) {
    for (const word of keywords(clean).slice(0, 3)) {
      topics.push(word[0].toUpperCase() + word.slice(1))
    }
  }
  const summary = shorten(clean.split(/(?<=[.!?])\s/)[0], 120)
  let title = shorten(summary.replace(/[.!?]$/, ''), 36)
  if (topics.includes('Chativity') && topics.includes('Earrings')) title = 'Chativity earrings'
  if (topics.includes('Resoma') && /\b(loved|liked|feedback|complimented)\b/i.test(clean)) {
    title = 'Feedback on Resoma'
  }
  return { title, summary, topics }
}

const doubt = /\b(questioning|doubts?|doubting|stupid|bad idea|unsure|worried|worry|anxious|scared|struggling|sad|overwhelmed|not sure|not good enough|second.guessing)\b/i
const appreciation = /\b(love[ds]?|like[ds]?|great|complimented|proud|happy|beautiful|excited|encouraged|enjoyed|wonderful|grateful)\b/i
const negated = /\b(no|not|never|hardly|barely|\w+n['’]?t|hate[ds]?|dislike[ds]?)\b/i

function relevantMemory(text, memories, positiveOnly) {
  const topics = topicsFor(text)
  const words = keywords(text)
  let best
  let bestScore = 0
  for (const memory of memories) {
    if (positiveOnly && (!appreciation.test(memory.text) || negated.test(memory.text) || doubt.test(memory.text))) continue
    const body = [memory.title, memory.text, ...(memory.topics ?? [])].join(' ')
    const tags = topicsFor(body)
    if (topics.length && !tags.includes(topics[0])) continue
    const tokens = keywords(body)
    const score = topics.filter(topic => tags.includes(topic)).length * 3 +
      words.filter(word => tokens.includes(word)).length
    if (score > bestScore || (score && score === bestScore && memory.date > best.date)) {
      best = memory
      bestScore = score
    }
  }
  return best
}

const dateLabel = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', timeZone: 'UTC',
})

function hasDay(day) {
  return day?.date && Number.isFinite(day.sleepHours) && Array.isArray(day.events)
}

function observations(text, context) {
  const insufficient = 'There isn’t enough matching data to suggest a pattern.'
  if (!hasDay(context) || !Number.isFinite(context.baseline)) return insufficient
  const { date, sleepHours, baseline, events, history = [], reflections = [] } = context
  const count = events.length
  const today = (context.demo ? 'Demo data' : 'Records') + ' for ' + dateLabel(date) +
    ' show ' + count + ' scheduled ' + (count === 1 ? 'event' : 'events') +
    ' and ' + sleepHours + ' h of sleep against a ' + baseline + ' h baseline.'
  const topic = topicsFor(text)[0]
  if (!topic || sleepHours >= baseline || count < 3) return today + ' ' + insufficient

  // Count distinct dates with both observations, not the number of entries.
  const dates = new Set()
  for (const reflection of reflections ?? []) {
    if (reflection.date >= date || !topicsFor(reflection.text).includes(topic) || !doubt.test(reflection.text)) continue
    const day = history?.find(record => record.date === reflection.date)
    if (hasDay(day) && day.sleepHours < baseline && day.events.length >= 3) dates.add(day.date)
  }
  if (dates.size < 2) return today + ' ' + insufficient
  return today + ' On ' + dates.size + ' earlier days (' + [...dates].sort().map(dateLabel).join(', ') +
    '), reflections also mentioned concerns about ' + topic +
    ' alongside at least 3 events and below-baseline sleep. That’s a small sample. It doesn’t tell us what caused these feelings.'
}

const response = (message, extra) => ({ message, pending: null, actions: [], ...extra })
const saveActions = ['Yes, save it', 'No, thanks']
const recallActions = ['Revisit memory', 'No, thanks']

export function reply(text, memories = [], context, pending = null) {
  const input = text.trim()
  const words = input.toLowerCase().replace(/[,!.?]/g, '').replace(/\s+/g, ' ').trim()
  const yes = /^(yes|yeah|yep|sure|okay|ok|go ahead|absolutely)( please| i would| please do)?$/.test(words)
  const command = words.replace(/^(yes |yeah |sure )?(please )?/, '').replace(/ please$/, '')
  const save = /^(save|plant)( it| this| that| this memory| the memory)?( in my garden)?$/.test(command)
  const open = /^(open|revisit|show|read)( me)?( it| that| memory| the memory| that memory)?$/.test(command)
  const no = /^(no|nope|not now|cancel|stop|skip|(i )?(don['’]?t|do not))\b/.test(command)
  if (pending && no) {
    return response(pending.kind === 'save'
      ? 'I won’t save it. What else is on your mind?'
      : 'We can leave that memory be. What feels most uncertain right now?')
  }
  if (pending?.kind === 'save' && (yes || save)) {
    return response('I’ve saved your words in the garden.', { saveText: pending.text })
  }
  if (pending?.kind === 'recall' && (yes || open)) {
    const memory = memories.find(item => item.id === pending.id)
    if (!memory) return response('I can’t find that memory anymore. What would you like to explore?')
    return response('Here are your words:\n\n“' + memory.text + '”', { openId: memory.id, highlightId: memory.id })
  }
  if (pending && /^(maybe|perhaps|not sure|yes but|wait)\b/.test(words)) {
    const saving = pending.kind === 'save'
    return response('We can take our time. Would you like to ' + (saving ? 'save this moment?' : 'open the memory?'), {
      pending, actions: saving ? saveActions : recallActions,
    })
  }
  if (!input || yes || no || save || open) {
    return response('What moment would you like to talk about?')
  }
  const concern = doubt.test(input)
  const request = /\b(revisit|remind me|find|show me|look up|recall|remember when)\b/i.test(input)
  if (concern || request) {
    const memory = relevantMemory(input, memories, concern)
    const intro = concern ? 'That sounds difficult. ' + observations(input, context) + '\n\n' : ''
    if (!memory) {
      return response(intro + (concern
        ? 'I didn’t find a clear match in your garden. What part feels hardest?'
        : 'I didn’t find a matching memory. Could you give me another detail?'))
    }
    return response(intro + 'Would you like to revisit “' + memory.title + '”?', {
      pending: { kind: 'recall', id: memory.id }, actions: recallActions,
    })
  }
  if (input.endsWith('?')) return response('I can listen or help you find a memory. What would you like to explore?')
  return response('That sounds like a meaningful moment. Would you like me to save it in your garden?', {
    pending: { kind: 'save', text: input }, actions: saveActions,
  })
}

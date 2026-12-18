// The conversation consumes a dated snapshot. A device adapter can provide
// the same shape, omitting observations it didn't have permission to read.
export function demoContext(later = false) {
  // Fictional demo week. Thursdays are the long uni day, and Wednesday nights
  // usually run late, so Thursday sleep is short.
  const thursday = [
    { title: 'University lectures', start: '09:00', end: '12:00' },
    { title: 'Anatomy lab', start: '13:00', end: '16:00' },
    { title: 'Study group', start: '16:30', end: '18:00' },
  ]
  const light = [{ title: 'Design seminar', start: '10:00', end: '11:30' }]
  const lateWednesday = title => [{ title: 'Seminar', start: '14:00', end: '16:00' }, { title, start: '19:00', end: '00:30' }]
  return {
    demo: true,
    date: later ? '2026-05-21' : '2026-05-18',
    sleepHours: later ? 5.5 : 7.5,
    baseline: 7.5,
    events: later ? thursday : light,
    reflections: [
      { date: '2026-04-30', text: 'I’m questioning whether Resoma makes sense.' },
      { date: '2026-05-07', text: 'I’m having doubts about Resoma again.' },
      { date: '2026-05-09', text: 'I felt relaxed on my walk.' },
      { date: '2026-05-14', text: 'Not sure Resoma is going anywhere.' },
    ],
    history: [
      { date: '2026-04-29', sleepHours: 7.5, events: lateWednesday('Dinner with friends') },
      { date: '2026-04-30', sleepHours: 5.5, events: thursday },
      { date: '2026-05-06', sleepHours: 7, events: lateWednesday('Startup networking event') },
      { date: '2026-05-07', sleepHours: 6, events: thursday },
      { date: '2026-05-09', sleepHours: 8, events: light },
      { date: '2026-05-13', sleepHours: 7.5, events: lateWednesday('Hackathon kick-off') },
      { date: '2026-05-14', sleepHours: 5.5, events: thursday },
      { date: '2026-05-20', sleepHours: 7, events: lateWednesday('Founders meetup') },
    ],
  }
}

const categories = [
  ['Resoma', /\b(resoma|start[\s-]?up|my company|my app|my project|my business|my idea)\b/i],
  ['ChatGPT', /\bchat ?gpt\b/i],
  ['Relationship', /\b(boyfriend|girlfriend|partner|relationship|broke up|break ?up|anniversary|dating|ex)\b/i],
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

export function describeMemory(text, known = []) {
  const clean = text.trim().replace(/\s+/g, ' ')
  const topics = topicsFor(clean)
  if (!topics.length) {
    for (const word of keywords(clean).slice(0, 3)) {
      topics.push(word[0].toUpperCase() + word.slice(1))
    }
  }
  const summary = shorten(clean.split(/(?<=[.!?])\s/)[0], 120)
  let title = shorten(summary.replace(/[.!?]$/, ''), 36)
  if (topics.includes('ChatGPT') && topics.includes('Earrings')) title = 'ChatGPT Earrings'
  if (topics.includes('Resoma') && /\b(loved|liked|feedback|complimented)\b/i.test(clean)) {
    title = 'Resoma Praise'
  }
  const mood = hardMoment.test(clean) ? 'hard' : appreciation.test(clean) ? 'good' : 'neutral'
  return { title, summary, topics, people: peopleIn(clean, known), mood }
}

// People: names already known from the garden, plus capitalised names in a
// relational phrase ("with Alex", "Alex and I", "my boyfriend Sam").
const notNames = new Set(('I Resoma Garden ChatGPT Today Yesterday Tomorrow Monday Tuesday Wednesday Thursday ' +
  'Friday Saturday Sunday January February March April May June July August September October November ' +
  'December He She We They It My Our The This That Someone Maybe Mazed English Uni University').split(' '))
const relational = /\b(?:with|and|met|miss|missing|text|texted|call|called|told|from|boyfriend|girlfriend|friend|partner|ex|mum|mom|dad|sister|brother)\s+([A-Z][a-z]{1,})\b|\b([A-Z][a-z]{1,})\s+and\s+I\b/g
export function peopleIn(text, known = []) {
  const found = new Set()
  for (const name of known) {
    if (new RegExp('\\b' + name.replace(/[^\p{L}]/gu, '') + '\\b', 'iu').test(text)) found.add(name)
  }
  for (const match of text.matchAll(relational)) {
    const name = match[1] || match[2]
    if (name && !notNames.has(name)) found.add(name)
  }
  return [...found]
}
export const knownPeople = memories => [...new Set(memories.flatMap(m => m.people ?? []))]

const doubt = /\b(questioning|doubts?|doubting|stupid|bad idea|unsure|worried|worry|anxious|scared|struggling|sad|overwhelmed|not sure|not good enough|second.guessing)\b/i
const hardMoment = /\b(cancell?ed|ignored|didn['’]?t answer|felt small|hurt me|yelled|lied|always the one|made fun|laughed at|alone|cried|fight|argued)\b/i
const appreciation = /\b(love[ds]?|like[ds]?|great|complimented|proud|happy|beautiful|excited|encouraged|enjoyed|wonderful|grateful)\b/i
const negated = /\b(no|not|never|hardly|barely|\w+n['’]?t|hate[ds]?|dislike[ds]?)\b/i

function relevantMemory(text, memories, positiveOnly) {
  const topics = topicsFor(text)
  const words = keywords(text)
  let best
  let bestScore = 0
  for (const memory of memories) {
    if (positiveOnly && (memory.mood === 'hard' || !appreciation.test(memory.text) || negated.test(memory.text) || doubt.test(memory.text))) continue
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

// Natural-language observations from the context snapshot. Returns '' when
// there is nothing worth mentioning, so the reply never sounds like a report.
const numberWords = ['no', 'one', 'two', 'three', 'four', 'five', 'six']
const say = n => numberWords[n] ?? String(n)
const hours = n => (Number.isInteger(n) ? say(n) : String(n).replace('.5', ' and a half')) + ' hours'

function observations(text, context) {
  if (!hasDay(context) || !Number.isFinite(context.baseline)) return ''
  const { date, sleepHours, baseline, events, history = [], reflections = [] } = context
  const count = events.length
  const short = sleepHours < baseline
  if (!short && count < 3) return ''
  const missing = baseline - sleepHours
  const today = short && count >= 3
    ? 'You only slept about ' + hours(sleepHours) + ' last night, ' + hours(missing) + ' less than usual, and today you had ' + say(count) + ' things back to back.'
    : short ? 'You only slept about ' + hours(sleepHours) + ' last night, ' + hours(missing) + ' less than usual.'
    : 'You had ' + say(count) + ' things back to back today.'
  const topic = topicsFor(text)[0]
  if (!topic || !short || count < 3) return today

  // Count distinct dates with both observations, not the number of entries.
  const dates = new Set()
  for (const reflection of reflections ?? []) {
    if (reflection.date >= date || !topicsFor(reflection.text).includes(topic) || !doubt.test(reflection.text)) continue
    const day = history?.find(record => record.date === reflection.date)
    if (hasDay(day) && day.sleepHours < baseline && day.events.length >= 3) dates.add(day.date)
  }
  if (dates.size < 2) return today
  const list = [...dates].sort().map(dateLabel)
  return today + ' And it’s not the first time: on ' + list.slice(0, -1).join(', ') + ' and ' + list.at(-1) +
    ' you had the same doubts about ' + topic + ', both times after a short night and a packed day.'
}

function scienceNote(context) {
  const short = hasDay(context) && Number.isFinite(context.baseline) && context.sleepHours < context.baseline
  const opener = short
    ? 'After a night like yours, that makes a lot of sense. '
    : 'Here’s something that helps explain it. '
  return opener + 'When you’re short on sleep, the amygdala, your brain’s alarm system, reacts much more strongly to negative thoughts. ' +
    'At the same time, its connection to the prefrontal cortex, the part that usually puts things into perspective, gets weaker. ' +
    'So a doubt can feel a lot bigger and more final than it really is. Your doubts still count, a tired brain just turns the volume up.\n\n' +
    'Source: Yoo et al. (2007), Current Biology. ' + SCIENCE_SOURCE
}

const weekday = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
const dayBefore = iso => new Date(Date.parse(iso + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10)
const lastEnd = events => events.map(e => e.end).sort((a, b) => (a < '06:00' ? '24' + a : a).localeCompare(b < '06:00' ? '24' + b : b)).at(-1)
function clock(t) {
  const [h, m] = t.split(':').map(Number)
  if (h === 0) return m === 30 ? 'half past midnight' : m ? '12:' + String(m).padStart(2, '0') + ' am' : 'midnight'
  const hour = h % 12 || 12
  return hour + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm')
}
const late = events => { const end = lastEnd(events ?? []); return end && (end < '06:00' || end >= '23:00') ? end : null }

// Looks for a recurring situation behind a doubt: same weekday, short sleep,
// late evening before. Returns null if the data doesn't show it.
function recurringPattern(topic, context) {
  if (!hasDay(context) || !Number.isFinite(context.baseline)) return null
  const { date, sleepHours, baseline, events, history = [], reflections = [] } = context
  const today = weekday(date)
  const earlier = [...new Set((reflections ?? [])
    .filter(r => r.date < date && weekday(r.date) === today && topicsFor(r.text).includes(topic) && doubt.test(r.text))
    .map(r => r.date))].sort()
  if (earlier.length < 2) return null
  const yesterday = history.find(d => d.date === dayBefore(date))
  return { today, earlier, sleepHours, baseline, events, yesterday, lateEnd: late(yesterday?.events) }
}

function patternMessage(p) {
  const lines = ['Okay, honestly? I’ve seen this before. I had a look at your calendar and your sleep.']
  if (p.events.length >= 3) {
    const first = p.events.map(e => e.start).sort()[0]
    lines.push('On ' + p.today + 's you have your long uni day, today from ' + clock(first).replace(' am', '') + ' until ' + clock(lastEnd(p.events)).replace(' pm', '') + '.')
  }
  if (p.lateEnd) {
    const event = p.yesterday.events.find(e => e.end === p.lateEnd)
    lines.push('And on ' + weekday(p.yesterday.date) + ' nights you’re usually out late. Yesterday it was the ' + event.title.toLowerCase() + ' until ' + clock(p.lateEnd) + '.')
  }
  if (p.sleepHours < p.baseline) {
    lines.push('So last night you only got about ' + hours(p.sleepHours) + ' of sleep, ' + hours(p.baseline - p.sleepHours) + ' less than usual.')
  }
  const dates = p.earlier.map(dateLabel)
  return lines.join(' ') + '\n\nAnd here’s a fun fact: the last ' + say(dates.length) + ' ' + p.today + 's, ' +
    dates.slice(0, -1).join(', ') + ' and ' + dates.at(-1) + ', you doubted Resoma too. Did you notice that?'
}

export const SCIENCE_SOURCE = 'https://doi.org/10.1016/j.cub.2007.08.007'
export const META_SOURCE = 'https://doi.org/10.1037/bul0000410'
function stateScience() {
  return 'And it makes sense. A big 2024 meta-analysis of more than 50 years of sleep experiments found that even shorter nights, not just all-nighters, make emotions harder to handle. ' +
    'Brain scans show why: after sleep loss, the amygdala, your brain’s alarm system, reacts more strongly, and the prefrontal cortex, the part that keeps things in perspective, has less grip on it. ' +
    'So you’re probably more worried than usual today.'
}
const SOURCES = '\n\nSources: Palmer et al. (2024), Psychological Bulletin ' + META_SOURCE + ' · Yoo et al. (2007), Current Biology ' + SCIENCE_SOURCE

// Pick a phrasing variant deterministically, so replies don't sound canned.
const vary = (text, options) => options[[...text].reduce((n, c) => n + c.charCodeAt(0), 0) % options.length]

const response = (message, extra) => ({ message, pending: null, actions: [], ...extra })
const saveActions = ['Yes, save it', 'No, thanks']
const recallActions = ['Yes, show me', 'Not now']
const scienceAction = 'Why could that be?'
const breakup = /\b(broke up|break ?up|breaking up|split up|we['’]?re done|ended things|dumped|left me|it['’]?s over)\b/i
const longing = /\b(miss|missing|text him|text her|call him|call her|get back together|go back to|want (him|her) back|still love)\b/i
const restoreAsk = /\b(bring back|restore|unhide|show again)\b/i
const plural = (n, word) => n + ' ' + (n === 1 ? word : word.replace(/y$/, 'ie') + 's')
const newestFirst = (a, b) => b.date.localeCompare(a.date)

export function reply(text, allMemories = [], context, pending = null) {
  const memories = allMemories.filter(m => !m.hidden)
  const input = text.trim()
  const words = input.toLowerCase().replace(/[,!.?]/g, '').replace(/\s+/g, ' ').trim()
  const yes = /^(yes|yeah|yep|sure|okay|ok|go ahead|absolutely)( please| i would| please do)?$/.test(words)
  const command = words.replace(/^(yes |yeah |sure )?(please )?/, '').replace(/ please$/, '')
  const save = /^(save|plant)( it| this| that| this memory| the memory)?( in my garden)?$/.test(command)
  const open = /^(open|revisit|show|read|remind)( me)?( it| that| memory| the memory| that memory)?$/.test(command)
  const no = /^(no|nope|not now|cancel|stop|skip|(i )?(don['’]?t|do not))\b/.test(command)
  if (pending?.kind === 'clarify') {
    const specific = /\b(feature|specific|real|issue|problem|users?|investors?|money|competition|market|pricing|code|bug|team)\b/i.test(input) && !/\b(just|only)\b.*\bfeel/i.test(input)
    if (!specific && /\b(feels?|feeling|feelings|just|mood|perspective|no|nah|not really|nothing|vibe|gut|don['’]?t know|dunno|no idea|not sure|idk|emotional|in my head)\b/i.test(input)) {
      const p = recurringPattern(pending.topic, context)
      if (p) return response(patternMessage(p), { pending: { kind: 'noticed', topic: pending.topic }, actions: ['No, I didn’t', 'Yes, kind of'] })
      return response('Okay. Your sleep and calendar look pretty normal today, so maybe this one is worth taking seriously. What’s behind the feeling?')
    }
    return response('Okay, then let’s take it seriously. What’s bugging you most about it?')
  }
  if (pending?.kind === 'noticed') {
    const noticed = /^(yes|yeah|yep|kind of|sort of|a bit|maybe|i did|actually yes)/i.test(words)
    const opener = noticed ? 'Yeah, I thought you might have felt it.' : 'Honestly, most people don’t. It’s easy to miss from the inside.'
    const memory = relevantMemory(pending.topic, memories, true)
    const close = '\n\nSo maybe it’s not ' + pending.topic + '. Maybe it’s just your state today.'
    if (!memory) return response(opener + ' ' + stateScience() + close + ' Be gentle with yourself tonight.' + SOURCES)
    const told = !memory.people?.length && /\b(someone|she|he)\b/i.test(memory.text)
    const offer = told ? 'Want to hear what someone told you about it on ' + dateLabel(memory.date) + '?' : 'Want me to remind you of something from ' + dateLabel(memory.date) + '?'
    return response(opener + ' ' + stateScience() + close + ' ' + offer + SOURCES, { pending: { kind: 'recall', id: memory.id, offer }, actions: recallActions })
  }
  if (pending && no) {
    return response(pending.kind === 'save'
      ? 'I won’t save it. What else is on your mind?'
      : 'We can leave that memory be. What feels most uncertain right now?')
  }
  if (pending?.kind === 'save' && (yes || save)) {
    return response('Done, it’s in your garden now.', { saveText: pending.text })
  }
  if (pending?.kind === 'recall' && (yes || open)) {
    const memory = memories.find(item => item.id === pending.id)
    if (!memory) return response('I can’t find that memory anymore. What would you like to explore?')
    return response('Here’s what you wrote on ' + dateLabel(memory.date) + ':\n\n“' + memory.text + '”', { openId: memory.id, highlightId: memory.id })
  }
  if (pending?.kind === 'recall' && /\b(why|science|research|explain|study|note)\b/.test(words)) {
    return response(scienceNote(context) + '\n\n' + (pending.offer || 'Want me to show you that memory?'), { pending, actions: recallActions })
  }
  if (pending?.kind === 'putaway') {
    if (yes || /^put (them |it )?away/.test(command)) {
      return response('Done. I’ve tucked them away safely, and you can bring them back whenever you’re ready.', { hideIds: pending.ids })
    }
    if (no || /^keep/.test(command)) {
      return response('Okay, they stay. Do you want to talk about what happened?')
    }
  }
  if (pending?.kind === 'restore' && (yes || /^bring (them |it )?back/.test(command))) {
    return response('They’re back in your garden.', { restoreIds: pending.ids })
  }
  if (pending && /^(maybe|perhaps|not sure|yes but|wait)\b/.test(words)) {
    const saving = pending.kind === 'save'
    return response('We can take our time. Would you like to ' + (saving ? 'save this moment?' : 'open the memory?'), {
      pending, actions: saving ? saveActions : recallActions,
    })
  }
  const people = peopleIn(input, knownPeople(allMemories))
  if (restoreAsk.test(input) && /\bmemor/i.test(input)) {
    const hidden = allMemories.filter(m => m.hidden && (!people.length || people.some(p => m.people?.includes(p))))
    if (!hidden.length) return response('There are no memories put away right now.')
    return response('Want me to bring back ' + plural(hidden.length, 'memory') + ' you put away?', {
      pending: { kind: 'restore', ids: hidden.map(m => m.id) }, actions: ['Bring them back', 'No, thanks'],
    })
  }
  if (breakup.test(input)) {
    const person = people[0]
    const good = person ? memories.filter(m => m.people?.includes(person) && m.mood === 'good') : []
    const name = person ? ' with ' + person : ''
    if (!good.length) {
      return response('I’m so sorry. That really hurts, even when it’s the right call. I’m here. What feels heaviest right now?')
    }
    return response('I’m so sorry. That really hurts, even when it’s the right call. Seeing your happy memories' + name +
      ' right now might make it worse. Want me to put them away for a while? I won’t delete them.', {
      pending: { kind: 'putaway', person, ids: good.map(m => m.id) }, actions: ['Put them away', 'Keep them'],
    })
  }
  if (people.length && longing.test(input)) {
    const person = people[0]
    const hard = memories.filter(m => m.people?.includes(person) && m.mood === 'hard').sort(newestFirst)
    if (!hard.length) {
      return response('Of course you miss ' + person + '. What do you miss most right now?')
    }
    return response('I know you’re sad, and missing ' + person + ' makes complete sense. Missing someone doesn’t mean the decision was wrong. ' +
      'But on ' + dateLabel(hard[0].date) + ' you wrote something down that you might want to hear again before you text him.', {
      pending: { kind: 'recall', id: hard[0].id }, actions: recallActions,
    })
  }
  if (!input || yes || no || save || open) {
    return response('What moment would you like to talk about?')
  }
  if (!pending && /^(hi|hey|hello|hallo)?\W*(can you hear me|are you there|hello|hi|hey|hallo)\W*$/i.test(input)) {
    return response('Yes, I can hear you. How are you feeling tonight?')
  }
  if (!pending && !doubt.test(input) && /\b(tired|exhausted|drained|not great|not good|meh|okay i guess|bit off|long day|kind of down|stressed)\b/i.test(input)) {
    return response(vary(input, ['That sounds like a long day. Is something on your mind?', 'Mm, I hear you. Anything in particular weighing on you?']))
  }
  const concern = doubt.test(input) || /\b(doubting|doubt|unsure about|questioning|not sure about|losing faith|give up on)\b/i.test(input)
  const doubtTopic = concern && topicsFor(input).find(t => t === 'Resoma')
  if (doubtTopic) {
    return response(vary(input, ['Oh no, that sounds tough.', 'Oh no. That’s a heavy feeling.']) +
      ' Do you think it’s a real issue, like a certain feature, or is it more of a feeling today?', {
      pending: { kind: 'clarify', topic: doubtTopic }, actions: ['Just a feeling', 'Something specific'],
    })
  }
  const request = /\b(revisit|remind me|find|show me|look up|recall|remember when)\b/i.test(input)
  if (concern || request) {
    const memory = relevantMemory(input, memories, concern)
    const seen = concern ? observations(input, context) : ''
    const intro = concern ? 'That sounds really hard. ' + (seen ? seen + '\n\n' : '') : ''
    if (!memory) {
      return response(intro + (concern
        ? 'What part of it feels heaviest right now?'
        : 'I couldn’t find that one. Can you tell me a bit more about it?'))
    }
    const when = dateLabel(memory.date)
    const told = concern && !memory.people?.length && /\b(someone|she|he)\b/i.test(memory.text)
    const offer = told ? 'Want me to remind you what someone told you on ' + when + '?'
      : vary(memory.id, ['Want me to remind you of something from ' + when + '?', 'Can I show you something you saved on ' + when + '?'])
    const alternative = told ? 'I can remind you what someone told you on ' + when + '.' : 'I can show you something from ' + when + '.'
    if (!concern) return response('I think I know the one. ' + offer, { pending: { kind: 'recall', id: memory.id, offer }, actions: recallActions })
    return response(intro + (seen ? 'Want to know why it might hit harder today? Or ' + alternative : offer), {
      pending: { kind: 'recall', id: memory.id, offer }, actions: seen ? [scienceAction, ...recallActions] : recallActions,
    })
  }
  if (input.endsWith('?')) return response('I can listen or help you find a memory. What would you like to explore?')
  return response(vary(input, [
    'That sounds like a really special moment. Should I keep it in your garden?',
    'Oh, I love that. Want me to save it in your garden?',
    'That’s worth remembering. Shall I plant it in your garden?',
  ]), {
    pending: { kind: 'save', text: input }, actions: saveActions,
  })
}

// ---------------------------------------------------------------------------
// Briefing for the live voice agent (Mazed). The agent gets facts, not
// scripts, so it can respond to whatever the user actually says.
const span = e => e.start + '–' + e.end + ' ' + e.title
export function agentBriefing(context, allMemories = []) {
  const lines = []
  if (hasDay(context)) {
    const { date, sleepHours, baseline, events, history = [], reflections = [] } = context
    lines.push('TODAY: ' + weekday(date) + ', ' + dateLabel(date) + (context.demo ? ' (fictional demo data)' : ''))
    lines.push('Sleep last night: ' + sleepHours + ' h (usual: ' + baseline + ' h).')
    lines.push('Calendar today: ' + (events.length ? events.map(span).join('; ') : 'nothing scheduled') + '.')
    const yesterday = history.find(d => d.date === dayBefore(date))
    if (yesterday) lines.push('Yesterday (' + weekday(yesterday.date) + '): ' + yesterday.events.map(span).join('; ') + '.')
    lines.push('', 'EARLIER DAYS (sleep = the night before that day):')
    for (const day of [...history].sort((a, b) => a.date.localeCompare(b.date))) {
      const note = reflections.find(r => r.date === day.date)
      lines.push('- ' + weekday(day.date) + ' ' + dateLabel(day.date) + ': sleep ' + day.sleepHours + ' h; ' +
        day.events.map(span).join('; ') + (note ? '; journal: "' + note.text + '"' : ''))
    }
    const pattern = recurringPattern('Resoma', context)
    if (pattern) {
      lines.push('', 'PATTERN YOU NOTICED: the user doubted Resoma on the last ' + pattern.earlier.length + ' ' + pattern.today + 's (' +
        pattern.earlier.map(dateLabel).join(', ') + '). Each time: long uni day on Thursday, short sleep, and a late Wednesday night before. Today is the same situation.')
    }
  }
  const visible = allMemories.filter(m => !m.hidden)
  const away = allMemories.filter(m => m.hidden)
  lines.push('', 'MEMORY GARDEN (id | date | title | people | mood | the user’s own words):')
  for (const m of visible) {
    lines.push('- ' + m.id + ' | ' + dateLabel(m.date) + ' | ' + m.title + ' | ' + ((m.people ?? []).join(', ') || '-') + ' | ' + (m.mood ?? 'neutral') + ' | "' + m.text + '"')
  }
  if (away.length) lines.push('Put away for now (hidden, not deleted): ' + away.map(m => m.title + ' (' + (m.people ?? []).join(', ') + ')').join('; '))
  return lines.join('\n')
}

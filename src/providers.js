// Context providers
// =================
// The conversation logic (src/logic.js → reply) consumes one dated snapshot:
//
//   {
//     demo: boolean,            // true = fictional data, shown with a "Demo data" label
//     date: 'YYYY-MM-DD',
//     sleepHours: number,       // last night's sleep
//     baseline: number,         // the user's usual sleep
//     events: [{ title, start, end }],          // today's calendar
//     history: [{ date, sleepHours, events }],  // earlier days
//     reflections: [{ date, text }],            // earlier journal entries
//   }
//
// Any field a provider has no permission for must be left out. The logic then
// says there isn't enough data instead of guessing.
//
// The hackathon build uses demoProvider only. It returns fictional sleep,
// calendar and reflection records, and the UI labels them as demo data.

import { demoContext } from './logic'

export const demoProvider = {
  id: 'demo',
  label: 'Demo data',
  load: ({ later = false } = {}) => demoContext(later),
}

// Health Connect / calendar integration point (NOT implemented yet)
// -----------------------------------------------------------------
// Android Health Connect cannot be read from a web page. A future Android
// build (e.g. a Capacitor or React Native wrapper) would implement this
// provider with:
//   - Health Connect SleepSessionRecord (permission: READ_SLEEP) → sleepHours, history[].sleepHours
//   - CalendarContract.Events (permission: READ_CALENDAR)        → events, history[].events
//   - the garden's own saved memories                            → reflections
// Until then it reports itself as unavailable and the app falls back to demo data.
export const healthConnectProvider = {
  id: 'health-connect',
  label: 'Health Connect',
  available: () => false,
  load: () => { throw new Error('Health Connect is not connected in the web demo.') },
}

const providers = [healthConnectProvider, demoProvider]

export function loadContext(options) {
  const provider = providers.find(p => !p.available || p.available())
  return provider.load(options)
}

# Resoma Garden – notes for coding agents

Hackathon prototype. Single-user, English, runs locally (Vite + a Python LiveKit worker).

## Map
- `agent.py` – LiveKit Agents worker using the **Mazed Percept-1** realtime voice model. Forwards each utterance to the browser via the `resoma.reflect` RPC.
- `src/logic.js` – conversation rules: saving with consent, relevant-memory recall, cautious pattern observations, science note with source, breakup flow (put happy memories with a person away, offer hard memories when the user misses them), people recognition.
- `src/providers.js` – **context data layer.** `demoProvider` (fictional sleep/calendar/reflections, labelled "Demo data" in the UI) and `healthConnectProvider`, the documented integration point for Android Health Connect + device calendar. The Health Connect provider is **not implemented**; the web demo always uses demo data.
- `src/storage.js` – IndexedDB memory store with fictional seed memories (incl. the "Alex" relationship demo).
- `server/token.js` – LiveKit room token + agent dispatch (`percept-test`). `server/memory.js` – AI title/summary/people/mood via LiveKit Inference.
- `src/Talk.jsx`, `src/Memory.jsx`, `src/main.jsx` – UI.

## Rules
- Never claim a real health or calendar integration exists. Demo data must stay labelled.
- Never diagnose; observations use cautious language and dated counts.
- Secrets live in `keys.txt`/`.env` (git-ignored). Never put them in frontend code.

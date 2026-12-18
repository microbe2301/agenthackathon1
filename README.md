# Resoma Garden

A single-user, English-language reflection demo. Use fictional details.
The garden, journal, search, editing and photo upload work without a backend
account. See [VOICE.md](VOICE.md) for private LiveKit and Mazed setup, including
Windows instructions and the limitations of browser voice.

## Start

Use Node.js 22.12+ from this directory. Run `npm ci`, then `npm run dev`.
Open the local address printed by Vite. For a production build run
`npm run build` then `npm run preview`. Only serve the demo to trusted users.

For live voice on Windows, follow the [PowerShell setup](VOICE.md#windows-powershell).
Stop other `percept-test` workers first. Once pip has finished installing,
run `.\.venv\Scripts\python.exe agent.py start` in a separate terminal.
Allow about a minute for the worker to warm up before calling.

## Walkthrough

1. Choose **Talk to Resoma**. Tap the demo prompt to fill the input and send it,
   or use the mic in a compatible browser. Review the wording. **Yes, save it**
   creates the flower. Closing the conversation discards the pending request.
2. Reload the page. Select **Jump to another demo day** and open **Today’s context**.
   Sleep, calendar and previous reflections use fictional dates in May 2026.
3. Talk again and send the new example about doubting Resoma. Check the dated
   observations, decline, or choose **Revisit memory**. Close the card to see
   the highlighted flower. A matching positive memory must already exist.
4. Open **Chativity earrings** and add a photo. Try editing the text, finding it
   from **Memories**, then deleting it. Older garden pages are reachable via
   the arrow buttons when there are more than five flowers.

Memories and photos persist in this browser's IndexedDB for this origin only.
They are not encrypted, synced or backed up. Clearing site data removes them
and restores the fictional initial garden. The five seeded examples and the two
demo days are sample content. There is no live calendar or Health Connect access.
A future provider should map permissioned data to the snapshot in
`src/logic.js`, leaving missing fields absent. Local conversation uses keyword
matching and templates, not a medical assessment. The demo omits neuroscience
claims pending source verification.

## Tests

- `npm test` exercises dates, data gaps, relevance, consent and signed LiveKit grants.
- `npm run test:e2e` exercises the browser flows. Uses system Chromium on Linux
  when available. Else run `npx playwright install chromium` first.
- See [VOICE.md](VOICE.md) for the offline worker tests and live verification.


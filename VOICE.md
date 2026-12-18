# English voice demo

## Mazed and LiveKit setup

The Python worker uses the Mazed realtime model with the Sophie voice. Mazed
handles the audio pipeline. LiveKit connects one browser and its agent in a
new room for each conversation. Use a private development machine with Python
3.10+ and Node.js 22.12+.

1. Use credentials for the Mazed integration and a LiveKit project that can
   run the supplied Percept setup. Allow HTTPS to `percept.mazed.ai` for the
   plugin download and allow your project's LiveKit signaling, media, and
   Mazed service traffic.
2. In the repository root, prepare both runtimes.

   ```sh
   npm ci
   python3 -m venv .venv
   .venv/bin/python -m pip install -r requirements.txt
   .venv/bin/python -m pip check
   ```

3. Put the four required values shown in `.env.example` in server environment
   variables or a private `.env` or `keys.txt` file, one KEY=value per line.
   Use the same values for both processes. Process variables take priority,
   then `.env`, then `keys.txt`. Use a bare `wss://` project URL for
   `LIVEKIT_URL`. Leave `MAZED_API_URL` unset unless your provider specifies
   an override. Restart both processes after changing settings. Never commit
   credentials, paste them in chat, or use a `VITE_` prefix for secrets.
4. Wait for installation to finish successfully and stop all other workers named
   `percept-test` on this project. In one terminal run `.venv/bin/python agent.py start`.
   In another run `npm run dev`. Keep both running. Static hosting alone cannot issue room
   tokens. The Vite token endpoint is for a trusted private demo only.
   Authenticate and rate-limit token issuance before any public deployment.
5. Allow about a minute for the first worker to warm up. Look for both
   `Resoma voice worker ready` and `registered worker` in the agent terminal.
   On localhost or HTTPS, choose **Talk to Resoma**, then **Call with Mazed**, allow the microphone
   when prompted, and speak English. The app checks whether all four server
   settings are present and whether the URL looks valid. Only an actual call
   can verify the worker, credentials, permissions, and provider connection.

### Windows PowerShell

Before starting, stop all other `percept-test` workers on this LiveKit project,
including any running example agent. Press Ctrl+C in each of their terminals.
LiveKit can send the call to any worker registered under that name.

To update an existing copy, stop the web server and extract the ZIP directly
into `Documents\Resoma-Garden`. Replace the project files when prompted.
The ZIP excludes `keys.txt`, `.env` and `.venv`. If you already installed the
dependencies, skip to **Start the app**.

**First installation**

For a fresh setup, prefer the [python.org Windows installer](https://www.python.org/downloads/windows/)
for Python 3.12. It can start workers faster than the Microsoft Store build.
Use `python` directly in PowerShell, including with Store Python.

```powershell
Set-Location "$env:USERPROFILE\Documents\Resoma-Garden"
npm ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pip check
```

Wait until pip finishes successfully and `pip check` reports no broken
requirements. Starting earlier can cause `ModuleNotFoundError: livekit`.
Use the settings in step 3 above. If you already have the four values in
your example's `keys.txt`, copy that file beside `agent.py` during first setup.

**Start the app**

In the first PowerShell terminal run

```powershell
Set-Location "$env:USERPROFILE\Documents\Resoma-Garden"
.\.venv\Scripts\python.exe agent.py start
```

In a second terminal in the same folder run `npm run dev`. Open the local
address Vite prints. Give the worker about one minute before the first call
and check for the two log messages in step 5. Both `start` and `dev` keep
one idle worker warm. Use `start` for live tests.

After the room connects and the microphone is enabled, the browser waits up
to 120 seconds for the agent and audio together. “Waiting for the voice agent”
means the worker has yet to join. “Waiting for audio” means the worker joined
and playback is pending. “Live with Mazed” indicates playback is ready.

## How to verify

The server issues a short-lived participant token and dispatches
`percept-test`. The worker asks the model to forward each utterance verbatim
to the browser's `resoma.reflect` RPC and read its response aloud. Model
tool arguments can differ from speech, so review the wording and tap to
confirm a save or revisit. The browser handles the garden state.

Use fictional details. Audio and conversation content, including relevant
memory wording, can be processed by external services. For a live test,
describe a compliment about Resoma. Check that the displayed text matches
your words and that no flower appears until you confirm. Confirm once, reload,
jump to the other demo day, and express doubts about Resoma. Check the
highlighted flower, decline a revisit, then try again and confirm opening
the matching memory. End the call and check the microphone indicator.

For an offline check of the actual LiveKit tool with a simulated browser:

```sh
.venv/bin/python -m unittest discover -s test -p test_agent.py -v
```

These tests verify RPC forwarding and error handling. The Mazed plugin,
model's tool behavior, and live audio still require testing with access
and credentials.

## Fallback

Codex Cloud verified the LiveKit login, agent dispatch and a Percept-1 test
session. The media connection timed out in the cloud browser and Python
worker. The browser reported TURN error 701 on TLS port 443. For a live demo,
run both processes on a machine that can reach LiveKit's media servers.
See the Windows PowerShell steps above if you already have a local key file.

Typed conversation works independently. Where browser speech is available,
the Web Speech API can transcribe a single English utterance per microphone
activation and play responses using available device voices. Browser speech
may send audio or text to an external service. Some browsers expose the API
without a working microphone, speech service, or playback voice.

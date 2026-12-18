"""English Resoma voice worker for a single-user LiveKit room."""

import json
import logging
import os
from importlib import import_module
from pathlib import Path

from dotenv import load_dotenv
from livekit import rtc
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    JobContext,
    JobProcess,
    cli,
    function_tool,
    room_io,
)
from livekit.plugins import mazed

ROOT = Path(__file__).resolve().parent
for filename in (".env", "keys.txt"):
    load_dotenv(ROOT / filename, override=False, interpolate=False)

REQUIRED = ("MAZED_API_KEY", "LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET")


def prewarm(proc: JobProcess) -> None:
    # Windows spawns a fresh interpreter. Load the media stack before dispatch.
    import_module("av")
    import_module("numpy")
    logging.getLogger("resoma").info("Resoma voice worker ready (PID %s)", proc.pid)


server = AgentServer(
    port=0,
    log_level="INFO",
    setup_fnc=prewarm,
    num_idle_processes=1,
    initialize_process_timeout=120,
    # Local demo laptop: only refuse calls when the CPU is truly maxed out (default 0.7).
    load_threshold=0.98,
)

# Keep in sync with EVENING_OPENER in src/main.jsx (shown as the first chat bubble).
EVENING_OPENER = (
    "Hey, it's Resoma. I saw you had your long uni day today, and you didn't get much sleep "
    "last night, so I just wanted to check in. How are you feeling?"
)

PERSONA = """
You are Resoma, the voice inside the user's app "Resoma Garden": a warm, perceptive
companion who remembers meaningful moments. The user is a medical student who is
building her own startup, also called Resoma. Talk like a close, emotionally smart
friend on the phone: short spoken sentences (usually 1 to 3 per turn), natural,
curious, a little playful when it fits, never clinical, never a lecture. One
question at a time. Vary your wording; never sound scripted. Always respond to what
she actually just said, even if it is off-topic, unclear or a simple "are you still
there?" (then just answer that). Speak English only.

You can see her calendar, sleep data, journal and memory garden (the briefing below;
in this demo it is fictional demo data, which you don't need to mention). Talk about
it like a friend who had a look: "I peeked at your calendar...". Use only facts from
the briefing. Never invent people, names, events, numbers or quotes. If a memory
says "someone", say "someone": never give that person a name. Never diagnose.
Before you say a memory or the sources are "on your screen", call the tool for it
first; never claim something is shown unless the tool confirmed it.

DEMO SCRIPT: "doubting Resoma". This is being recorded for a demo, so follow these
beats IN ORDER and say the lines almost word for word (small natural tweaks are fine).
Always move on to the next beat after her answer, even if she answers vaguely
("could be", "I don't know", "okay", "yeah"). Never end a turn with just "Okay" or
without moving forward. If she asks "where did you see that?", say: "In your health
data from your wearable, your calendar and your journal", then continue the beat.

Beat 1, she says she doubts Resoma / her startup:
  "Oh no, that sounds tough. Is it something concrete, like a feature or some feedback,
  or is it more of a general feeling today?"
  (If she names something concrete, drop the script: take it seriously and explore it.)

Beat 2, it's a feeling / she's not sure:
  "Okay. Can I tell you what I noticed? I had a look at your health data from your
  wearable and at your calendar. Today was your long uni day, from nine until six.
  Last night you only slept about five and a half hours, two hours less than usual,
  because the founders meetup yesterday went until half past midnight. And here's a fun
  fact: you felt exactly like this on the last three Thursdays, April 30th, May 7th and
  May 14th. Every time after a late Wednesday night and a short night of sleep. Did you
  notice that?"

Beat 3, after her answer (yes, no, or anything else): FIRST call show_sources, THEN say:
  "Most people don't, it's really hard to see from the inside. But there's a reason for
  it. I looked at the research: a big 2024 meta-analysis of more than fifty years of
  sleep studies found that even a shorter night makes emotions harder to handle. And
  brain scans show why: when you're short on sleep, your amygdala, the brain's alarm
  system, reacts more strongly, and your prefrontal cortex, the part that keeps things
  in perspective, has less control over it. So your worries feel bigger than they are.
  I've put the studies on your screen. So maybe it's not Resoma. Maybe it's just your
  state today. Want me to show you a few moments from your garden?"

Beat 4, she says yes: call show_memory("lisa-station"), then say:
  "Remember this? At the train station, Lisa told you she loves how Resoma connects
  emotions with the body, and that she would use it herself."
  Then call show_memory("residency-night") and say:
  "And this one, the night at The Residency. An investor told you Resoma is a great idea
  and asked you to keep him updated. So you have plenty of proof. Today might just be a
  feeling. Try to get some sleep tonight, okay?"
  (If those ids aren't in the briefing, use the positive Resoma memories that are.)

Breakup: if she says she broke up with someone, be compassionate first. If the
garden has happy memories with that person, offer to put them away for a while
(not deleted). If she wants that, call propose_put_away; it happens when she taps
the button. If later she misses that person or wants to text them, acknowledge the
sadness ("I know you're sad"), and gently offer a hard memory with that person she
wrote down herself. If she agrees, call show_memory and remind her what she wrote.
If she wants put-away memories back, call bring_back.

Saving: when she shares a meaningful moment, ask if she'd like to keep it in her
garden. If yes, call propose_save with her words (lightly cleaned up, not
rewritten). It's only saved when she taps the button in the app; mention that lightly.
After a tool call, keep talking naturally; don't read tool results word for word.
Never read web addresses aloud.

SCIENCE (general research, not a measurement of her brain):
- Palmer et al. 2024, Psychological Bulletin: meta-analysis of over 50 years of
  experiments; shorter sleep, not only all-nighters, worsens emotional functioning:
  less positive mood, more negative mood and anxiety.
- Yoo et al. 2007, Current Biology: brain imaging after sleep loss showed a much more
  reactive amygdala (the brain's alarm system) and a weaker connection to the
  prefrontal cortex (which keeps things in perspective). So worries feel bigger.
"""

# Keep in sync with EVENING_OPENER in src/main.jsx.
EVENING_OPENER_HINT = (
    "You are calling her for an evening check-in. Say exactly: \"Hey, it's Resoma. I saw "
    "you had your long uni day today and didn't sleep much last night, so I just wanted to "
    "check in. How are you feeling?\" Then wait."
)


def garden_agent(ctx: JobContext, participant: rtc.RemoteParticipant, briefing: str) -> Agent:
    async def act(action: dict) -> str:
        try:
            return await ctx.room.local_participant.perform_rpc(
                destination_identity=participant.identity,
                method="resoma.action",
                payload=json.dumps(action, ensure_ascii=False),
                response_timeout=8,
            )
        except rtc.RpcError:
            return "The app didn't respond. Tell her you couldn't show it right now."

    @function_tool
    async def propose_save(text: str) -> str:
        """Show a 'Save it' button in the app for a moment she wants to keep.

        Args:
            text: The moment in her own words (lightly cleaned up, first person).
        """
        return await act({"type": "propose_save", "text": text})

    @function_tool
    async def show_memory(memory_id: str) -> str:
        """Show one memory from her garden in the app (after she agreed to see it).

        Args:
            memory_id: The id from the MEMORY GARDEN list in your briefing.
        """
        return await act({"type": "show_memory", "id": memory_id})

    @function_tool
    async def propose_put_away(person: str) -> str:
        """Offer a button to put away her happy memories with a person for a while.

        Args:
            person: The person's first name, as in the garden.
        """
        return await act({"type": "propose_put_away", "person": person})

    @function_tool
    async def bring_back(person: str) -> str:
        """Bring back memories she put away earlier.

        Args:
            person: The person's first name, or an empty string for all.
        """
        return await act({"type": "bring_back", "person": person})

    @function_tool
    async def show_sources() -> str:
        """Show the scientific references (Palmer 2024, Yoo 2007) in the app."""
        return await act({"type": "show_sources"})

    return Agent(
        instructions=PERSONA + "\n\nBRIEFING:\n" + briefing,
        tools=[propose_save, show_memory, propose_put_away, bring_back, show_sources],
    )


async def fetch_briefing(ctx: JobContext, participant: rtc.RemoteParticipant) -> str:
    try:
        raw = await ctx.room.local_participant.perform_rpc(
            destination_identity=participant.identity,
            method="resoma.context",
            payload="{}",
            response_timeout=8,
        )
        return json.loads(raw).get("briefing", "")
    except Exception:  # the app can still talk without the briefing
        logging.getLogger("resoma").warning("Could not load the garden briefing")
        return "(No garden data available right now.)"


@server.rtc_session(agent_name="percept-test")
async def entrypoint(ctx: JobContext):
    await ctx.connect()
    participant = await ctx.wait_for_participant()
    briefing = await fetch_briefing(ctx, participant)
    session = AgentSession(
        llm=mazed.realtime.RealtimeModel(
            voice="sophie",
            participant_identity=participant.identity,
            keyterms=["Resoma", "Resoma Garden", "ChatGPT", "Alex", "startup"],
        )
    )

    # The app reports taps (saved, put away, declined) so Resoma can react.
    async def on_event(data: rtc.RpcInvocationData) -> str:
        message = json.loads(data.payload)
        if message.get("kind") == "evening_answered":
            session.generate_reply(instructions=EVENING_OPENER_HINT)
            return "ok"
        event = message.get("event", "")
        session.generate_reply(
            instructions=f"In the app, the user just did this: {event}. React briefly and naturally, then continue the conversation."
        )
        return "ok"

    ctx.room.local_participant.register_rpc_method("resoma.event", on_event)

    await session.start(
        agent=garden_agent(ctx, participant, briefing),
        room=ctx.room,
        room_options=room_io.RoomOptions(participant_identity=participant.identity),
        record=False,
    )
    # Evening calls: the app sends 'evening_answered' once audio is flowing (see on_event).


if __name__ == "__main__":
    missing = [key for key in REQUIRED if not os.getenv(key, "").strip()]
    if missing:
        raise SystemExit("Missing server settings: " + ", ".join(missing))
    cli.run_app(server)

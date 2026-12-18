import React, { useEffect } from 'react'
import { Phone, PhoneOff } from 'lucide-react'
import './incoming.css'

// A soft two-tone ring made with Web Audio, so no audio file is needed.
function startRing() {
  let ctx
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch { return () => {} }
  const beep = at => {
    for (const [freq, offset] of [[660, 0], [880, 0.18]]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0, at + offset)
      gain.gain.linearRampToValueAtTime(0.12, at + offset + 0.03)
      gain.gain.linearRampToValueAtTime(0, at + offset + 0.32)
      osc.connect(gain).connect(ctx.destination)
      osc.start(at + offset)
      osc.stop(at + offset + 0.35)
    }
  }
  beep(ctx.currentTime + 0.05)
  const timer = setInterval(() => beep(ctx.currentTime + 0.05), 2200)
  return () => { clearInterval(timer); ctx.close() }
}

export default function IncomingCall({ time, reason, onAccept, onDecline }) {
  useEffect(() => startRing(), [])
  return (
    <div className="incoming" role="alertdialog" aria-labelledby="incoming-title" aria-describedby="incoming-reason">
      <div className="incoming-card">
        <div className="incoming-when">{time} · Evening check-in</div>
        <div className="incoming-avatar"><img src="/bloom.svg" alt="" /></div>
        <h2 id="incoming-title">Resoma is calling you</h2>
        <p id="incoming-reason">{reason}</p>
        <div className="incoming-actions">
          <button className="incoming-decline" onClick={onDecline} aria-label="Decline call">
            <PhoneOff size={22} /><span>Not now</span>
          </button>
          <button className="incoming-accept" onClick={onAccept} aria-label="Accept call">
            <Phone size={22} /><span>Answer</span>
          </button>
        </div>
      </div>
    </div>
  )
}

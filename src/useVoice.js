import { useCallback, useEffect, useRef, useState } from 'react'

const micErrors = {
  'not-allowed': 'Microphone access was denied. Allow it in your browser or type instead.',
  'service-not-allowed': 'Speech recognition is disabled in this browser. You can type instead.',
  'audio-capture': 'No microphone is available. Check your input device or type instead.',
  'no-speech': 'I didn’t catch that. Try the microphone again or type your message.',
  network: 'The browser’s speech service is unavailable. You can type instead.',
}

// One utterance per tap. Only final results reach the conversation.
export function useVoice(onTranscript) {
  const browser = typeof window === 'undefined' ? undefined : window
  const Recognition = browser?.SpeechRecognition || browser?.webkitSpeechRecognition
  const supported = Boolean(Recognition && browser.isSecureContext)
  const canSpeak = Boolean(browser?.speechSynthesis && browser?.SpeechSynthesisUtterance)
  const input = useRef(null)
  const output = useRef(null)
  const deliver = useRef(onTranscript)
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    deliver.current = onTranscript
  }, [onTranscript])

  // Invalidate sessions before stopping them. Late events must never answer a
  // new prompt (especially a request for consent) or submit after dismissal.
  const release = useCallback(() => {
    const active = input.current
    input.current = null
    active?.abort()
    if (output.current) {
      output.current = null
      window.speechSynthesis.cancel()
    }
  }, [])
  useEffect(() => release, [release])

  const cancel = useCallback(() => {
    release()
    setListening(false)
    setSpeaking(false)
    setError('')
  }, [release])

  const start = useCallback(() => {
    cancel()
    if (!supported) {
      setError('Use a browser with speech recognition on HTTPS or localhost, or type instead.')
      return
    }
    try {
      const session = new Recognition()
      input.current = session
      session.lang = 'en-US'
      session.continuous = false
      session.interimResults = false
      const finish = (message) => {
        if (input.current !== session) return
        input.current = null
        setListening(false)
        setError(message)
      }
      session.onerror = ({ error }) => finish(micErrors[error] || 'Voice input failed. Try typing instead.')
      session.onend = () => finish(micErrors['no-speech'])
      session.onresult = ({ results }) => {
        if (input.current !== session) return
        const text = Array.from(results)
          .filter(result => result.isFinal)
          .map(result => result[0].transcript.trim())
          .join(' ').trim()
        if (!text) return
        finish('')
        deliver.current(text)
      }
      setListening(true)
      session.start()
    } catch {
      cancel()
      setError('Couldn’t start speech recognition. Check microphone permissions or type instead.')
    }
  }, [Recognition, supported, cancel])

  const stop = useCallback(() => {
    // Unlike abort(), stop() lets the browser send a pending final transcript.
    input.current?.stop()
  }, [])

  const speak = useCallback((text) => {
    cancel()
    if (!canSpeak) {
      setError('Spoken replies are unavailable in this browser.')
      return
    }
    const reply = new window.SpeechSynthesisUtterance(text)
    reply.lang = 'en-US'
    output.current = reply
    const finish = (message) => {
      if (output.current !== reply) return
      output.current = null
      setSpeaking(false)
      setError(message)
    }
    reply.onend = () => finish('')
    reply.onerror = () => finish('Couldn’t play the spoken reply. You can read it here.')
    setSpeaking(true)
    window.speechSynthesis.speak(reply)
  }, [canSpeak, cancel])

  return { supported, listening, start, stop, speak, cancel, error, speaking, canSpeak }
}

import React, { useId } from 'react'

// Colour families for memory flowers. Positive Resoma memories glow gold,
// hard memories are dusky, everything else follows the stored flower index.
export const PALETTES = {
  rose: { outer: ['#fbe6e6', '#c98189'], inner: ['#fff6f5', '#e3a9ae'], glow: '#efc3c6', edge: '#b9707a' },
  indigo: { outer: ['#f1f3f6', '#8e97a6'], inner: ['#ffffff', '#c3c9d2'], glow: '#d7dbe2', edge: '#7f8896' },
  lavender: { outer: ['#f2f0f7', '#9b92b0'], inner: ['#fbfafd', '#c6bfd4'], glow: '#ddd8e7', edge: '#8a81a0' },
  gold: { outer: ['#faefc9', '#b8913a'], inner: ['#fffaf0', '#e3c473'], glow: '#ecd79e', edge: '#9c7a2c' },
  coral: { outer: ['#fcebdf', '#cf8f6c'], inner: ['#fff7f1', '#e9b597'], glow: '#f0cdb8', edge: '#bb7c5a' },
  sky: { outer: ['#ecf2ec', '#7f9d85'], inner: ['#f8fbf8', '#b6cbb9'], glow: '#d0dfd2', edge: '#6e8c74' },
  dusk: { outer: ['#eeece9', '#8d867e'], inner: ['#f8f7f5', '#bdb6ae'], glow: '#d8d3cd', edge: '#7c756d' },
}
const BY_INDEX = ['rose', 'indigo', 'lavender', 'coral', 'sky', 'lavender']

export function paletteFor(memory) {
  if (memory.id === 'chatgpt') return 'rose'
  if (memory.mood === 'hard') return 'dusk'
  if (memory.topics?.includes('Resoma') && memory.mood !== 'hard') return 'gold'
  return BY_INDEX[(memory.flower ?? 0) % BY_INDEX.length]
}

// Teardrop petal pointing up from the blossom centre (100, 92).
const OUTER = 'M100 92 C74 84 60 50 88 22 Q100 10 112 22 C140 50 126 84 100 92 Z'
const INNER = 'M100 92 C82 84 76 62 94 44 Q100 38 106 44 C124 62 118 84 100 92 Z'

export function Blossom({ memory, petals = 8, unfurl = false }) {
  const id = useId().replace(/:/g, '')
  const p = PALETTES[paletteFor(memory)]
  const step = 360 / petals
  return (
    <g className="blossom">
      <defs>
        <linearGradient id={`o${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={p.outer[1]} />
          <stop offset="1" stopColor={p.outer[0]} />
        </linearGradient>
        <linearGradient id={`i${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={p.inner[1]} />
          <stop offset="1" stopColor={p.inner[0]} />
        </linearGradient>
        <radialGradient id={`c${id}`}>
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset=".55" stopColor="#e3c473" />
          <stop offset="1" stopColor="#a8822f" />
        </radialGradient>
        <clipPath id={`clip${id}`}><circle cx="100" cy="92" r="17" /></clipPath>
      </defs>
      {Array.from({ length: petals }, (_, k) => (
        <g key={'o' + k} transform={`rotate(${k * step} 100 92)`}>
          <g className={unfurl ? 'petal petal-outer' : 'petal'} style={{ '--i': k }}>
            <path d={OUTER} fill={`url(#o${id})`} stroke={p.edge} strokeOpacity=".45" strokeWidth=".9" />
            <path d="M100 88 L100 30" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" fill="none" />
            <path d="M100 70 Q92 56 90 44 M100 70 Q108 56 110 44" stroke="#fff" strokeOpacity=".4" strokeWidth=".9" fill="none" />
          </g>
        </g>
      ))}
      {Array.from({ length: petals }, (_, k) => (
        <g key={'i' + k} transform={`rotate(${k * step + step / 2} 100 92)`}>
          <g className={unfurl ? 'petal petal-inner' : 'petal'} style={{ '--i': k + petals }}>
            <path d={INNER} fill={`url(#i${id})`} stroke={p.edge} strokeOpacity=".25" strokeWidth=".6" />
            <path d="M100 88 L100 52" stroke="#fff" strokeOpacity=".28" strokeWidth="1" fill="none" />
          </g>
        </g>
      ))}
      {memory.photo ? (
        <g className="core">
          <image href={memory.photo} x="83" y="75" width="34" height="34" preserveAspectRatio="xMidYMid slice" clipPath={`url(#clip${id})`} />
          <circle cx="100" cy="92" r="17" fill="none" stroke="#fff" strokeWidth="3" />
          <circle cx="100" cy="92" r="18.6" fill="none" stroke="#c9a24a" strokeWidth="1.4" />
        </g>
      ) : (
        <g className="core">
          <circle cx="100" cy="92" r="13" fill={`url(#c${id})`} />
          {Array.from({ length: 9 }, (_, k) => {
            const a = (k / 9) * Math.PI * 2
            return <circle key={k} cx={100 + Math.cos(a) * 16} cy={92 + Math.sin(a) * 16} r="1.6" fill="#b8913a" opacity=".85" />
          })}
        </g>
      )}
    </g>
  )
}

export default function Flower({ memory }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="flower-svg" viewBox="0 0 200 330" aria-hidden="true">
      <defs>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9c3a3" />
          <stop offset="1" stopColor="#5f7d62" />
        </linearGradient>
        <linearGradient id={`l${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c7dbc1" />
          <stop offset="1" stopColor="#7d9a7b" />
        </linearGradient>
      </defs>
      <path d="M100 104 C94 160 112 220 100 330" stroke={`url(#s${id})`} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M102 190 C126 168 150 172 160 160 C150 192 124 200 102 196 Z" fill={`url(#l${id})`} />
      <path d="M104 193 Q130 180 156 163" stroke="#fff" strokeOpacity=".22" strokeWidth="1" fill="none" />
      <path d="M99 238 C76 220 52 224 42 212 C52 246 78 250 99 244 Z" fill={`url(#l${id})`} />
      <path d="M97 241 Q72 230 46 215" stroke="#fff" strokeOpacity=".22" strokeWidth="1" fill="none" />
      <path d="M103 150 C112 140 118 132 120 122" stroke={`url(#s${id})`} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <ellipse cx="121" cy="118" rx="5" ry="8" transform="rotate(25 121 118)" fill={PALETTES[paletteFor(memory)].outer[1]} opacity=".85" />
      <Blossom memory={memory} />
    </svg>
  )
}

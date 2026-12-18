// Fix common mishearings of product names before anything is shown or saved.
const fixes = [
  [/\b(re[\s-]?soma|ri[\s-]?soma|resomma|rizoma|rhizoma|resona|re[\s-]?zoma|rhi[\s-]?zoma|rizzoma)\b/gi, 'Resoma'],
  [/\b(chat[\s-]?g[pb]t|chat[\s-]?ivity|chativ?ity|chat gp)\b/gi, 'ChatGPT'],
]
export function fixVocabulary(text) {
  return fixes.reduce((t, [pattern, repl]) => t.replace(pattern, repl), text)
}

// AI title (1–2 words) + one-sentence summary. Returns null if unavailable.
export async function suggestMemory(text) {
  try {
    const response = await fetch('/api/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Garden': 'suggest' },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(16000),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

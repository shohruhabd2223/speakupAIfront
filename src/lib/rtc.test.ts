import { describe, expect, it } from 'vitest'

describe('speechChunks', async () => {
  const { speechChunks } = await import('./media')
  it('keeps short text whole and splits long text at sentence or word borders', () => {
    expect(speechChunks('Hello there. How are you?')).toEqual(['Hello there. How are you?'])
    const long = Array.from({ length: 12 }, (_, i) => `This is sentence number ${i + 1} about learning English every day.`).join(' ')
    const parts = speechChunks(long)
    expect(parts.length).toBeGreaterThan(2)
    expect(parts.every((p) => p.length <= 180)).toBe(true)
    expect(parts.join(' ')).toBe(long)
    const word = 'word '.repeat(80).trim()
    expect(speechChunks(word).every((p) => p.length <= 180 && !p.startsWith(' '))).toBe(true)
  })
})

import { useEffect, useState } from 'react'
import type { Track } from '@/api/types'
import { loadBank, type BankData } from '@/lib/bank'

export function useBank(track: Track) {
  const [data, setData] = useState<BankData | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    setData(null)
    setError(false)
    loadBank(track)
      .then((d) => live && setData(d))
      .catch(() => live && setError(true))
    return () => {
      live = false
    }
  }, [track, attempt])
  return { data, error, retry: () => setAttempt((a) => a + 1) }
}

import { useEffect, useState } from 'react'

export function useTimedMessage(): [string, (message: string) => void] {
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!message) return

    const timeoutId = window.setTimeout(() => setMessage(''), 4000)
    return () => window.clearTimeout(timeoutId)
  }, [message])

  return [message, setMessage]
}

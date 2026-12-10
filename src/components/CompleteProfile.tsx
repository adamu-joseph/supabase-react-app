import { useState, type SubmitEvent } from 'react'
import { supabase } from '../supabaseClient'
import { writeCachedProfile, type CachedProfile } from '../profileCache'

interface CompleteProfileProps {
  userId: string
  onComplete: (profile: CachedProfile) => void
}

export default function CompleteProfile({ userId, onComplete }: CompleteProfileProps) {
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [website, setWebsite] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (ev: SubmitEvent<HTMLFormElement>) => {
    ev.preventDefault()
    setErrorMsg(null)

    const cleanUsername = username.trim()
    const cleanFullName = fullName.trim()

    if (cleanUsername.length < 3) {
      setErrorMsg('Username must be at least 3 characters.')
      return
    }
    if (!cleanFullName) {
      setErrorMsg('Full name is required.')
      return
    }

    setSaving(true)
    const { data, error } = await supabase
      .from('profiles')
      .insert({
        id: userId,
        username: cleanUsername,
        full_name: cleanFullName,
        website: website.trim() || null,
        avatar_url: null,
      })
      .select('id, username, full_name, website, avatar_url, updated_at')
      .single()

    setSaving(false)

    if (error) {
      setErrorMsg(
        error.code === '23505'
          ? 'That username is already taken. Try another.'
          : error.message
      )
      return
    }

    await writeCachedProfile(data)
    onComplete(data)
  }

  return (
    <form onSubmit={handleSubmit}>
      <h1>Finish registration</h1>
      <input
        type="text"
        placeholder="Username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        required
      />
      <input
        type="text"
        placeholder="Full name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        required
      />
      <input
        type="url"
        placeholder="Website (optional)"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
      />
      {errorMsg && <p role="alert">{errorMsg}</p>}
      <button type="submit" disabled={saving}>
        {saving ? 'Saving...' : 'Save profile'}
      </button>
    </form>
  )
}

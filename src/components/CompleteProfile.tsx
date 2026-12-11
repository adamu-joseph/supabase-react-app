import { useState, type SubmitEvent } from 'react'
import { supabase } from '../supabaseClient'
import { writeCachedProfile, type CachedProfile } from '../profileCache'
import { useTimedMessage } from '../useTimedMessage'

interface CompleteProfileProps {
  userId: string
  onComplete: (profile: CachedProfile) => void
}

export default function CompleteProfile({ userId, onComplete }: CompleteProfileProps) {
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [website, setWebsite] = useState('')
  const [errorMsg, setErrorMsg] = useTimedMessage()
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (ev: SubmitEvent<HTMLFormElement>) => {
    ev.preventDefault()
    setErrorMsg('')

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
    <main className="screen-shell">
      <form className="screen-card profile-form" onSubmit={handleSubmit}>
        <div className="brand-lockup" aria-label="Student Portal">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>STUDENT PORTAL</span>
        </div>
        <p className="screen-kicker">One last step</p>
        <h1 className="screen-title">Create your profile</h1>
        <p className="screen-description">
          Add a few details to finish setting up your student account.
        </p>
        <label className="field-label" htmlFor="username">
          Username
        </label>
        <input
          id="username"
          className="inputField"
          type="text"
          placeholder="Choose a username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          minLength={3}
          required
        />
        <p className="field-hint">
          At least 3 characters. Usernames must be unique.
        </p>
        <label className="field-label" htmlFor="full-name">
          Full name
        </label>
        <input
          id="full-name"
          className="inputField"
          type="text"
          placeholder="Your full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
          required
        />
        <label className="field-label" htmlFor="website">
          Website <span className="optional-note">(optional)</span>
        </label>
        <input
          id="website"
          className="inputField"
          type="url"
          placeholder="https://example.com"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          autoComplete="url"
        />
        {errorMsg && (
          <p className="auth-message auth-error" role="alert">
            {errorMsg}
          </p>
        )}
        <button className="button block" type="submit" disabled={saving}>
          {saving ? 'Saving profile...' : 'Save profile'}
        </button>
      </form>
    </main>
  )
}

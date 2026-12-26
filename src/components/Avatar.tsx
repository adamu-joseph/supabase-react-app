import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import type { CachedProfile } from '../profileCache'
import { writeCachedProfile } from '../profileCache'
import { supabase } from '../supabaseClient'
import { reportError } from '../utils/reportError'
import { useTimedMessage } from '../useTimedMessage'

interface AvatarProps {
  profile: CachedProfile
  disabled?: boolean
  onProfileUpdated: (profile: CachedProfile) => void
}

const AVATAR_BUCKET = 'avatars'
const MAX_FILE_SIZE = 5 * 1024 * 1024
const FILE_EXTENSIONS: Record<string, string> = {
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function isOwnedStoragePath(path: string, userId: string) {
  return !/^https?:\/\//i.test(path) && path.startsWith(`${userId}/`)
}

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || '?'
  )
}

export default function Avatar({
  profile,
  disabled = false,
  onProfileUpdated,
}: AvatarProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [imageLoading, setImageLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useTimedMessage()
  const [error, setError] = useTimedMessage()

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null
    const avatarPath = profile.avatar_url

    setImageUrl(null)
    setError('')

    if (!avatarPath) {
      setImageLoading(false)
      return
    }

    if (/^https?:\/\//i.test(avatarPath)) {
      setImageUrl(avatarPath)
      setImageLoading(false)
      return
    }

    if (!isOwnedStoragePath(avatarPath, profile.id)) {
      reportError('Avatar path validation failed', new Error('Avatar path is not owned by this profile'))
      setError('Your profile picture couldn’t be loaded. Please upload it again.')
      setImageLoading(false)
      return
    }

    setImageLoading(true)

    const loadAvatar = async () => {
      const { data, error: downloadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .download(avatarPath)

      if (cancelled) return

      if (downloadError) {
        reportError('Loading avatar failed', downloadError)
        setError('Your profile picture couldn’t be loaded. Please try again or upload it again.')
        setImageLoading(false)
        return
      }

      objectUrl = URL.createObjectURL(data)
      setImageUrl(objectUrl)
      setImageLoading(false)
    }

    void loadAvatar().catch((loadError: unknown) => {
      if (!cancelled) {
        reportError('Loading avatar failed', loadError)
        setError('Your profile picture couldn’t be loaded. Please try again or upload it again.')
        setImageLoading(false)
      }
    })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [profile.avatar_url, profile.id])

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return

    setError('')
    setMessage('')

    const extension = FILE_EXTENSIONS[file.type]
    if (!extension) {
      setError('Choose an AVIF, GIF, JPEG, PNG, or WebP image.')
      input.value = ''
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setError('Choose an image smaller than 5 MB.')
      input.value = ''
      return
    }

    const avatarPath = `${profile.id}/${crypto.randomUUID()}.${extension}`
    setUploading(true)

    try {
      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(avatarPath, file, {
          cacheControl: '0',
          contentType: file.type,
          upsert: false,
        })

      if (uploadError) {
        reportError('Uploading avatar failed', uploadError)
        setError('We couldn’t upload your profile picture. Please try again.')
        return
      }

      const { data, error: profileError } = await supabase
        .from('profiles')
        .update({
          avatar_url: avatarPath,
          updated_at: new Date().toISOString(),
        })
        .eq('id', profile.id)
        .select('id, username, full_name, website, avatar_url, updated_at')
        .single()

      if (profileError) {
        const { error: cleanupError } = await supabase.storage
          .from(AVATAR_BUCKET)
          .remove([avatarPath])
        reportError('Saving avatar to profile failed', profileError)
        if (cleanupError) {
          reportError('Removing unlinked avatar upload failed', cleanupError)
        }
        setError('Your picture was uploaded, but we couldn’t update your profile. Please try again.')
        return
      }

      onProfileUpdated(data)

      const warnings: string[] = []
      try {
        await writeCachedProfile(data)
      } catch (cacheError: unknown) {
        reportError('Caching profile avatar failed', cacheError)
        warnings.push('Offline access to it may be unavailable.')
      }

      const previousAvatar = profile.avatar_url
      if (
        previousAvatar &&
        previousAvatar !== avatarPath &&
        isOwnedStoragePath(previousAvatar, profile.id)
      ) {
        const { error: cleanupError } = await supabase.storage
          .from(AVATAR_BUCKET)
          .remove([previousAvatar])
        if (cleanupError) {
          reportError('Removing previous avatar failed', cleanupError)
          warnings.push('Your previous picture could not be removed.')
        }
      }

      setMessage(
        warnings.length
          ? `Avatar updated. ${warnings.join(' ')}`
          : 'Your avatar has been updated.'
      )
    } catch (uploadError: unknown) {
      reportError('Updating avatar failed', uploadError)
      setError('We couldn’t update your profile picture. Please try again.')
    } finally {
      setUploading(false)
      input.value = ''
    }
  }

  return (
    <section className="avatar-editor" aria-label="Profile photo">
      <div className="avatar-preview" aria-busy={imageLoading || uploading}>
        {imageLoading ? (
          <span
            className="loading-spinner avatar-spinner"
            role="img"
            aria-label="Loading avatar"
          />
        ) : imageUrl ? (
          <img
            src={imageUrl}
            alt={`${profile.full_name}'s profile`}
            onError={() => {
              setImageUrl(null)
              reportError('Displaying avatar failed', new Error('Avatar image could not be displayed'))
              setError('Your profile picture couldn’t be displayed. Please upload it again.')
            }}
          />
        ) : (
          <span className="avatar-placeholder" aria-hidden="true">
            {getInitials(profile.full_name)}
          </span>
        )}
      </div>
      <div className="avatar-content">
        <h2 className="avatar-title">Profile photo</h2>
        <p className="avatar-help" id="avatar-help">
          AVIF, GIF, JPEG, PNG, or WebP. Maximum size: 5 MB.
        </p>
        <input
          ref={fileInput}
          className="avatar-file-input"
          type="file"
          accept="image/avif,image/gif,image/jpeg,image/png,image/webp"
          aria-describedby="avatar-help"
          onChange={handleFileChange}
        />
        <button
          className="button avatar-button"
          type="button"
          disabled={uploading || disabled}
          onClick={() => fileInput.current?.click()}
        >
          {uploading
            ? 'Uploading...'
            : disabled
              ? 'Offline'
              : 'Choose photo'}
        </button>
        {error && (
          <p className="auth-message auth-error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="auth-message" role="status">
            {message}
          </p>
        )}
      </div>
    </section>
  )
}

# Public.Profiles Table

Application-specific user data stored outside Supabase's internal
`auth.users` table.

This table stores the profile information displayed and edited by the
React application. The application owns profile creation for missing profiles
and keeps a local browser copy for offline reads.

## Table summary

| Item | Value |
| --- | --- |
| Schema | `public` |
| Table | `profiles` |
| Primary key | `id` |
| Row owner | Authenticated user matching `auth.uid()` |
| Row creation | Created by the client when no profile exists for the authenticated user |
| Row deletion | Cascades from `auth.users` |

## Columns

| Column | Type | Constraints | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key, not null; references `auth.users(id) ON DELETE CASCADE` | Reuses the auth user ID so each account has one profile and profile deletion follows account deletion. |
| `updated_at` | `timestamptz` | Not null; defaults to `now()` | Stores timezone-aware update timestamps. Profile and avatar updates set this value to the current ISO timestamp. |
| `username` | `text` | Unique; application value is trimmed and must contain at least 3 characters | Used to identify the user on the dashboard and profile screens. Duplicate usernames are reported by Supabase/PostgreSQL error code `23505`. |
| `full_name` | `text` | Application value is trimmed and required | Displays the user's name on account and profile screens. |
| `avatar_url` | `text` | Nullable | Stores either a Supabase Storage path in the form `<user-id>/<filename>` or an HTTPS URL. |
| `website` | `text` | Nullable | Stores an optional website URL. The application saves an empty value as `null`. |

## Table access

### Grants

- Anonymous users receive no profile grants.
- Authenticated users may read their own profile.
- Authenticated users may insert a profile when `id` matches their own auth user ID.
- Authenticated users may update their own profile.
- Clients cannot delete profile rows.
- Profile deletes come from the cascade on `auth.users`.

## Row-level security

RLS is enabled on `public.profiles`.

| Policy | Operation | Role | Rule | Result |
| --- | --- | --- | --- | --- |
| `View own profile` | `SELECT` | `authenticated` | `(SELECT auth.uid()) = id` | Allows users to view only their own profile. |
| `Create own profile` | `INSERT` | `authenticated` | `WITH CHECK: (SELECT auth.uid()) = id` | Allows profile setup only for the authenticated user's own row. |
| `Update own profile` | `UPDATE` | `authenticated` | Using and check rules both require `(SELECT auth.uid()) = id` | Allows users to update only their own profile and prevents changing `id`. |

Each policy targets `authenticated` explicitly. It does not use `public`, which
also includes anonymous users.

The React application does not use `upsert` for profile changes. It inserts a
row in the profile-completion screen when no existing row is found, then uses
updates for later profile and avatar changes.

## Avatar storage

Avatars are stored in the `avatars` bucket. The application uses the stored
path as `avatar_url` and downloads the object to create a browser object URL
for display.

| Operation | Storage rule |
| --- | --- |
| Bucket access | Supabase Storage configuration for the `avatars` bucket |
| Read | Authenticated users may download known objects; storage RLS must allow the current user to access their own folder. |
| Insert | The first folder name must match the authenticated user's subject claim. |
| Update | The first folder name must match the authenticated user's subject claim. |
| Delete | The first folder name must match the authenticated user's subject claim. |

The avatar editor accepts AVIF, GIF, JPEG, PNG, and WebP files up to 5 MB.
It generates a random filename and stores it under the user's ID:

```text
<user-id>/<crypto-random-uuid>.<extension>
```

## Client usage

### Avatars

Upload files to the current user's folder:

```text
<user-id>/<filename>
```

For example:

```text
d9b8b5bc-.../<filename>
```

The first folder must match `auth.users.id`; otherwise storage RLS rejects the
request.

Before displaying a stored path, the account avatar editor verifies that it
belongs to the current user by checking that the path starts with
`<user-id>/`. The application may also display a valid HTTPS avatar URL.
After an upload succeeds, the profile is updated and the previous owned avatar
is removed when a cleanup operation succeeds or fails with a reported warning.
If profile persistence fails after upload, the uploaded file is removed.

### Profile updates

Create a missing profile row from the profile-completion screen:

```ts
await supabase
  .from('profiles')
  .insert({
    id: userId,
    username,
    full_name: fullName,
    website: website || null,
    avatar_url: null,
  })
  .select('id, username, full_name, website, avatar_url, updated_at')
  .single()
```

Update an existing profile row from the account screen:

```sql
update public.profiles
set
  username = '...',
  full_name = '...',
  website = '...' or null,
  updated_at = now()
where id = auth.uid();
```

Updating a profile or avatar also writes the returned profile to an IndexedDB
cache using the database name `study-app-db`, the `profiles` object store, and
the profile ID as the key.

## Profile loading and offline behavior

The `loadProfileForUser` helper performs the following logic:

1. Read the cached profile by user ID from IndexedDB.
2. If the browser is offline:
   - Return the cached row with `stale: true`.
   - Return `offline-empty` when no row has been cached.
3. While online, select the profile with ID matching the authenticated user.
4. If the select succeeds and returns no row:
   - Delete any stale cached copy.
   - Return `needs-registration`.
5. If the select succeeds, cache the returned row and return `stale: false`.
6. If the database request fails or throws:
   - Return the cached row with `stale: true` when one exists.
   - Return `offline-empty` when no cached row exists.

Stale profiles are read-only in the account and avatar editors. Signing out
clears all object stores in the local cache.

## Profile validation

The application applies these client-side checks before profile creation or
update:

- `username` is trimmed and must contain at least 3 characters.
- `full_name` is trimmed and must not be empty.
- `website` is trimmed and saved as `null` when empty.
- The username must be unique in the database.
- Profile updates and avatar updates are disabled while a cached profile is
  stale.

## Trade-offs

- Delete a user's avatar objects before deleting the auth account if storage
  cleanup is required. Account deletion does not necessarily remove storage
  objects.
- Do not expose the complete `public.profiles` table for public features.
  Create a separate view or API with only the fields that should be public.
- Public leaderboards and directory features should use explicitly selected
  fields rather than broad profile policies.
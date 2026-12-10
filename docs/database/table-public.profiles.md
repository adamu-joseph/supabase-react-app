# Public.Profiles Table

Application-specific user data stored outside Supabase's internal
`auth.users` table.

The schema is designed for private user data, explicit table grants, and
server-side profile creation.

## Table summary

| Item | Value |
| --- | --- |
| Schema | `public` |
| Table | `profiles` |
| Primary key | `id` |
| Row owner | Authenticated user matching `auth.uid()` |
| Row creation | `public.handle_new_user()` signup trigger |
| Row deletion | Cascades from `auth.users` |

## Columns

| Column | Type | Constraints | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key, not null; references `auth.users(id) ON DELETE CASCADE` | Reuses the auth user ID so each account has one profile and profile deletion follows account deletion. |
| `updated_at` | `timestamptz` | Not null; defaults to `now()` | Stores timezone-aware update timestamps. A client or update trigger must refresh this value. |
| `username` | `text` | Unique; `char_length(btrim(username)) >= 3` | Configured names must be unique and contain at least three characters after trimming. |
| `full_name` | `text` | Seeded from signup metadata when available. |
| `avatar_url` | `text` | Nullable | Stores the avatar path or reference, not binary image data. |
| `website` | `text` | Nullable | Preserved from the starter template. Remove it if the application does not use it. |

## Table access

### Grants

- Anonymous users receive no profile grants.
- Authenticated users may read and update profiles.
- Clients cannot insert or delete profile rows.
- Profile inserts come from the signup trigger.
- Profile deletes come from the cascade on `auth.users`.

## Row-level security

RLS is enabled on `public.profiles`.

| Policy | Operation | Role | Rule | Result |
| --- | --- | --- | --- | --- |
| `View own profile` | `SELECT` | `authenticated` | `(SELECT auth.uid()) = id` | Allows users to view only their own profile. |
| `Update own profile` | `UPDATE` | `authenticated` | Using and check rules both require `(SELECT auth.uid()) = id` | Allows users to update only their own profile and prevents changing `id`. |

Each policy targets `authenticated` explicitly. It does not use `public`, which
also includes anonymous users.

## Signup trigger

The `public.handle_new_user()` function is executed after a row is inserted
into `auth.users` by the `on_auth_user_created` trigger.

- Uses `security definer` because it inserts into `profiles` without a client
  insert grant.
- Uses `set search_path = ''` and a fully qualified table name
  (`public.profiles`) to reduce search-path hijacking risk.
- Reads `full_name` and `avatar_url` from `new.raw_user_meta_data`.

> [!IMPORTANT]
> An error in `public.handle_new_user()` can block a new signup. Test the
> trigger with valid and invalid metadata before deployment.

## Avatar storage

Avatars are stored in a private bucket.

| Operation | Storage rule |
| --- | --- |
| Bucket access | `public = false` |
| Read | Authenticated users may access known objects but cannot list the bucket. |
| Insert | The first folder name must match the authenticated user's subject claim. |
| Update | The first folder name must match the authenticated user's subject claim. |
| Delete | The first folder name must match the authenticated user's subject claim. |

The bucket insert uses `ON CONFLICT (id) DO NOTHING`, making the migration
safe to rerun.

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

### Profile updates

Update existing profile rows from the React application:

```sql
update public.profiles
set
  username = '...',
  full_name = '...',
  updated_at = now()
where id = auth.uid();
```

Do not insert profile rows from the client. The signup trigger owns that
operation.

## Trade-offs

- Delete a user's avatar objects before deleting the auth account if storage
  cleanup is required. Account deletion does not necessarily remove storage
  objects.
- Do not expose the complete `public.profiles` table for public features.
  Create a separate view or API with only the fields that should be public.
- Public leaderboards and directory features should use explicitly selected
  fields rather than broad profile policies.
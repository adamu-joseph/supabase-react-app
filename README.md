# Build a User Management App with React

This project builds a full-stack account management app with React, typescript, vite and Supabase.
Users can :
- create account
- sign in
- recover or update password
- complete profile
- manage personal information
- update profile

## Features

This app demonstrates how to use:

- Supabase Postres Database, Authentication, Storage and Realtime
- Row Level Security
- Frontend using React [Vite]
- CI/CD

Key Designs:

- Implemented navigation between the dashboard, profile page and account settings.
- Includes browser history support.
- Handles loading, offline, validation and error states to give users clear feedback.
- CI/CD workflows that install dependencies, perform strict TypeScript type-checking, build the project, and deploy successful production builds to Cloudflare Pages.

## Technologies Used

- **Frontend:**
  - React [Vite] - Fast React development toolchain
  - Typescript - functions and code logic
- **Backend:**
  - Supabase - For user management, data syncing, Hosted Postgres database with RESTful API and authentication.

## Live Website

> Get the live website at [Superdb](https://superdb.pages.dev)

## Getting Started

### Prerequisites

Before you begin, make sure you have:

- A Supabase account ([sign up here](https://supabase.com/dashboard))
- Node.js installed on your machine

### 1. Create a Supabase Project

1. Sign in to [Supabase Dashboard](https://supabase.com/dashboard)
2. Create a new project
3. Wait for your database to start

### 2. Set Up the Database

Once your database has started:

1. Go to the **SQL Editor** in your project dashboard
2. Scroll down to find **"User Management Starter"** quickstart
3. Click it and then click **RUN** to execute the query
4. This will create a `profiles` table - verify it in the **Table Editor**

> Note: You can modify the sql command to fit your needs before running it.

### 3. Get Your API Credentials

1. Go to **Project Settings** (the cog icon)
2. Open the **API** tab
3. Copy your **Project URL** and **anon/public key**

### 4. Configure Environment Variables

Create a `.env.local` file in the project root:

```bash
VITE_SUPABASE_URL=YOUR_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Replace the values with your actual Project URL and key.

### 5. Install Dependencies

```bash
npm install
```

### 6. Run the Application

```bash
npm run dev
```

Open your browser to [http://localhost:5173](http://localhost:5173) 🚀

## Building from Scratch

If you want to build this app from scratch, follow these steps:

### Initialize a React App

Use Vite to create a new React app:

```bash
npm create vite@latest supabase-react -- --template react-ts
cd supabase-react
```

### Install Supabase

Install the Supabase JavaScript client:

```bash
npm install @supabase/supabase-js
```

### Set Up Environment Variables

Create a `.env.local` file with your Supabase credentials (see step 4 above).

### Create the Supabase Client

Create `src/supabaseClient.ts`:

This initializes the Supabase client with your project credentials. These variables are exposed in the browser, which is fine because Row Level Security protects your data.

### Optional: Add Styling

Update `src/index.css` to style the app.

## Application Structure

### Main Application (`src/App.tsx`)

The root component manages the authenticated user, session initialization,
password-recovery state, navigation, and the active application screen. It
synchronizes with Supabase authentication state changes and supports
browser-history navigation between the dashboard, profile, and account screens.

### Authentication (`src/components/Auth.tsx`)

Handles email and password authentication and account recovery:

- Signs users in or creates new accounts
- Confirms matching passwords during signup and password updates
- Sends password-reset emails
- Handles password-recovery mode
- Displays loading, success, and validation feedback

### Dashboard (`src/components/Dashboard.tsx`)

Displays the signed-in user's dashboard, live or cached profile data, and
profile picture. It redirects users who do not yet have a profile to the
profile-completion screen.

### Profile Completion (`src/components/CompleteProfile.tsx`)

Creates a user's first profile row in the `profiles` table after signup. It
collects a username, full name, and optional website while validating required
fields and unique usernames.

### Profile View (`src/components/Profile.tsx`)

Displays the user's email, username, full name, website, and profile picture.
It provides navigation to edit the account or return to the dashboard and
supports sign-out.

### Account Management (`src/components/Account.tsx`)

Allows users to view and edit their existing profile:

- Loads live or cached profile data
- Updates username, full name, and website
- Validates required fields and duplicate usernames
- Shows stale/offline profile states
- Provides retry and sign-out actions
- Prevents updates when the profile is only a cached stale copy

Profile loading uses an `ignore` flag to prevent stale asynchronous responses
from updating the component after it unmounts or the user changes.

### Avatar Upload (`src/components/Avatar.tsx`)

Manages profile-photo uploads through Supabase Storage:

- Accepts AVIF, GIF, JPEG, PNG, and WebP images up to 5 MB
- Uploads files to `<user-id>/<random-filename>` in the `avatars` bucket
- Downloads private storage objects for display
- Validates that stored avatar paths belong to the current user
- Updates the profile's `avatar_url`
- Removes obsolete owned avatars and cleans up failed uploads
- Updates the local profile cache

### Profile Cache (`src/profileCache.ts`)

Provides offline profile support using IndexedDB through the `idb` package:

- Stores profiles in the `study-app-db` database
- Reads and writes profile records by user ID
- Returns cached stale data when the network is unavailable or a request fails
- Detects missing profiles and directs the user to profile setup
- Clears local cached data when the user signs out

### Support Modules

- `src/supabaseClient.ts` creates the Supabase client from
  `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- `src/useTimedMessage.ts` provides temporary success and error state that
  clears after four seconds.
- `src/main.tsx` mounts the React application.
- `src/App.css` and `src/index.css` contain application and global styles.

## Understanding Row Level Security

This project uses Postgres Row Level Security to provide fine-grained authorization:

- When a user logs in, they receive a JWT with the role `authenticated` and their UUID
- These details enable precise control over what each user can access
- The policies ensure:
  - Users can only update their own profile
  - Users can only view their own profile
  - Any authenticated user can upload an avatar

This approach keeps data secure while maintaining a simple client-side implementation.

## Troubleshooting

**Magic link not working?**

- Check your email spam folder
- Verify your site URL is configured correctly in Supabase Dashboard → Authentication → URL Configuration

**Images not uploading?**

- Ensure the `avatars` bucket exists in Storage
- Check that storage policies are correctly set up

**Profile not updating?**

- Verify the `profiles` table exists
- Check that Row Level Security policies are active

## Acknowledgements

- [Supabase](https://supabase.com)
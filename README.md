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

> Get the live website at [Superdb](superdb.pages.dev)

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

### Authentication Component (`src/components/Auth.tsx`)

Handles user login with Magic Links - users can sign in with their email without passwords:

### Avatar Upload Component (`src/components/Avatar.tsx`)

Manages profile photo uploads using Supabase Storage:

- Downloads existing avatar images
- Handles file uploads to the `avatars` bucket
- Provides visual feedback during upload

See the full component in [`src/components/Avatar.tsx`](src/components/Avatar.tsx).

### Account Management Component (`src/components/Account.tsx`)

Allows users to view and edit their profile:

- Fetches user profile data from the `profiles` table
- Updates profile information (username, website, avatar)
- Displays the current user's email
- Provides sign-out functionality

Key features:

- Uses the `user` prop (not `session`) passed from the parent component
- Implements proper cleanup with the `ignore` flag to prevent race conditions
- Updates profile data with `upsert` to handle both inserts and updates

See the full component in [`src/components/Account.tsx`](src/components/Account.tsx).

### Main App Component (`src/App.tsx`)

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
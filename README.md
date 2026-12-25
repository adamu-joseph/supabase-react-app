# Superdb – Student Grade Prediction System

Superdb is a web-based frontend for an ML-powered **Student Grade Prediction System**, built with React, TypeScript, Vite, and Supabase. It enables authenticated users to submit student background, learning-environment, engagement, and academic information to an externally hosted machine learning service and review the returned examination score predictions.

> **Note:** This repository provides the frontend interface and API integration layer only. It does not develop, train, host, or evaluate the underlying machine learning model.
> Check out my training model repository at [Trained ML Model](https://github.com/adamu-joseph/student-performance-indicator)

## Live Website

- [https://superdb.pages.dev](https://superdb.pages.dev)

## Features

### Student Grade Prediction
- **Dashboard** — Overview of user prediction activity, summary statistics derived from saved records, recent results, and a service connectivity check.
- **New Prediction** — Guided, multi-section student information form with validation, review before submission, and reset controls.
- **Prediction Results** — Displays the predicted score and any additional information returned by the external model API alongside the submitted inputs.
- **Prediction History** — Persistent per-user prediction history with search, detail review, and deletion.
- **About** — Explains the separation between the frontend application and the external machine learning model, along with an academic disclaimer.

### Account & Platform
- **Authentication** — Account registration, sign-in, sign-out, password recovery, password updates, and session management via Supabase Auth.
- **Profile Management** — Initial profile setup, profile viewing and editing, and profile picture uploads via Supabase Storage.
- **Offline Support** — Local browser caching for offline profile access and graceful handling of network errors.
- **Navigation & Responsive Design** — Clean workspace navigation with browser history support and mobile-friendly layouts.

## Technologies Used

- **Frontend:** React, TypeScript, Vite
- **Backend & Storage:** Supabase (PostgreSQL, Authentication, Storage, Row Level Security)
- **Offline Caching:** IndexedDB
- **External ML Integration:** Configurable HTTPS API
- **CI/CD & Hosting:** GitHub Actions, Cloudflare Pages

## Getting Started

### Prerequisites

- Node.js and npm
- A [Supabase](https://supabase.com/dashboard) project (for live authentication, storage, and persistence)
- An externally hosted HTTPS ML prediction API endpoint (for live predictions)

### Setup

1. **Database & Storage:** Create a Supabase project, configure the profiles and prediction history tables with Row Level Security policies, and set up an avatar storage bucket. Refer to the database documentation in the repository for details.
2. **Environment Variables:** Copy the example environment file and configure your Supabase credentials and external prediction API endpoint. Keep private API keys out of frontend environment variables.
3. **Install Dependencies:**

   ```bash
   npm install
   ```

4. **Run Locally:**

   ```bash
   npm run dev
   ```

5. **Build & Verify:**

   ```bash
   npm run build
   ```

## Security & Privacy

- Database access is protected with Row Level Security so authenticated users can only access and manage their own profile and prediction records.
- Only genuine responses returned by the external prediction API are saved as completed predictions.
- Private credentials for any external service should be managed through a secure backend proxy rather than exposed in client-side code.

## Disclaimer

Predictions displayed by Superdb are statistical estimates returned by an externally hosted machine learning model. They should not be treated as definitive measures of a student's academic ability or used as the sole basis for educational decisions.

## Acknowledgements

- [Supabase](https://supabase.com)
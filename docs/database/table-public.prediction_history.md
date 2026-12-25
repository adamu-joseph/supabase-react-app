# Public.Prediction_History Table

Stores genuine prediction requests and responses returned by the externally
hosted ML grade prediction API. Each record belongs to a single authenticated
user and is protected with Row Level Security (RLS).

This table is separate from `public.profiles` so existing profile management
functionality remains unchanged.

## Table summary

| Item | Value |
| --- | --- |
| Schema | `public` |
| Table | `prediction_history` |
| Primary key | `id` |
| Row owner | Authenticated user matching `auth.uid() = user_id` |
| Row deletion | Authenticated users |

## Notes

- Anonymous users receive no grants on `public.prediction_history`.
- Only genuine responses returned by the external ML API are inserted.
- `input_data` preserves the exact 19 student feature keys submitted to the API
  (`Exam_Score` is excluded as the target variable to prevent target leakage).
- `raw_response` preserves the exact JSON payload returned by the external API
  so additional returned attributes can be displayed without losing data.

## Indexing

```bash
  select *
    from public.prediction_history
    where user_id = auth.uid()
    order by created_at desc;
```

Performs two operations:
1. Filters records belonging to a particular user.
2. Sorts those records from newest to oldest.

The composite index implemented is designed to support PostgreSQL to scan and sort a large number of records fast.

## Row Level Security (RLS)

Ojective:

- Users can only view their own prediction records.
- Authenticated users cannot directly insert prediction records.
- Authenticated users cannot modify existing records.
- Users can delete their own prediction records.

## Edge Function handles insertion.

Supabase Edge Function – `save-prediction` handles insertion.
The authenticated frontend calls this function after receiving a successful
prediction; it does not insert directly into the protected table. Local preview
mode without Supabase credentials continues to use browser-local storage.

### 1. Purpose
Acts as a secure backend endpoint between the Superdb React frontend and Supabase PostgreSQL for storing successful student performance predictions.

### 2. Request Handling
- Accepts HTTP POST requests only.
- Handles CORS preflight requests.
- Requires JSON request payloads.
- Rejects unsupported HTTP methods.

### 3. Authentication
- Verifies user authentication using Supabase JWT.
- Retrieves the authenticated user's ID from verified claims.
- Rejects unauthenticated requests.
- Does not trust user IDs supplied by the frontend.

### 4. Payload Validation
- Validates the request body and required fields.
- Checks data types and field lengths.
- Accepts only successful predictions (`status: "success"`).
- Rejects unexpected fields and oversized requests.

### 5. Database Insertion
- Uses `ctx.supabaseAdmin` for privileged database access.
- Inserts records into `prediction_history`.
- The `service_role` has column-level `SELECT` permission for `id` and
  `created_at`, which the function returns after inserting a record.
- Automatically associates each record with the authenticated user.
- Returns the newly created record's ID and timestamp.

### 6. Error Handling
- Returns appropriate HTTP status codes.
- Handles invalid payloads, authentication failures and database errors.
- Logs server-side errors without exposing sensitive details.

### 7. Security
- Keeps privileged database credentials server-side.
- Works with the database's Row Level Security configuration.
- Prevents direct frontend insertion by relying on the Edge Function as the controlled insertion gateway.

### 8. Scope
- Stores successful predictions only.
- Does not generate predictions or train ML models.
- Does not retrieve, delete or update prediction history; those operations are handled separately.
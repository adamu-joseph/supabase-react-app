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

Edge Function handles insertion.
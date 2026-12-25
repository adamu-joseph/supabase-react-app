
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "npm:@supabase/server@^1";

type PredictionPayload = {
  input_data: Record<string, unknown>;
  raw_response: Record<string, unknown>;
  predicted_score?: number | null;
  predicted_grade?: string | null;
  status: "success";
  model_version: string;
  api_endpoint: string;
};

const MAX_REQUEST_SIZE = 1_000_000;

const ALLOWED_FIELDS = new Set([
  "input_data",
  "raw_response",
  "predicted_score",
  "predicted_grade",
  "status",
  "model_version",
  "api_endpoint",
]);

const jsonResponse = (
  body: Record<string, unknown>,
  status = 200,
) => {
  return Response.json(body, { status });
};

const isObject = (
  value: unknown,
): value is Record<string, unknown> => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

const isValidString = (
  value: unknown,
  maxLength: number,
): value is string => {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maxLength
  );
};

export default {
  fetch: withSupabase(
    { auth: "user" },
    async (req, ctx) => {
      try {
        // 1. Validate HTTP method

        if (req.method !== "POST") {
          return jsonResponse(
            { error: "Method not allowed" },
            405,
          );
        }

        // 2. Identify authenticated user

        const userId = ctx.userClaims?.id;

        if (!userId) {
          return jsonResponse(
            { error: "Unable to identify authenticated user" },
            401,
          );
        }

        // 3. Validate content type

        const contentType = req.headers
          .get("content-type")
          ?.split(";")[0]
          .trim()
          .toLowerCase();

        if (contentType !== "application/json") {
          return jsonResponse(
            { error: "Content-Type must be application/json" },
            415,
          );
        }

        // 4. Read and validate request size

        const rawBody = await req.text();

        const bodySize = new TextEncoder()
          .encode(rawBody).byteLength;

        if (bodySize > MAX_REQUEST_SIZE) {
          return jsonResponse(
            { error: "Request body exceeds the allowed size" },
            413,
          );
        }

        // 5. Parse JSON

        let parsedBody: unknown;

        try {
          parsedBody = JSON.parse(rawBody);
        } catch {
          return jsonResponse(
            { error: "Invalid JSON request body" },
            400,
          );
        }

        if (!isObject(parsedBody)) {
          return jsonResponse(
            { error: "Request body must be a JSON object" },
            400,
          );
        }

        const payload = parsedBody as Partial<PredictionPayload> &
          Record<string, unknown>;

        // 6. Reject unexpected fields

        const unexpectedFields = Object.keys(payload)
          .filter((field) => !ALLOWED_FIELDS.has(field));

        if (unexpectedFields.length > 0) {
          return jsonResponse(
            { error: "Request contains unsupported fields" },
            400,
          );
        }

        // 7. Validate input_data

        if (!isObject(payload.input_data)) {
          return jsonResponse(
            { error: "input_data must be a JSON object" },
            400,
          );
        }

        // 8. Validate raw_response

        if (!isObject(payload.raw_response)) {
          return jsonResponse(
            { error: "raw_response must be a JSON object" },
            400,
          );
        }

        // 9. Only successful predictions are accepted

        if (payload.status !== "success") {
          return jsonResponse(
            { error: "Only successful predictions can be saved" },
            400,
          );
        }

        // 10. Validate model_version

        if (!isValidString(payload.model_version, 100)) {
          return jsonResponse(
            { error: "model_version is required and must not exceed 100 characters" },
            400,
          );
        }

        // 11. Validate api_endpoint

        if (!isValidString(payload.api_endpoint, 2048)) {
          return jsonResponse(
            { error: "api_endpoint is required and must not exceed 2048 characters" },
            400,
          );
        }

        // 12. Validate predicted_score

        if (
          payload.predicted_score !== undefined &&
          payload.predicted_score !== null &&
          (
            typeof payload.predicted_score !== "number" ||
            !Number.isFinite(payload.predicted_score)
          )
        ) {
          return jsonResponse(
            { error: "predicted_score must be a valid number or null" },
            400,
          );
        }

        // 13. Validate predicted_grade

        if (
          payload.predicted_grade !== undefined &&
          payload.predicted_grade !== null &&
          (
            typeof payload.predicted_grade !== "string" ||
            payload.predicted_grade.length > 100
          )
        ) {
          return jsonResponse(
            { error: "predicted_grade must be a string of at most 100 characters or null" },
            400,
          );
        }

        // 14. Secure database insertion
        // user_id is derived exclusively from the verified JWT.
        // The admin client is used because authenticated users
        // deliberately have no direct INSERT policy.

        const { data, error } = await ctx.supabaseAdmin
          .from("prediction_history")
          .insert({
            user_id: userId,
            input_data: payload.input_data,
            raw_response: payload.raw_response,
            predicted_score: payload.predicted_score ?? null,
            predicted_grade: payload.predicted_grade ?? null,
            status: payload.status,
            model_version: payload.model_version.trim(),
            api_endpoint: payload.api_endpoint.trim(),
          })
          .select("id, created_at")
          .single();

        // 15. Handle database errors

        if (error) {
          console.error(
            "Prediction history insertion failed:",
            error,
          );

          return jsonResponse(
            { error: "Failed to save prediction history" },
            500,
          );
        }

        // 16. Return successful response

        return jsonResponse(
          {
            message: "Prediction saved successfully",
            prediction: data,
          },
          201,
        );

      } catch (error) {
        console.error(
          "Unexpected function error:",
          error,
        );

        return jsonResponse(
          { error: "An unexpected server error occurred" },
          500,
        );
      }
    },
  ),
};

// One small wrapper around fetch for every call to the Express API.
// All calls go to /api/* on this site; next.config.ts forwards them to Express.
// The login cookie is httpOnly: JavaScript never sees it, the browser just sends it along.

/** An error the API answered with, e.g. 401, 404 or 409, with its message. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { field: string; message: string }[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown; // sent as JSON, or as-is if it's FormData (file uploads)
  signal?: AbortSignal;
};

/** Calls the API and returns the parsed JSON (or undefined for 204 No Content). */
export async function api<T>(path: string, { method = "GET", body, signal }: Options = {}): Promise<T> {
  const isForm = body instanceof FormData;
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    credentials: "same-origin",
    // FormData sets its own Content-Type (with the multipart boundary), so leave it out
    headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Turns a failed response into an ApiError, using the server's { error, details } body. */
export async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
    details?: { field: string; message: string }[];
  } | null;
  return new ApiError(response.status, body?.error ?? defaultMessage(response.status), body?.details);
}

function defaultMessage(status: number): string {
  if (status === 401) return "Please log in again.";
  if (status === 404) return "Not found.";
  if (status === 429) return "Too many requests. Please try again later.";
  if (status >= 500) return "The server had a problem. Please try again.";
  return "Something went wrong.";
}

/** A readable message for any error (ApiError, network failure, …). */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.details?.[0]?.message ?? err.message;
  if (err instanceof TypeError) return "Can't reach the server. Is it running?";
  return err instanceof Error ? err.message : "Something went wrong.";
}

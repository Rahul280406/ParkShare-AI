/** Calls our own API from the browser and turns error responses into ApiError. */
export class ApiError extends Error {
  constructor(message: string, public code: string, public status: number, public fields: Record<string, string> = {}) { super(message); }
}

export async function api<T = { ok: true }>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const form = options.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(path, {
      method: options.method ?? (options.body ? "POST" : "GET"),
      headers: options.body && !form ? { "Content-Type": "application/json" } : undefined,
      body: form ? (options.body as FormData) : options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError("Cannot reach ParkShare. Check your connection and try again.", "OFFLINE", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error ?? {};
    throw new ApiError(e.message ?? "Something went wrong. Please try again.", e.code ?? "ERROR", res.status, e.fields);
  }
  return data as T;
}
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

/** Only follow ?next= links that stay on this site. */
export const safeNext = (next: string | null | undefined) =>
  next && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : null;

interface Envelope<T> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly code: string | undefined,
  ) {
    super(message);
  }
}

const FALLBACK = "Something went wrong on our side. Try again in a moment.";

/** POSTs JSON to one of our routes and unwraps the { success, data, error } envelope. */
export async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    if (typeof navigator !== "undefined" && !navigator.onLine) throw new ApiRequestError("You’re offline. Try again when you’re back.", "offline");
    throw new ApiRequestError("Kaki couldn’t be reached. Try again in a moment.", "server");
  }
  const json = (await res.json().catch(() => ({}))) as Envelope<T>;
  if (!res.ok || !json.success || json.data === undefined) {
    throw new ApiRequestError(json.error ?? FALLBACK, json.code);
  }
  return json.data;
}

export function errorCode(e: unknown): string | undefined {
  return e instanceof ApiRequestError ? e.code : undefined;
}

export class ApiError extends Error {
  status: number;
  fields: Record<string, string[]>;
  constructor(status: number, message: string, fields: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export const UNAUTHORIZED_EVENT = "people:unauthorized";

async function request<T>(method: string, path: string, body?: unknown, raw?: BodyInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  if (res.status === 401 && !path.startsWith("/auth/login")) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON body */
  }

  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; errors?: Record<string, string[]>; title?: string };
    const fields = d.errors ?? {};
    const first = Object.values(fields)[0]?.[0];
    const fallback =
      res.status === 429 ? "Too many attempts. Wait a minute and try again." :
      res.status >= 500 ? "Something went wrong on the server. Try again in a moment." :
      "That didn't work.";
    throw new ApiError(res.status, d.error ?? first ?? fallback, fields);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  del: (path: string) => request<void>("DELETE", path),
  postRaw: <T>(path: string, json: string) =>
    request<T>("POST", path, {}, new Blob([json], { type: "application/json" })),
  text: async (path: string) => {
    const res = await fetch(`/api${path}`, { credentials: "same-origin" });
    if (res.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    if (!res.ok) throw new ApiError(res.status, "Couldn't download the backup.");
    return res.text();
  },
};

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "That didn't work.";
}

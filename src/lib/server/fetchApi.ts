import 'server-only';

const INTERNAL_API_URL =
  process.env.INTERNAL_API_URL ||
  (process.env.NODE_ENV === 'production' ? 'http://edgetech-api-container:5001' : 'http://localhost:5001');

export type ApiResult<T> = { data: T; missing: false } | { data: null; missing: boolean };

/**
 * Reads the API while a page renders on the server, and reuses the answer for a minute.
 * It never throws: the API is unreachable during the Docker build, and may be restarting later.
 * A page that gets no data falls back to loading it in the browser. `missing` means a real 404.
 */
export async function fetchApi<T>(path: string): Promise<ApiResult<T>> {
  try {
    const response = await fetch(`${INTERNAL_API_URL}/api${path}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { data: null, missing: response.status === 404 };
    return { data: (await response.json()) as T, missing: false };
  } catch {
    return { data: null, missing: false };
  }
}

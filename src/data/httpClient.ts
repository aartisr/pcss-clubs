export interface JsonResult<T> { ok: boolean; status: number; body: T | null }

/** fetch + tolerant JSON parsing; rejects only on network failure or abort. */
export async function fetchJson<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<JsonResult<T>> {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => null) as T | null;
  return { ok: response.ok, status: response.status, body };
}

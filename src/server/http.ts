/** Shared JSON response for API handlers; responses are uncacheable unless a caller overrides Cache-Control. */
export function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

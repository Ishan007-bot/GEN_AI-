const base = import.meta.env.VITE_API_URL || "/api";

// Small fetch wrapper. Throws an Error carrying the server's message and status.
export async function api(path, method = "GET", body) {
  let res;
  try {
    res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error("Cannot reach the server. Is the API running?"), { status: 0 });
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error || "Request failed"), { status: res.status });
  return data;
}

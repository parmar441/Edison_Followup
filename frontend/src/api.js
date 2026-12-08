async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const getMe = () => request("/api/me");
export const login = (username, password) =>
  request("/api/login", { method: "POST", body: JSON.stringify({ username, password }) });
export const logout = () => request("/api/logout", { method: "POST" });

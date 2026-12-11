async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const send = (method) => (path, body = {}) => request(path, { method, body });
const post = send("POST");
const put = send("PUT");
const patch = send("PATCH");
const del = send("DELETE");

// Auth
export const getMe = () => request("/api/me");
export const getMyProfile = () => request("/api/me/profile");
export const getConfig = () => request("/api/config");
export const login = (username, password) => post("/api/login", { username, password });
export const loginWithGoogle = (credential) => post("/api/login/google", { credential });
export const logout = () => post("/api/logout");
export const changePassword = (current_password, new_password) =>
  post("/api/me/password", { current_password, new_password });

// Events
export const listEvents = () => request("/api/events");
export const getEvent = (id) => request(`/api/events/${id}`);
export const createEvent = (event) => post("/api/events", event);
export const updateEvent = (id, event) => patch(`/api/events/${id}`, event);
export const deleteEvent = (id) => del(`/api/events/${id}`);
export const setAttendance = (eventId, memberId, present) =>
  put(`/api/events/${eventId}/attendance/${memberId}`, { present });

// Members
export const listMembers = () => request("/api/members");
export const getMember = (id) => request(`/api/members/${id}`);
export const createMember = (member) => post("/api/members", member);
export const updateMember = (id, member) => patch(`/api/members/${id}`, member);
export const deleteMember = (id) => del(`/api/members/${id}`);
export const bulkUpdateMembers = (ids, changes) => post("/api/members/bulk-update", { ids, changes });
export const bulkDeleteMembers = (ids) => post("/api/members/bulk-delete", { ids });
// file: { filename, content (base64) }; save=false only checks the file and shows what would be added
export const importMembers = (file, save) => post("/api/members/import", { ...file, save });
export const listAdminNames = () => request("/api/admins");

// Users (admins)
export const listUsers = () => request("/api/users");
export const createUser = (user) => post("/api/users", user);
export const updateUser = (username, changes) => patch(`/api/users/${username}`, changes);
export const deleteUser = (username) => del(`/api/users/${username}`);

// Fridays (Sabha topic, Thal menu, Thal bookings)
export const listFridays = () => request("/api/fridays");
export const updateFriday = (day, changes) => patch(`/api/fridays/${day}`, changes);
export const requestThal = (day, person) => post(`/api/fridays/${day}/thal`, person);
export const decideThal = (day, id, status) => put(`/api/fridays/${day}/thal/${id}`, { status });
export const cancelThal = (day, id) => del(`/api/fridays/${day}/thal/${id}`);

// Public (no login): Thal booking form
export const listPublicFridays = () => request("/api/public/fridays");
export const bookThalPublic = (booking) => post("/api/public/thal", booking);

export const ROLE_LABEL = { member: "Member", kitchen_sevak: "Kitchen Sevak", admin: "Admin" };

const LEVEL = { member: 0, kitchen_sevak: 1, admin: 2 };

// True when the user's role is the given role or higher (member < kitchen_sevak < admin).
export const atLeast = (user, role) => (LEVEL[user.role] ?? 0) >= LEVEL[role];

export const isKitchen = (user) => user.role === "kitchen_sevak";

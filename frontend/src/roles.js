export const ROLE_LABEL = { member: "Member", admin: "Admin", superadmin: "Super admin" };
const LEVEL = { member: 0, admin: 1, superadmin: 2 };
export const atLeast = (user, role) => (LEVEL[user.role] ?? 0) >= LEVEL[role];

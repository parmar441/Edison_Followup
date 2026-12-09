export const ROLE_LABEL = { member: "Member", kitchen_sevak: "Kitchen Sevak", admin: "Admin", superadmin: "Admin" };
const LEVEL = { member: 0, kitchen_sevak: 1, admin: 2, superadmin: 2 };
export const atLeast = (user, role) => (LEVEL[user.role] ?? 0) >= LEVEL[role];
export const isKitchen = (user) => user.role === "kitchen_sevak";

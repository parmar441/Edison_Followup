// "7138358287" -> "(713) 835-8287"
export const formatPhone = (p) =>
  /^\d{10}$/.test(p || "") ? `(${p.slice(0, 3)}) ${p.slice(3, 6)}-${p.slice(6)}` : p || "";

export const prettyDate = (day) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });

// "2026-12-11" -> { dow: "Fri", day: "11", month: "Dec", year: "2026" }
export function dateParts(day) {
  const d = new Date(`${day}T12:00:00`);
  return {
    dow: d.toLocaleDateString(undefined, { weekday: "short" }),
    day: String(d.getDate()),
    month: d.toLocaleDateString(undefined, { month: "short" }),
    year: String(d.getFullYear()),
  };
}

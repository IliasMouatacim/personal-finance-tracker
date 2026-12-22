/**
 * Transactions happen on a calendar day, not at an instant. Days travel as
 * "YYYY-MM-DD" and months as "YYYY-MM", so no time zone can shift them.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** Today in the viewer's own time zone. */
export function todayLocal(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function monthOf(day: string): string {
  return day.slice(0, 7);
}

export function addMonths(month: string, delta: number): string {
  const [year, m] = month.split("-").map(Number);
  const index = year * 12 + (m - 1) + delta;
  return `${String(Math.floor(index / 12)).padStart(4, "0")}-${pad((index % 12) + 1)}`;
}

/** The `count` months that end with `month`, oldest first. */
export function monthsEndingAt(month: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) =>
    addMonths(month, i - count + 1),
  );
}

/** Days are stored as midnight UTC. */
export function dayToDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export function dateToDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Half-open UTC range covering a month. */
export function monthRange(month: string): { start: Date; end: Date } {
  return {
    start: dayToDate(`${month}-01`),
    end: dayToDate(`${addMonths(month, 1)}-01`),
  };
}

export function formatMonth(
  month: string,
  style: "long" | "short" = "long",
): string {
  return dayToDate(`${month}-01`).toLocaleDateString("en-US", {
    month: style,
    ...(style === "long" ? { year: "numeric" as const } : {}),
    timeZone: "UTC",
  });
}

export function formatDay(day: string): string {
  return dayToDate(day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

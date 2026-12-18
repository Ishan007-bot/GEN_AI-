// Deterministic planning rules. Everything here is plain JavaScript so it can
// be tested without Gemini, and so no limit depends on a prompt instruction.

const DAY_MS = 24 * 60 * 60 * 1000;

export const MAX_PLAN_DAYS = 30;
// Matches the generatedPlan maxlength on the StudyPlan model.
export const MAX_PLAN_CHARS = 50_000;

export const isObjectId = (value) =>
  typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);

export const isUuid = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

// Midnight UTC of the calendar day that contains `date`.
function utcDay(date) {
  const d = new Date(date);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

// Calendar days from today to the deadline, counting both ends.
// Deadline today -> 1, deadline four days after today -> 5.
export function inclusiveUtcDays(deadline, now = new Date()) {
  return Math.round((utcDay(deadline) - utcDay(now)) / DAY_MS) + 1;
}

export function availableHours(days, hoursPerDay) {
  return Math.round(days * hoursPerDay * 100) / 100;
}

// Validates a goal's planning window using only values stored in MongoDB.
// Returns { days, availableHours } or { error } (an HTTP 400 message).
export function planWindow(goal, now = new Date()) {
  const days = inclusiveUtcDays(goal.deadline, now);
  if (!Number.isFinite(days)) {
    return { error: "Study goal deadline is invalid" };
  }
  if (days <= 0) {
    return { error: "Study goal deadline has already passed" };
  }
  if (days > MAX_PLAN_DAYS) {
    return { error: `AI plans currently support up to ${MAX_PLAN_DAYS} days` };
  }
  return { days, availableHours: availableHours(days, goal.hoursPerDay) };
}

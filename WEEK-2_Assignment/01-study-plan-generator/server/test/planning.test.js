import test from "node:test";
import assert from "node:assert/strict";
import {
  availableHours, inclusiveUtcDays, isObjectId, isUuid, planWindow,
} from "../utils/planning.js";

const now = new Date("2026-12-18T10:30:00Z");
const goal = (deadline, hoursPerDay = 1.5) => ({ deadline: new Date(deadline), hoursPerDay });

test("inclusive UTC calendar days count today and the deadline", () => {
  assert.equal(inclusiveUtcDays("2026-12-22", now), 5); // four days after today
  assert.equal(inclusiveUtcDays("2026-12-18", now), 1); // deadline today
  assert.equal(inclusiveUtcDays("2026-12-17", now), 0); // yesterday
  // Crosses a month and a year boundary.
  assert.equal(inclusiveUtcDays("2027-01-01", now), 15);
});

test("the time of day does not change the count", () => {
  // 00:00 UTC and 23:59 UTC on the same date are the same calendar day.
  assert.equal(inclusiveUtcDays("2026-12-22T23:59:59Z", new Date("2026-12-18T00:00:00Z")), 5);
  assert.equal(inclusiveUtcDays("2026-12-22T00:00:00Z", new Date("2026-12-18T23:59:59Z")), 5);
  // 02:00 IST on 19 Dec is still 18 Dec in UTC, so "today" is the 18th.
  assert.equal(inclusiveUtcDays("2026-12-22", new Date("2026-12-19T02:00:00+05:30")), 5);
});

test("the brief's example: 4 days after today at 1.5 h/day is 5 days and 7.5 hours", () => {
  assert.deepEqual(planWindow(goal("2026-12-22"), now), { days: 5, availableHours: 7.5 });
  assert.deepEqual(planWindow(goal("2026-12-18"), now), { days: 1, availableHours: 1.5 });
  assert.equal(availableHours(3, 0.5), 1.5);
  assert.equal(availableHours(7, 1.3), 9.1); // rounded to 2 decimals, no float noise
});

test("past deadlines and windows over 30 days are rejected", () => {
  assert.match(planWindow(goal("2026-12-17"), now).error, /already passed/);
  assert.equal(planWindow(goal("2027-01-16"), now).days, 30); // exactly 30 is allowed
  assert.match(planWindow(goal("2027-01-17"), now).error, /up to 30 days/);
  assert.match(planWindow(goal("not a date"), now).error, /invalid/);
});

test("ID validators", () => {
  assert.ok(isObjectId("64b7f0c2a1b2c3d4e5f60718"));
  for (const bad of [undefined, 42, "", "xyz", "64b7f0c2a1b2c3d4e5f6071"]) assert.equal(isObjectId(bad), false);
  assert.ok(isUuid("123e4567-e89b-42d3-a456-426614174000"));
  assert.equal(isUuid("not-a-uuid"), false);
});

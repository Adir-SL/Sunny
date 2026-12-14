import assert from "node:assert/strict";
import test from "node:test";
import { heroTime, hourCovers, hourIndexAt } from "../js/format.js";

const zone = "Asia/Jerusalem";

/** Forecast hours starting at `firstIso`, one per hour, shaped like Google Weather's. */
function hoursFrom(firstIso, count) {
  const first = new Date(firstIso).getTime();
  return Array.from({ length: count }, (_, index) => {
    const start = new Date(first + index * 3600 * 1000);
    return {
      interval: { startTime: start.toISOString(), endTime: new Date(start.getTime() + 3600 * 1000).toISOString() },
      displayDateTime: { year: 2026, month: 12, day: 14, hours: 14 + index, minutes: 0 },
    };
  });
}

// 14:00 Jerusalem (UTC+2) is 12:00 UTC.
const hours = hoursFrom("2026-12-14T12:00:00Z", 6);
const clock = (date) => new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);

test("an hour covers its own start and not its end", () => {
  assert.equal(hourCovers(hours[0], new Date("2026-12-14T12:00:00Z"), zone), true);
  assert.equal(hourCovers(hours[0], new Date("2026-12-14T12:59:59Z"), zone), true);
  assert.equal(hourCovers(hours[0], new Date("2026-12-14T13:00:00Z"), zone), false);
  assert.equal(hourIndexAt(hours, new Date("2026-12-14T13:10:00Z"), zone), 1);
  assert.equal(hourIndexAt(hours, new Date("2026-12-15T13:10:00Z"), zone), -1);
});

test("going back to a passed first hour shows that hour, not the live clock", () => {
  // Forecast loaded at 14:50, now 15:10: the first slot is 14:00, which has passed.
  const now = new Date("2026-12-14T13:10:00Z");
  const at15 = heroTime(hours[1], now, zone);
  assert.equal(at15.live, true);
  assert.equal(clock(at15.moment), "15:10");
  const at14 = heroTime(hours[0], now, zone);
  assert.equal(at14.live, false);
  assert.equal(clock(at14.moment), "14:00");
});

test("moving back and forth always shows the picked hour", () => {
  const now = new Date("2026-12-14T12:20:00Z"); // 14:20, first slot under way
  const path = [0, 1, 2, 1, 0, 3, 2, 1, 0, 1, 0];
  for (const index of path) {
    const { moment, live } = heroTime(hours[index], now, zone);
    if (index === 0) {
      assert.equal(live, true);
      assert.equal(clock(moment), "14:20");
    } else {
      assert.equal(live, false);
      assert.equal(clock(moment), `${14 + index}:00`);
    }
  }
});

test("an hour with no interval falls back to its displayed time", () => {
  const hour = { displayDateTime: { year: 2026, month: 12, day: 14, hours: 17, minutes: 0 } };
  const { moment, live } = heroTime(hour, new Date("2026-12-14T12:20:00Z"), zone);
  assert.equal(live, false);
  assert.equal(clock(moment), "17:00");
});

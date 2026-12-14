import assert from "node:assert/strict";
import test from "node:test";
import {
  SWIPE_DISTANCE,
  clampDay,
  dayChangeLine,
  dayMoment,
  dayOffsetLabel,
  dayPrecipPercent,
  dragOffset,
  heroDayCount,
  swipeHintStep,
  swipeTarget,
  todayDayIndex,
} from "../js/days.js";
import { buildMockResponses } from "../js/mock.js";

const zone = "Asia/Jerusalem";

function day(year, month, dayOfMonth, extra = {}) {
  return { displayDate: { year, month, day: dayOfMonth }, ...extra };
}

const days = [day(2026, 12, 13), day(2026, 12, 14), day(2026, 12, 15), day(2026, 12, 16)];

test("today is found in the daily forecast by the place's date, not the device's", () => {
  // 23:30 UTC on the 13th is already 01:30 on the 14th in Jerusalem.
  assert.equal(todayDayIndex(days, new Date("2026-12-13T23:30:00Z"), zone), 1);
  assert.equal(todayDayIndex(days, new Date("2026-12-13T12:00:00Z"), zone), 0);
  assert.equal(todayDayIndex([], new Date(), zone), 0);
  assert.equal(todayDayIndex(days, new Date("2027-01-20T12:00:00Z"), zone), 0);
});

test("the card can show today and each later day the forecast covers", () => {
  assert.equal(heroDayCount(days, new Date("2026-12-14T10:00:00Z"), zone), 3);
  assert.equal(heroDayCount([], new Date(), zone), 1);
  const sample = buildMockResponses({ lat: 32, lng: 34.8, timeZone: zone }, new Date("2026-12-14T10:00:00Z"));
  assert.equal(heroDayCount(sample.days.forecastDays, new Date("2026-12-14T10:00:00Z"), zone), 10);
});

test("day offsets stay inside the forecast", () => {
  assert.equal(clampDay(-1, 10), 0);
  assert.equal(clampDay(4, 10), 4);
  assert.equal(clampDay(12, 10), 9);
  assert.equal(clampDay(3, 0), 0);
});

test("days are labelled from today", () => {
  assert.equal(dayOffsetLabel(0), "Today");
  assert.equal(dayOffsetLabel(1), "Tomorrow");
  assert.equal(dayOffsetLabel(4), "In 4 days");
});

test("a swipe left moves to the next day, a swipe right moves back, and both stop at the ends", () => {
  assert.equal(swipeTarget({ dx: -SWIPE_DISTANCE, offset: 0, count: 10 }), 1);
  assert.equal(swipeTarget({ dx: SWIPE_DISTANCE + 10, offset: 3, count: 10 }), 2);
  assert.equal(swipeTarget({ dx: 120, offset: 0, count: 10 }), 0);
  assert.equal(swipeTarget({ dx: -120, offset: 9, count: 10 }), 9);
  // Too short and too slow: stay.
  assert.equal(swipeTarget({ dx: -30, durationMs: 400, offset: 2, count: 10 }), 2);
  // Short but quick flick: move.
  assert.equal(swipeTarget({ dx: -30, durationMs: 50, offset: 2, count: 10 }), 3);
});

test("dragging past the first or last day is damped", () => {
  assert.equal(dragOffset(100, { offset: 0, count: 10 }), 25);
  assert.equal(dragOffset(-100, { offset: 9, count: 10 }), -25);
  assert.equal(dragOffset(-100, { offset: 0, count: 10 }), -100);
});

test("a later day is compared with the day before it", () => {
  const today = day(2026, 12, 14, { maxTemperature: { degrees: 17 } });
  const tomorrow = day(2026, 12, 15, { maxTemperature: { degrees: 15.2 } });
  const after = day(2026, 12, 16, { maxTemperature: { degrees: 18 } });
  assert.equal(dayChangeLine(tomorrow, today, 1, "c"), "2° cooler than today");
  assert.equal(dayChangeLine(after, tomorrow, 2, "c"), "3° hotter than Tuesday");
  assert.equal(dayChangeLine(after, null, 2, "c"), "");
});

test("a day's rain chance is the higher of day and night", () => {
  assert.equal(dayPrecipPercent({
    daytimeForecast: { precipitation: { probability: { percent: 20 } } },
    nighttimeForecast: { precipitation: { probability: { percent: 55 } } },
  }), 55);
  assert.equal(dayPrecipPercent({}), null);
});

test("a day's moment falls on that date in the place's zone", () => {
  assert.equal(dayMoment(day(2026, 12, 15), zone).toISOString(), "2026-12-15T10:00:00.000Z");
  assert.equal(dayMoment({}, zone), null);
});

test("the swipe nudge shows on the first few visits and stops once someone has swiped", () => {
  assert.deepEqual(swipeHintStep(null, 3), { show: true, next: "1" });
  assert.deepEqual(swipeHintStep("2", 3), { show: true, next: "3" });
  assert.deepEqual(swipeHintStep("3", 3), { show: false, next: null });
  assert.deepEqual(swipeHintStep("done", 3), { show: false, next: null });
});

test("the finger's speed at release decides a short swipe", () => {
  assert.equal(swipeTarget({ dx: -30, velocity: -0.8, offset: 2, count: 10 }), 3);
  assert.equal(swipeTarget({ dx: 30, velocity: 0.8, offset: 2, count: 10 }), 1);
  // Slow at release and short: stays put.
  assert.equal(swipeTarget({ dx: -30, velocity: -0.05, offset: 2, count: 10 }), 2);
  // Dragged far, then eased back slowly: distance still counts.
  assert.equal(swipeTarget({ dx: -90, velocity: 0.1, offset: 2, count: 10 }), 3);
  // Dragged far, then flicked back: cancelled.
  assert.equal(swipeTarget({ dx: -90, velocity: 0.9, offset: 2, count: 10 }), 2);
});

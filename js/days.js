/**
 * The main card can show today or a later day of the daily forecast.
 * These helpers are pure so they can be tested without a page.
 */

import { dateKey, dateKeyInZone, degreesOf, formatTempChange, precipPercent, zonedTimeToUtc } from "./format.js";

/** How far a finger has to travel (in CSS pixels) before a swipe changes the day. */
export const SWIPE_DISTANCE = 56;
/** A quick flick counts even when it is short: pixels per millisecond. */
export const SWIPE_VELOCITY = 0.45;

/** Index in `forecastDays` of the day under way at `now`, or 0 when the list doesn't name it. */
export function todayDayIndex(days, now, timeZone) {
  const today = dateKeyInZone(now, timeZone);
  const index = (days || []).findIndex((day) => {
    const d = day?.displayDate;
    return d?.year && dateKey(d.year, d.month, d.day) === today;
  });
  return index >= 0 ? index : 0;
}

/** How many days the card can show, counting today. */
export function heroDayCount(days, now, timeZone) {
  const list = days || [];
  if (!list.length) return 1;
  return Math.max(1, list.length - todayDayIndex(list, now, timeZone));
}

/** Keep a day offset inside 0 … count - 1. */
export function clampDay(offset, count) {
  const n = Number(offset) || 0;
  return Math.max(0, Math.min(Math.max(1, count) - 1, Math.trunc(n)));
}

/** "Today", "Tomorrow", "In 3 days". */
export function dayOffsetLabel(offset) {
  if (offset <= 0) return "Today";
  if (offset === 1) return "Tomorrow";
  return `In ${offset} days`;
}

/**
 * Which day a finished drag lands on. Dragging left (negative dx) moves to a later day,
 * dragging right moves back. A short quick flick counts too.
 */
export function swipeTarget({ dx, durationMs = Infinity, velocity = null, offset, count }) {
  const distance = Math.abs(dx);
  // A flick at release decides on its own, in the direction it was going.
  if (velocity != null && Math.abs(velocity) >= SWIPE_VELOCITY && distance >= 16 && Math.sign(velocity) === Math.sign(dx)) {
    return clampDay(offset + (velocity < 0 ? 1 : -1), count);
  }
  // A flick back toward where it started cancels the swipe.
  if (velocity != null && Math.abs(velocity) >= SWIPE_VELOCITY && Math.sign(velocity) !== Math.sign(dx)) return offset;
  const speed = velocity == null && durationMs > 0 ? distance / durationMs : 0;
  const decided = distance >= SWIPE_DISTANCE || (distance >= 16 && speed >= SWIPE_VELOCITY);
  if (!decided) return offset;
  return clampDay(offset + (dx < 0 ? 1 : -1), count);
}

/** The finger's travel, damped when there's no day to move to in that direction. */
export function dragOffset(dx, { offset, count }) {
  const blocked = (dx > 0 && offset <= 0) || (dx < 0 && offset >= count - 1);
  return blocked ? dx * 0.25 : dx;
}

/** Noon on a forecast day, in the place's time zone: a moment that is safely inside that date. */
export function dayMoment(day, timeZone) {
  const d = day?.displayDate;
  if (!d?.year) return null;
  return zonedTimeToUtc(d.year, d.month, d.day, 12, 0, timeZone);
}

/** "Tuesday" for a forecast day. */
export function dayWeekday(day) {
  const d = day?.displayDate;
  if (!d?.year) return "";
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(d.year, d.month - 1, d.day, 12)));
}

/** The part of a forecast day the card describes: the daytime forecast, else the full day, else the night. */
export function dayPart(day) {
  return day?.daytimeForecast || day?.fullDayForecast || day?.nighttimeForecast || {};
}

/** Highest precipitation chance across the day and the night, or null when neither says. */
export function dayPrecipPercent(day) {
  const values = [dayPart(day).precipitation, day?.nighttimeForecast?.precipitation]
    .map((value) => precipPercent(value))
    .filter((value) => value != null);
  return values.length ? Math.max(...values) : null;
}

/** "2° cooler than today" for a later day, comparing its high with the day before it. */
export function dayChangeLine(day, previousDay, offset, unit) {
  const high = degreesOf(day?.maxTemperature);
  const before = degreesOf(previousDay?.maxTemperature);
  if (high == null || before == null) return "";
  const than = offset <= 1 ? "today" : dayWeekday(previousDay) || "the day before";
  return formatTempChange(high - before, unit, than);
}

/**
 * Whether to nudge the card this visit, given what the browser stored last time.
 * Returns the value to store next, or null when nothing should change.
 */
export function swipeHintStep(stored, visits) {
  if (stored === "done") return { show: false, next: null };
  const seen = Number(stored) || 0;
  if (seen >= visits) return { show: false, next: null };
  return { show: true, next: String(seen + 1) };
}

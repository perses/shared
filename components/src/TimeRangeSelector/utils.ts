// Copyright The Perses Authors
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { tz } from '@date-fns/tz';
import type { AbsoluteTimeRange, DurationString, RelativeTimeRange, TimeRangeValue } from '@perses-dev/spec';
import { isDurationString, isRelativeTimeRange, parseDurationString, toAbsoluteTimeRange } from '@perses-dev/spec';
import { isBefore, isValid, milliseconds, parse, sub } from 'date-fns';

import { formatWithTimeZone } from '../utils';

export const DATE_TIME_FORMAT = 'yyyy-MM-dd HH:mm:ss';
export const DATE_FORMAT = 'yyyy-MM-dd';
export const NOW_EXPRESSION = 'now';
const OUT_OF_RANGE_ERROR = 'Date is out of range';

export type TimeRangeField = 'from' | 'to';

/**
 * Raw text of the "From" and "To" fields. Each one is either `now`, `now-<duration>` or a date formatted with
 * {@link DATE_TIME_FORMAT}.
 */
export interface TimeRangeInputs {
  from: string;
  to: string;
  /**
   * Exact instants the fields were filled from (e.g. the current time range, a paste or a time zone change), used while
   * the field text is unchanged. The text has a second precision and can be ambiguous when the clocks go back, e.g.
   * `02:30:00` twice in Berlin when leaving summer time.
   */
  instants?: Partial<Record<TimeRangeField, Date>>;
}

export type TimeExpression =
  | { kind: 'now' }
  | { kind: 'relative'; duration: DurationString }
  | { kind: 'absolute'; date: Date };

export interface ParsedTimeRangeInputs {
  value?: TimeRangeValue;
  fromError?: string;
  toError?: string;
}

const RELATIVE_EXPRESSION_REGEX = /^now\s*-\s*(\S+)$/i;
const DURATION_INPUT_REGEX = /^(\d+)\s*([a-z]+)$/;

const DURATION_UNIT_ALIASES: Record<string, string> = {
  s: 's',
  sec: 's',
  secs: 's',
  second: 's',
  seconds: 's',
  m: 'm',
  min: 'm',
  mins: 'm',
  minute: 'm',
  minutes: 'm',
  h: 'h',
  hr: 'h',
  hrs: 'h',
  hour: 'h',
  hours: 'h',
  d: 'd',
  day: 'd',
  days: 'd',
  w: 'w',
  week: 'w',
  weeks: 'w',
  y: 'y',
  year: 'y',
  years: 'y',
};

/**
 * Returns the time zone to give to date-fns, or undefined to use the browser time zone.
 */
function getDateFnsTimeZone(timeZone: string): string | undefined {
  const lower = timeZone.toLowerCase();
  if (lower === 'local' || lower === 'browser') {
    return undefined;
  }
  return lower === 'utc' ? 'UTC' : timeZone;
}

export function getDurationMs(duration: DurationString): number {
  return milliseconds(parseDurationString(duration));
}

/**
 * Identity of a relative time range: ranges with the same duration but a different end are different ranges.
 */
export function getRelativeRangeKey(range: RelativeTimeRange): string {
  return `${range.pastDuration}|${range.end?.getTime() ?? NOW_EXPRESSION}`;
}

/**
 * Whether the range is the rolling "Last <duration>" range, ending now.
 */
export function isRollingRange(range: RelativeTimeRange, duration: DurationString): boolean {
  return range.end === undefined && range.pastDuration === duration;
}

/**
 * Parse a date formatted with {@link DATE_TIME_FORMAT} in the given time zone.
 */
export function parseDateTime(text: string, timeZone: string): Date | undefined {
  const zone = getDateFnsTimeZone(timeZone);
  const date = zone
    ? parse(text, DATE_TIME_FORMAT, new Date(0), { in: tz(zone) })
    : parse(text, DATE_TIME_FORMAT, new Date(0));
  return isValid(date) ? new Date(date.getTime()) : undefined;
}

/**
 * Parse a time field value: `now`, `now-<duration>` (e.g. `now-1h`) or an absolute date.
 */
export function parseTimeExpression(text: string, timeZone: string, instant?: Date): TimeExpression | undefined {
  const trimmed = text.trim();
  if (instant && isValid(instant) && formatWithTimeZone(instant, DATE_TIME_FORMAT, timeZone) === trimmed) {
    return { kind: 'absolute', date: instant };
  }
  if (trimmed.toLowerCase() === NOW_EXPRESSION) {
    return { kind: 'now' };
  }
  const relativeMatch = RELATIVE_EXPRESSION_REGEX.exec(trimmed);
  if (relativeMatch) {
    const duration = relativeMatch[1] ?? '';
    return isDurationString(duration) && getDurationMs(duration) > 0 ? { kind: 'relative', duration } : undefined;
  }
  const date = parseDateTime(trimmed, timeZone);
  return date ? { kind: 'absolute', date } : undefined;
}

export function resolveTimeExpression(expression: TimeExpression, now: Date): Date {
  switch (expression.kind) {
    case 'now':
      return now;
    case 'relative':
      return sub(now, parseDurationString(expression.duration));
    case 'absolute':
      return expression.date;
  }
}

/**
 * Convert the "From" and "To" fields into a time range. `now-<duration>` to `now` is kept relative, any other
 * combination is resolved to an absolute time range.
 */
export function parseTimeRangeInputs(inputs: TimeRangeInputs, timeZone: string, now: Date): ParsedTimeRangeInputs {
  return resolveTimeRangeExpressions(parseTimeRangeExpressions(inputs, timeZone), now);
}

export interface TimeRangeExpressions {
  from?: TimeExpression;
  to?: TimeExpression;
}

/**
 * Parse the "From" and "To" fields, undefined when a field is invalid.
 */
export function parseTimeRangeExpressions(inputs: TimeRangeInputs, timeZone: string): TimeRangeExpressions {
  return {
    from: parseTimeExpression(inputs.from, timeZone, inputs.instants?.from),
    to: parseTimeExpression(inputs.to, timeZone, inputs.instants?.to),
  };
}

/**
 * Resolve parsed "From" and "To" fields into a time range, see {@link parseTimeRangeInputs}.
 */
export function resolveTimeRangeExpressions({ from, to }: TimeRangeExpressions, now: Date): ParsedTimeRangeInputs {
  const fromError = from ? undefined : 'Use yyyy-MM-dd HH:mm:ss or now-<duration> (e.g. now-1h)';
  const toError = to ? undefined : 'Use yyyy-MM-dd HH:mm:ss, now or now-<duration>';
  if (!from || !to) {
    return { fromError, toError };
  }
  const start = resolveTimeExpression(from, now);
  const end = resolveTimeExpression(to, now);
  // A valid duration can still go past the dates JavaScript supports, e.g. `now-1000000y`.
  if (!isValid(start) || !isValid(end)) {
    return {
      fromError: isValid(start) ? undefined : OUT_OF_RANGE_ERROR,
      toError: isValid(end) ? undefined : OUT_OF_RANGE_ERROR,
    };
  }
  if (from.kind === 'relative' && to.kind === 'now') {
    return { value: { pastDuration: from.duration } };
  }
  if (!isBefore(start, end)) {
    return { toError: 'End must be after start' };
  }
  return { value: { start, end } };
}

/**
 * Convert a time range into the text displayed in the "From" and "To" fields.
 */
export function toTimeRangeInputs(value: TimeRangeValue, timeZone: string): TimeRangeInputs {
  if (isRelativeTimeRange(value) && value.end === undefined) {
    return { from: `${NOW_EXPRESSION}-${value.pastDuration}`, to: NOW_EXPRESSION };
  }
  const { start, end } = isRelativeTimeRange(value) ? toAbsoluteTimeRange(value) : value;
  return {
    from: formatWithTimeZone(start, DATE_TIME_FORMAT, timeZone),
    to: formatWithTimeZone(end, DATE_TIME_FORMAT, timeZone),
    instants: { from: start, to: end },
  };
}

/**
 * Re-format absolute dates typed in the fields so they keep pointing to the same instant in another time zone.
 */
export function convertTimeRangeInputs(
  inputs: TimeRangeInputs,
  fromTimeZone: string,
  toTimeZone: string,
): TimeRangeInputs {
  const instants: Partial<Record<TimeRangeField, Date>> = {};
  const convert = (field: TimeRangeField): string => {
    const expression = parseTimeExpression(inputs[field], fromTimeZone, inputs.instants?.[field]);
    if (expression?.kind !== 'absolute') {
      return inputs[field];
    }
    instants[field] = expression.date;
    return formatWithTimeZone(expression.date, DATE_TIME_FORMAT, toTimeZone);
  };
  return { from: convert('from'), to: convert('to'), instants };
}

/**
 * Time zone independent representation of a time range, used for the clipboard and the local storage.
 * Absolute dates are ISO strings, relative ranges are `now-<duration>` to `now`.
 */
export function serializeTimeRange(value: TimeRangeValue): TimeRangeInputs {
  if (isRelativeTimeRange(value) && value.end === undefined) {
    return { from: `${NOW_EXPRESSION}-${value.pastDuration}`, to: NOW_EXPRESSION };
  }
  const { start, end } = isRelativeTimeRange(value) ? toAbsoluteTimeRange(value) : value;
  return { from: start.toISOString(), to: end.toISOString() };
}

/**
 * Validate untrusted data (clipboard, local storage) produced by {@link serializeTimeRange}.
 */
export function deserializeTimeRange(raw: unknown): TimeRangeValue | undefined {
  if (typeof raw !== 'object' || raw === null) {
    return undefined;
  }
  const { from, to } = raw as Record<string, unknown>;
  if (typeof from !== 'string' || typeof to !== 'string') {
    return undefined;
  }
  if (to.trim().toLowerCase() === NOW_EXPRESSION) {
    const expression = parseTimeExpression(from, 'UTC');
    return expression?.kind === 'relative' ? { pastDuration: expression.duration } : undefined;
  }
  const start = new Date(from);
  const end = new Date(to);
  return isValid(start) && isValid(end) && isBefore(start, end) ? { start, end } : undefined;
}

const CLIPBOARD_SEPARATOR = ' - ';

/**
 * Text copied to the clipboard, in the same `<ISO start> - <ISO end>` format as the dashboard time range shortcuts.
 * Relative ranges are copied as the absolute range they currently cover, like the shortcuts.
 */
export function formatClipboardTimeRange(value: TimeRangeValue): string {
  const { start, end } = isRelativeTimeRange(value) ? toAbsoluteTimeRange(value) : value;
  return `${start.toISOString()}${CLIPBOARD_SEPARATOR}${end.toISOString()}`;
}

/**
 * Parse a time range copied by {@link formatClipboardTimeRange} or by the dashboard time range shortcuts.
 */
export function parseClipboardTimeRange(text: string): AbsoluteTimeRange | undefined {
  const parts = text.split(CLIPBOARD_SEPARATOR);
  if (parts.length !== 2) {
    return undefined;
  }
  const start = new Date((parts[0] ?? '').trim());
  const end = new Date((parts[1] ?? '').trim());
  return isValid(start) && isValid(end) && isBefore(start, end) ? { start, end } : undefined;
}

/**
 * Parse a duration typed by the user, e.g. `2m`, `5 sec`, `3 hours` or `1h30m`.
 */
export function parseDurationInput(text: string): DurationString | undefined {
  const normalized = text.trim().toLowerCase();
  const match = DURATION_INPUT_REGEX.exec(normalized);
  const unit = match ? DURATION_UNIT_ALIASES[match[2] ?? ''] : undefined;
  const candidate = match && unit ? `${Number(match[1])}${unit}` : normalized.replace(/\s+/g, '');
  return isDurationString(candidate) && getDurationMs(candidate) > 0 ? candidate : undefined;
}

/**
 * Convert a date to a local midnight Date of the same calendar day in the given time zone, as expected by the calendar.
 */
export function toCalendarDay(date: Date, timeZone: string): Date {
  return parse(formatWithTimeZone(date, DATE_FORMAT, timeZone), DATE_FORMAT, new Date(0));
}

/**
 * Date validation and check if end is after start
 */
export function validateDateRange(startDate: Date, endDate: Date): boolean {
  // TODO: display error as helperText
  if (!isValid(startDate) || !isValid(endDate)) {
    console.error('Invalid Date');
    return false;
  }
  if (!isBefore(startDate, endDate)) {
    console.error('End Time is before Start Time');
    return false;
  }
  return true;
}

/**
 * Format start and end time based on provided date format
 * @param timeRange absolute time range with a start and end datetime
 * @param dateFormat date format string
 * @param timeZone
 */
export function formatAbsoluteRange(timeRange: AbsoluteTimeRange, dateFormat: string, timeZone?: string): string {
  const formattedStart = formatWithTimeZone(timeRange.start, dateFormat, timeZone);
  const formattedEnd = formatWithTimeZone(timeRange.end, dateFormat, timeZone);
  return `${formattedStart} - ${formattedEnd}`;
}

/**
 * Format the time range for display purpose only (e.g. in the selector)
 * @param value
 * @param timeZone
 */
export function formatTimeRange(value: TimeRangeValue | undefined, timeZone: string): string {
  if (!value) {
    return 'Custom Time Range';
  }
  return !isRelativeTimeRange(value) ? formatAbsoluteRange(value, DATE_TIME_FORMAT, timeZone) : value.pastDuration;
}

/**
 * IANA name of a time zone, resolving `local` / `browser` to the browser time zone.
 */
export function resolveTimeZoneName(timeZone: string): string {
  const lower = timeZone.toLowerCase();
  if (lower === 'local' || lower === 'browser') {
    return new Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
  return lower === 'utc' ? 'UTC' : timeZone;
}

/**
 * Whether the browser knows the time zone, e.g. to avoid displaying an offset for a mistyped one.
 */
export function isKnownTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: resolveTimeZoneName(timeZone) }).resolvedOptions();
    return true;
  } catch {
    return false;
  }
}

const GMT_OFFSET_REGEX = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/;

/**
 * Format an offset returned by `getGMTOffset` (e.g. `GMT+1`, `GMT+5:30`) as `+H:mm` (e.g. `+1:00`, `+5:30`).
 */
export function formatGMTOffset(gmtOffset: string): string {
  const match = GMT_OFFSET_REGEX.exec(gmtOffset);
  return match ? `${match[1]}${Number(match[2])}:${match[3] ?? '00'}` : gmtOffset;
}

/**
 * Time zone used to parse and format dates: the setting if the browser knows it, the browser time zone otherwise, so a
 * mistyped setting does not break the time range selector and can still be fixed from it.
 */
export function getEffectiveTimeZone(timeZone: string): string {
  return isKnownTimeZone(timeZone) ? timeZone : 'local';
}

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

import type { DurationString, TimeRangeValue } from '@perses-dev/spec';
import { isDurationString, isRelativeTimeRange, toAbsoluteTimeRange } from '@perses-dev/spec';
import type { Dispatch, SetStateAction } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { TimeRangeInputs } from './utils';
import { deserializeTimeRange, serializeTimeRange } from './utils';

export const RECENT_TIME_RANGES_STORAGE_KEY = 'perses-time-range-selector-recent';
export const CUSTOM_DURATIONS_STORAGE_KEY = 'perses-time-range-selector-custom-durations';
export const WEEK_STARTS_ON_STORAGE_KEY = 'perses-time-range-selector-week-starts-on';

const MAX_RECENT_TIME_RANGES = 5;

export type WeekStartsOn = 0 | 1 | 6;
export const DEFAULT_WEEK_STARTS_ON: WeekStartsOn = 1;

function parseJson(json: string | null): unknown {
  try {
    return json === null ? undefined : JSON.parse(json);
  } catch {
    return undefined;
  }
}

function readStorage(key: string): unknown {
  try {
    return parseJson(window.localStorage.getItem(key));
  } catch {
    return undefined;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (privacy mode, quota): the value is still kept in memory.
  }
}

/**
 * Like `useState`, the setter accepts an updater function, and the value is kept in sync with the local storage.
 * Nothing is written until the value is set, so users who never changed it keep following the default.
 */
function useStoredState<T>(key: string, parseStoredValue: (raw: unknown) => T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => parseStoredValue(readStorage(key)));
  // Latest value including pending updates: only the setter changes it, it is never read during render.
  const latest = useRef(value);

  // Written from the setter rather than an effect, so the value is saved even if the owner unmounts in the same update.
  const setValueAndStore: Dispatch<SetStateAction<T>> = useCallback(
    (next) => {
      // Start from the stored value: another tab may have changed it, and its change must not be overwritten.
      const stored = readStorage(key);
      const previous = stored === undefined ? latest.current : parseStoredValue(stored);
      const resolved = typeof next === 'function' ? (next as (prev: T) => T)(previous) : next;
      latest.current = resolved;
      writeStorage(key, resolved);
      setValue(resolved);
    },
    [key, parseStoredValue],
  );

  // Follow the changes made in other tabs while this one is open.
  useEffect(() => {
    const handleStorage = (event: StorageEvent): void => {
      if (event.storageArea !== window.localStorage || event.key !== key) return;
      const next = parseStoredValue(parseJson(event.newValue));
      latest.current = next;
      setValue(next);
    };
    window.addEventListener('storage', handleStorage);
    return (): void => window.removeEventListener('storage', handleStorage);
  }, [key, parseStoredValue]);

  return [value, setValueAndStore];
}

function truncateToSeconds(date: Date): Date {
  return new Date(Math.floor(date.getTime() / 1000) * 1000);
}

/**
 * Last searches are displayed with a second precision: drop the milliseconds (e.g. from a resolved `now`) so ranges that
 * look the same are stored the same, and can be deduplicated.
 */
function toRecentEntry(value: TimeRangeValue): TimeRangeInputs {
  if (isRelativeTimeRange(value) && value.end === undefined) {
    return serializeTimeRange(value);
  }
  const { start, end } = isRelativeTimeRange(value) ? toAbsoluteTimeRange(value) : value;
  return serializeTimeRange({ start: truncateToSeconds(start), end: truncateToSeconds(end) });
}

function isSameEntry(a: TimeRangeInputs, b: TimeRangeInputs): boolean {
  return a.from === b.from && a.to === b.to;
}

/**
 * Most recent first, without duplicates.
 */
function mergeRecentEntries(entries: TimeRangeInputs[]): TimeRangeInputs[] {
  return entries
    .filter((entry, index) => entries.findIndex((other) => isSameEntry(entry, other)) === index)
    .slice(0, MAX_RECENT_TIME_RANGES);
}

function parseRecentTimeRanges(raw: unknown): TimeRangeInputs[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return mergeRecentEntries(
    raw.flatMap((item) => {
      const value = deserializeTimeRange(item);
      return value ? [toRecentEntry(value)] : [];
    }),
  );
}

function parseCustomDurations(raw: unknown): DurationString[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((value): value is DurationString => typeof value === 'string' && isDurationString(value));
}

function parseWeekStartsOn(raw: unknown): WeekStartsOn {
  return raw === 0 || raw === 1 || raw === 6 ? raw : DEFAULT_WEEK_STARTS_ON;
}

export interface RecentTimeRanges {
  recentTimeRanges: TimeRangeValue[];
  addRecentTimeRange: (value: TimeRangeValue) => void;
}

/**
 * Time ranges recently applied from the "From" / "To" fields or the last searches, most recent first and unique.
 */
export function useRecentTimeRanges(): RecentTimeRanges {
  const [stored, setStored] = useStoredState(RECENT_TIME_RANGES_STORAGE_KEY, parseRecentTimeRanges);

  const recentTimeRanges = useMemo(
    () =>
      stored.flatMap((item) => {
        const value = deserializeTimeRange(item);
        return value ? [value] : [];
      }),
    [stored],
  );

  const addRecentTimeRange = useCallback(
    (value: TimeRangeValue) => {
      setStored((prev) => mergeRecentEntries([toRecentEntry(value), ...prev]));
    },
    [setStored],
  );

  return { recentTimeRanges, addRecentTimeRange };
}

export interface CustomDurations {
  customDurations: DurationString[];
  addCustomDuration: (duration: DurationString) => void;
  removeCustomDuration: (duration: DurationString) => void;
}

/**
 * Relative "Last ..." durations created by the user, in addition to the configured time options.
 */
export function useCustomDurations(): CustomDurations {
  const [customDurations, setCustomDurations] = useStoredState(CUSTOM_DURATIONS_STORAGE_KEY, parseCustomDurations);

  const addCustomDuration = useCallback(
    (duration: DurationString) => {
      setCustomDurations((prev) => (prev.includes(duration) ? prev : [...prev, duration]));
    },
    [setCustomDurations],
  );

  const removeCustomDuration = useCallback(
    (duration: DurationString) => setCustomDurations((prev) => prev.filter((item) => item !== duration)),
    [setCustomDurations],
  );

  return { customDurations, addCustomDuration, removeCustomDuration };
}

export function useWeekStartsOn(): [WeekStartsOn, (value: WeekStartsOn) => void] {
  return useStoredState(WEEK_STARTS_ON_STORAGE_KEY, parseWeekStartsOn);
}

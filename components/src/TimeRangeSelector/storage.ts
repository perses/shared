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
import { isDurationString } from '@perses-dev/spec';
import { useCallback, useMemo, useState } from 'react';

import type { TimeRangeInputs } from './utils';
import { deserializeTimeRange, serializeTimeRange } from './utils';

// Bump the version when the format of a stored value changes, so old values are ignored instead of misread.
export const RECENT_TIME_RANGES_STORAGE_KEY = 'perses-time-range-selector-recent:v1';
export const CUSTOM_DURATIONS_STORAGE_KEY = 'perses-time-range-selector-custom-durations:v1';
export const WEEK_STARTS_ON_STORAGE_KEY = 'perses-time-range-selector-week-starts-on:v1';

const MAX_RECENT_TIME_RANGES = 5;

export type WeekStartsOn = 0 | 1 | 6;
export const DEFAULT_WEEK_STARTS_ON: WeekStartsOn = 1;

function readStorage(key: string): unknown {
  try {
    const json = window.localStorage.getItem(key);
    return json === null ? undefined : JSON.parse(json);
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

function useStoredState<T>(key: string, parseStoredValue: (raw: unknown) => T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => parseStoredValue(readStorage(key)));
  const setValueAndStore = useCallback(
    (next: T) => {
      setValue(next);
      writeStorage(key, next);
    },
    [key],
  );
  return [value, setValueAndStore];
}

function parseRecentTimeRanges(raw: unknown): TimeRangeInputs[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .flatMap((item) => {
      const value = deserializeTimeRange(item);
      return value ? [serializeTimeRange(value)] : [];
    })
    .slice(0, MAX_RECENT_TIME_RANGES);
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
 * Time ranges recently applied from the "From" / "To" fields, most recent first.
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
      const serialized = serializeTimeRange(value);
      const others = stored.filter((item) => item.from !== serialized.from || item.to !== serialized.to);
      setStored([serialized, ...others].slice(0, MAX_RECENT_TIME_RANGES));
    },
    [stored, setStored],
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
      if (!customDurations.includes(duration)) {
        setCustomDurations([...customDurations, duration]);
      }
    },
    [customDurations, setCustomDurations],
  );

  const removeCustomDuration = useCallback(
    (duration: DurationString) => setCustomDurations(customDurations.filter((item) => item !== duration)),
    [customDurations, setCustomDurations],
  );

  return { customDurations, addCustomDuration, removeCustomDuration };
}

export function useWeekStartsOn(): [WeekStartsOn, (value: WeekStartsOn) => void] {
  return useStoredState(WEEK_STARTS_ON_STORAGE_KEY, parseWeekStartsOn);
}

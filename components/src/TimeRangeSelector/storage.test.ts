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

import type { DurationString } from '@perses-dev/spec';
import { act, renderHook } from '@testing-library/react';

import {
  CUSTOM_DURATIONS_STORAGE_KEY,
  RECENT_TIME_RANGES_STORAGE_KEY,
  useCustomDurations,
  useRecentTimeRanges,
  useWeekStartsOn,
  WEEK_STARTS_ON_STORAGE_KEY,
} from './storage';

describe('useCustomDurations', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('should keep every update made before a re-render', () => {
    const { result } = renderHook(() => useCustomDurations());

    act(() => {
      result.current.addCustomDuration('45s' as DurationString);
      result.current.addCustomDuration('3h' as DurationString);
    });

    expect(result.current.customDurations).toEqual(['45s', '3h']);
    expect(JSON.parse(window.localStorage.getItem(CUSTOM_DURATIONS_STORAGE_KEY) ?? '')).toEqual(['45s', '3h']);
  });
});

describe('useCustomDurations across tabs', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('should keep a duration added in another tab when adding one', () => {
    const { result } = renderHook(() => useCustomDurations());
    // Another tab saves a duration after this one was rendered.
    window.localStorage.setItem(CUSTOM_DURATIONS_STORAGE_KEY, JSON.stringify(['31m']));

    act(() => result.current.addCustomDuration('37m' as DurationString));

    expect(result.current.customDurations).toEqual(['31m', '37m']);
    expect(JSON.parse(window.localStorage.getItem(CUSTOM_DURATIONS_STORAGE_KEY) ?? '')).toEqual(['31m', '37m']);
  });
});

describe('useRecentTimeRanges', () => {
  it('should save a range even when the owner unmounts in the same update', () => {
    const { result, unmount } = renderHook(() => useRecentTimeRanges());

    act(() => {
      result.current.addRecentTimeRange({ pastDuration: '3h' as DurationString });
      unmount();
    });

    expect(JSON.parse(window.localStorage.getItem(RECENT_TIME_RANGES_STORAGE_KEY) ?? '')).toEqual([
      { from: 'now-3h', to: 'now' },
    ]);
  });

  beforeEach(() => {
    window.localStorage.clear();
  });

  it('should keep each range once, most recent first', () => {
    const first = { start: new Date('2026-03-01T00:00:00Z'), end: new Date('2026-03-02T00:00:00Z') };
    const second = { start: new Date('2026-03-03T00:00:00Z'), end: new Date('2026-03-04T00:00:00Z') };
    const { result } = renderHook(() => useRecentTimeRanges());

    act(() => {
      result.current.addRecentTimeRange(first);
      result.current.addRecentTimeRange(second);
      result.current.addRecentTimeRange(first);
    });

    expect(result.current.recentTimeRanges).toEqual([first, second]);
  });

  it('should merge ranges that only differ by milliseconds, as they are displayed the same', () => {
    const { result } = renderHook(() => useRecentTimeRanges());

    act(() => {
      result.current.addRecentTimeRange({
        start: new Date('2026-03-05T00:00:00Z'),
        end: new Date('2026-03-20T12:00:00.100Z'),
      });
      result.current.addRecentTimeRange({
        start: new Date('2026-03-05T00:00:00Z'),
        end: new Date('2026-03-20T12:00:00.900Z'),
      });
    });

    expect(result.current.recentTimeRanges).toEqual([
      { start: new Date('2026-03-05T00:00:00Z'), end: new Date('2026-03-20T12:00:00Z') },
    ]);
  });
});

describe('useWeekStartsOn', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('should only save the value once the user changes it', () => {
    const { result } = renderHook(() => useWeekStartsOn());
    expect(result.current[0]).toBe(1);
    expect(window.localStorage.getItem(WEEK_STARTS_ON_STORAGE_KEY)).toBeNull();

    act(() => result.current[1](0));
    act(() => result.current[1](1));

    // Going back to the default is still a choice: it replaces the previous one.
    expect(window.localStorage.getItem(WEEK_STARTS_ON_STORAGE_KEY)).toBe('1');
  });
});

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

import { CUSTOM_DURATIONS_STORAGE_KEY, useCustomDurations, useRecentTimeRanges } from './storage';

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

describe('useRecentTimeRanges', () => {
  beforeEach(() => {
    window.localStorage.clear();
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

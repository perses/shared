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

import type { AbsoluteTimeRange, DurationString, TimeRangeValue } from '@perses-dev/spec';
import { isRelativeTimeRange, toAbsoluteTimeRange, getSuggestedStepMs } from '@perses-dev/spec';
import { useQueryClient } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { isKeyedByTimeRange } from '../time-range-queries';
import { getRefreshIntervalInMs } from './refresh-interval';
import { useDisableAutoRefreshSetting } from './TimeRangeSettingsProvider';

export interface TimeRangeProviderProps {
  timeRange: TimeRangeValue;
  refreshInterval?: DurationString;
  setTimeRange: (value: TimeRangeValue) => void;
  setRefreshInterval: (value: DurationString) => void;
  children?: React.ReactNode;
}

export interface TimeRange {
  timeRange: TimeRangeValue;
  absoluteTimeRange: AbsoluteTimeRange; // resolved absolute time for plugins to use
  setTimeRange: (value: TimeRangeValue) => void;
  refresh: () => void;
  refreshInterval?: DurationString;
  refreshIntervalInMs: number;
  setRefreshInterval: (value: DurationString) => void;
}

export const TimeRangeContext = createContext<TimeRange | undefined>(undefined);

export function useTimeRangeContext(): TimeRange {
  const ctx = useContext(TimeRangeContext);
  if (ctx === undefined) {
    throw new Error('No TimeRangeContext found. Did you forget a Provider?');
  }
  return ctx;
}

/**
 * Get and set the current resolved time range at runtime.
 */
export function useTimeRange(): TimeRange {
  return useTimeRangeContext();
}

/**
 * Gets the suggested step for a graph query in ms for the currently selected time range.
 */
export function useSuggestedStepMs(width?: number): number {
  const { absoluteTimeRange } = useTimeRange();
  if (width === undefined) return 0;
  return getSuggestedStepMs(absoluteTimeRange, width);
}

/**
 * Provider implementation that supplies the time range state at runtime.
 */
export function TimeRangeProvider(props: TimeRangeProviderProps): ReactElement {
  const { timeRange, refreshInterval, children, setTimeRange, setRefreshInterval } = props;
  const disableAutoRefresh = useDisableAutoRefreshSetting();

  const queryClient = useQueryClient();
  const [absoluteTimeRange, setAbsoluteTimeRange] = useState<AbsoluteTimeRange>(
    isRelativeTimeRange(timeRange) ? toAbsoluteTimeRange(timeRange) : timeRange,
  );

  const handleSetTimeRange = useCallback(
    (value: TimeRangeValue) => {
      setTimeRange(value);
      setAbsoluteTimeRange(isRelativeTimeRange(value) ? toAbsoluteTimeRange(value) : value);
    },
    [setTimeRange],
  );

  // When auto-refresh is disabled by admin, leave URL/spec values untouched and no-op changes.
  const handleSetRefreshInterval = useCallback(
    (value: DurationString) => {
      if (disableAutoRefresh) {
        return;
      }
      setRefreshInterval(value);
    },
    [disableAutoRefresh, setRefreshInterval],
  );

  /**
   * Resolves the time range again and refetches the queries under the given key prefixes.
   *
   * Queries that hold the absolute time range in their key (panels, variables, annotations) get a new key when the
   * range moves to now, and fetch on their own, showing their data from the previous range until the new data arrives
   * (see getDataAtOtherTimeRange). Invalidating them as well would refetch the range being replaced, while they are
   * still mounted, and throw the answer away. So when the range moves, only the queries whose key holds no time range
   * are invalidated. Inactive queries, left by earlier ranges, are removed first; the ones of the range being replaced
   * stay until the next refresh, as the placeholders of the new ones.
   */
  const refreshQueries = useCallback(
    (prefixes: string[], removeInactive: string[]) => {
      if (isRelativeTimeRange(timeRange) && timeRange.end === undefined) {
        for (const prefix of [...prefixes, ...removeInactive]) {
          queryClient.removeQueries({ queryKey: [prefix], type: 'inactive' });
        }
        setAbsoluteTimeRange(toAbsoluteTimeRange(timeRange));
        for (const prefix of prefixes) {
          queryClient.invalidateQueries({
            queryKey: [prefix],
            predicate: (query) => !isKeyedByTimeRange(query.queryKey),
          });
        }
        return;
      }
      // The range keeps its value, so do the query keys: refetch them in place.
      setAbsoluteTimeRange(isRelativeTimeRange(timeRange) ? toAbsoluteTimeRange(timeRange) : timeRange);
      for (const prefix of prefixes) {
        queryClient.invalidateQueries({ queryKey: [prefix] }).finally(() => {
          for (const removed of [prefix, ...removeInactive]) {
            queryClient.removeQueries({ queryKey: [removed], type: 'inactive' });
          }
        });
      }
    },
    [queryClient, timeRange],
  );

  // Refresh is called when clicking on the refresh button, it refreshes all queries including variables
  const refresh = useCallback(() => refreshQueries(['query', 'variable', 'annotation'], []), [refreshQueries]);

  // Auto refresh is only refreshing queries of panels, including their annotations. Variable queries hold the time
  // range in their key too, so the inactive ones are removed to not keep one per refresh of a relative range.
  const autoRefresh = useCallback(() => refreshQueries(['annotation', 'query'], ['variable']), [refreshQueries]);

  // Gate the timer only — do not rewrite refreshInterval / ?refresh= so re-enabling restores them.
  const refreshIntervalInMs = useMemo(
    () => (disableAutoRefresh ? 0 : getRefreshIntervalInMs(refreshInterval)),
    [disableAutoRefresh, refreshInterval],
  );
  useEffect(() => {
    if (refreshIntervalInMs > 0) {
      const interval = setInterval(() => {
        autoRefresh();
      }, refreshIntervalInMs);

      return (): void => clearInterval(interval);
    }
  }, [autoRefresh, refreshIntervalInMs]);

  const ctx = useMemo(() => {
    return {
      timeRange: timeRange,
      setTimeRange: handleSetTimeRange,
      absoluteTimeRange: absoluteTimeRange,
      refresh,
      refreshInterval: refreshInterval,
      refreshIntervalInMs: refreshIntervalInMs,
      setRefreshInterval: handleSetRefreshInterval,
    };
  }, [
    absoluteTimeRange,
    handleSetTimeRange,
    refresh,
    refreshInterval,
    refreshIntervalInMs,
    handleSetRefreshInterval,
    timeRange,
  ]);

  return <TimeRangeContext.Provider value={ctx}>{children}</TimeRangeContext.Provider>;
}

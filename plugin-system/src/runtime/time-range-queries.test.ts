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

import type { AbsoluteTimeRange, TimeSeriesQueryDefinition } from '@perses-dev/spec';
import type { QueryKey } from '@tanstack/react-query';
import { QueryClient } from '@tanstack/react-query';

import { getDataAtOtherTimeRange, isKeyedByTimeRange } from './time-range-queries';

const HOUR_MS = 60 * 60 * 1000;
const TIME_RANGE_KEY_INDEXES = [3, 5];

const definition: TimeSeriesQueryDefinition = {
  kind: 'TimeSeriesQuery',
  spec: { plugin: { kind: 'TestTimeSeriesQuery', spec: { query: 'up' } } },
};

function range(endMs: number): AbsoluteTimeRange {
  return { start: new Date(endMs - HOUR_MS), end: new Date(endMs) };
}

function timeSeriesKey(
  endMs: number,
  { spec = definition, variables = '"a"', stepMs = 15000, mode = 'range' } = {},
): QueryKey {
  return ['query', 'TimeSeriesQuery', spec, range(endMs), variables, stepMs, mode];
}

let queryClient: QueryClient;

function find(queryKey: QueryKey): unknown {
  return getDataAtOtherTimeRange(queryClient.getQueryCache(), queryKey, TIME_RANGE_KEY_INDEXES);
}

beforeEach(() => {
  queryClient = new QueryClient();
});
afterEach(() => queryClient.clear());

describe('getDataAtOtherTimeRange', () => {
  it('returns the latest data of the same query at another time range and step', () => {
    queryClient.setQueryData(timeSeriesKey(HOUR_MS), 'older', { updatedAt: 1 });
    queryClient.setQueryData(timeSeriesKey(2 * HOUR_MS, { stepMs: 30000 }), 'newer', { updatedAt: 2 });

    expect(find(timeSeriesKey(3 * HOUR_MS))).toBe('newer');
  });

  it('ignores queries with other variables, modes or definitions', () => {
    const otherSpec: TimeSeriesQueryDefinition = {
      kind: 'TimeSeriesQuery',
      spec: { plugin: { kind: 'TestTimeSeriesQuery', spec: { query: 'up', extra: true } } },
    };
    queryClient.setQueryData(timeSeriesKey(HOUR_MS, { variables: '"b"' }), 'other variables');
    queryClient.setQueryData(timeSeriesKey(HOUR_MS, { mode: 'instant' }), 'other mode');
    // A definition with an extra field still matches the key prefix the cache is searched by.
    queryClient.setQueryData(timeSeriesKey(HOUR_MS, { spec: otherSpec }), 'other definition');

    expect(find(timeSeriesKey(2 * HOUR_MS))).toBeUndefined();
  });

  it('returns nothing for a query that never had data', () => {
    expect(find(timeSeriesKey(HOUR_MS))).toBeUndefined();
  });
});

describe('isKeyedByTimeRange', () => {
  it('tells keys that hold an absolute time range from those that do not', () => {
    expect(isKeyedByTimeRange(timeSeriesKey(HOUR_MS))).toBe(true);
    expect(isKeyedByTimeRange(['variable', definition, range(HOUR_MS), ''])).toBe(true);
    expect(isKeyedByTimeRange(['query', 'AlertsQuery', definition, '"a"'])).toBe(false);
  });
});

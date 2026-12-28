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

import type { TimeRangeValue, TimeSeriesData, TimeSeriesQueryDefinition } from '@perses-dev/spec';
import type { UseQueryResult } from '@tanstack/react-query';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { PluginRegistry } from '../components/PluginRegistry';
import type { TimeSeriesQueryPlugin } from '../model';
import { mockPluginRegistry } from '../test-utils';
import { useTimeSeriesQueries } from './time-series-queries';
import { TimeRangeProviderBasic, useTimeRange } from './TimeRangeProvider';
import type { VariableStateMap } from './variables';

vi.mock('./variables', () => ({ useAllVariableValues: (): VariableStateMap => ({}) }));
vi.mock('./datasources', () => ({ useDatasourceStore: (): Record<string, never> => ({}) }));

const NOW = new Date('2026-01-01T12:00:00Z').getTime();
const MINUTE_MS = 60 * 1000;

const definition: TimeSeriesQueryDefinition = {
  kind: 'TimeSeriesQuery',
  spec: { plugin: { kind: 'TestTimeSeriesQuery', spec: { query: 'up' } } },
};
const getTimeSeriesData = vi.fn<TimeSeriesQueryPlugin['getTimeSeriesData']>();
const plugin: TimeSeriesQueryPlugin = { createInitialOptions: () => ({}), getTimeSeriesData };
const registryProps = mockPluginRegistry({ kind: 'TimeSeriesQuery', spec: { name: 'TestTimeSeriesQuery' }, plugin });
// A query whose key holds no time range, as alerts, silences and JSON queries do.
const getAlerts = vi.fn<() => Promise<string>>();

const first: TimeSeriesData = { series: [{ name: 'up', values: [[NOW, 1]] }] };
const second: TimeSeriesData = { series: [{ name: 'up', values: [[NOW + MINUTE_MS, 0]] }] };

let queryClient: QueryClient;
let timeRange: TimeRangeValue;

function wrapper({ children }: { children: ReactNode }): ReactElement {
  return (
    <QueryClientProvider client={queryClient}>
      <TimeRangeProviderBasic initialTimeRange={timeRange}>
        <PluginRegistry {...registryProps}>{children}</PluginRegistry>
      </TimeRangeProviderBasic>
    </QueryClientProvider>
  );
}

function useDashboard(): {
  panel: UseQueryResult<TimeSeriesData> | undefined;
  alerts: UseQueryResult<string>;
  refresh: () => void;
} {
  const { refresh } = useTimeRange();
  const panel = useTimeSeriesQueries([definition])[0];
  const alerts = useQuery({ queryKey: ['query', 'AlertsQuery', 'alerts'], queryFn: getAlerts, staleTime: Infinity });
  // Read every field, as a panel reading isFetching would, so that TanStack renders again on each change.
  return { panel: panel && { ...panel }, alerts, refresh };
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

async function renderDashboard(): Promise<{ result: { current: ReturnType<typeof useDashboard> } }> {
  getTimeSeriesData.mockResolvedValueOnce(first);
  const rendered = renderHook(useDashboard, { wrapper });
  await waitFor(() => {
    expect(rendered.result.current.panel?.data).toEqual(first);
    expect(rendered.result.current.alerts.isSuccess).toBe(true);
  });
  return rendered;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  timeRange = { pastDuration: '1h' };
  getTimeSeriesData.mockReset();
  getAlerts.mockReset().mockResolvedValue('alerts');
});
afterEach(() => {
  queryClient.clear();
  vi.useRealTimers();
});

describe('dashboard refresh', () => {
  it('keeps the data of a relative range in place while the refreshed range loads', async () => {
    const { result } = await renderDashboard();
    const next = deferred<TimeSeriesData>();
    getTimeSeriesData.mockReturnValueOnce(next.promise);

    vi.setSystemTime(NOW + MINUTE_MS);
    act(() => result.current.refresh());

    await waitFor(() => expect(getTimeSeriesData).toHaveBeenCalledTimes(2));
    expect(result.current.panel).toMatchObject({ data: first, isPlaceholderData: true, isFetching: true });
    // One fetch for the new range only: the replaced range is not fetched again.
    expect(getTimeSeriesData.mock.lastCall?.[1].timeRange.end).toEqual(new Date(NOW + MINUTE_MS));

    await act(async () => next.resolve(second));
    await waitFor(() => expect(result.current.panel?.data).toEqual(second));
    expect(result.current.panel?.isPlaceholderData).toBe(false);
    expect(getTimeSeriesData).toHaveBeenCalledTimes(2);
  });

  it('still refetches queries whose key holds no time range', async () => {
    const { result } = await renderDashboard();
    getTimeSeriesData.mockResolvedValueOnce(second);

    vi.setSystemTime(NOW + MINUTE_MS);
    act(() => result.current.refresh());

    await waitFor(() => expect(getAlerts).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.panel?.data).toEqual(second));
  });

  it('keeps only the replaced range of a query in the cache', async () => {
    const { result } = await renderDashboard();

    for (const [step, data] of [first, second].entries()) {
      getTimeSeriesData.mockResolvedValueOnce(data);
      vi.setSystemTime(NOW + (step + 1) * MINUTE_MS);
      act(() => result.current.refresh());
      await waitFor(() => expect(getTimeSeriesData).toHaveBeenCalledTimes(step + 2));
      await waitFor(() => expect(result.current.panel?.isPlaceholderData).toBe(false));
    }

    expect(queryClient.getQueryCache().findAll({ queryKey: ['query', 'TimeSeriesQuery'] })).toHaveLength(2);
  });

  it('refetches an absolute range in place', async () => {
    timeRange = { start: new Date(NOW - 60 * MINUTE_MS), end: new Date(NOW) };
    const { result } = await renderDashboard();
    const next = deferred<TimeSeriesData>();
    getTimeSeriesData.mockReturnValueOnce(next.promise);

    act(() => result.current.refresh());

    await waitFor(() => expect(getTimeSeriesData).toHaveBeenCalledTimes(2));
    expect(result.current.panel).toMatchObject({ data: first, isPlaceholderData: false, isFetching: true });

    await act(async () => next.resolve(second));
    await waitFor(() => expect(result.current.panel?.data).toEqual(second));
    expect(getTimeSeriesData).toHaveBeenCalledTimes(2);
  });
});

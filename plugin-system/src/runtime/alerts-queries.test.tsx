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

import type { AlertsData } from '@perses-dev/spec';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { PluginRegistry } from '../components/PluginRegistry';
import type { AlertsQueryPlugin } from '../model';
import { MOCK_ALERTS_DATA } from '../test';
import { mockPluginRegistry } from '../test-utils';
import type { AlertsQueryDefinition } from './alerts-queries';
import { ALERTS_QUERY_KEY, useAlertsQueries } from './alerts-queries';
import type { VariableStateMap } from './variables';

const runtime = vi.hoisted(() => ({
  variables: {} as VariableStateMap,
}));
vi.mock('./variables', () => ({ useAllVariableValues: (): VariableStateMap => runtime.variables }));
vi.mock('./datasources', () => ({ useDatasourceStore: (): Record<string, never> => ({}) }));

const definition: AlertsQueryDefinition = {
  kind: 'AlertsQuery',
  spec: {
    plugin: {
      kind: 'TestAlertsQuery',
      spec: {},
    },
  },
};

const getAlertsData = vi.fn<AlertsQueryPlugin['getAlertsData']>();
const plugin: AlertsQueryPlugin = {
  createInitialOptions: () => ({}),
  getAlertsData,
};
const registryProps = mockPluginRegistry({
  kind: 'AlertsQuery',
  spec: { name: 'TestAlertsQuery' },
  plugin,
});
let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }): ReactElement {
  return (
    <QueryClientProvider client={queryClient}>
      <PluginRegistry {...registryProps}>{children}</PluginRegistry>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  runtime.variables = {};
  getAlertsData.mockReset().mockResolvedValue(MOCK_ALERTS_DATA);
});

afterEach(() => {
  queryClient.clear();
});

describe('useAlertsQueries', () => {
  it('refetches an invalidated inactive query on remount', async () => {
    const first = renderHook(() => useAlertsQueries([definition]), { wrapper });
    await waitFor(() => expect(first.result.current[0]?.data).toEqual(MOCK_ALERTS_DATA));
    expect(getAlertsData).toHaveBeenCalledTimes(1);

    first.unmount();

    const updatedData: AlertsData = {
      alerts: MOCK_ALERTS_DATA.alerts.map((alert) => ({
        ...alert,
        suppressed: true,
      })),
    };
    getAlertsData.mockResolvedValue(updatedData);

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ['query', ALERTS_QUERY_KEY] });
    });
    expect(getAlertsData).toHaveBeenCalledTimes(1);

    const remounted = renderHook(() => useAlertsQueries([definition]), { wrapper });
    await waitFor(() => expect(remounted.result.current[0]?.data).toEqual(updatedData));
    expect(getAlertsData).toHaveBeenCalledTimes(2);
  });

  it('does not refetch a fresh query on remount within staleTime', async () => {
    const first = renderHook(() => useAlertsQueries([definition]), { wrapper });
    await waitFor(() => expect(first.result.current[0]?.data).toEqual(MOCK_ALERTS_DATA));
    expect(getAlertsData).toHaveBeenCalledTimes(1);

    first.unmount();

    const remounted = renderHook(() => useAlertsQueries([definition]), { wrapper });
    await waitFor(() => {
      expect(remounted.result.current[0]?.data).toEqual(MOCK_ALERTS_DATA);
      expect(remounted.result.current[0]?.isFetching).toBe(false);
    });
    expect(getAlertsData).toHaveBeenCalledTimes(1);
  });
});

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

import type { SilencesData } from '@perses-dev/spec';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { PluginRegistry } from '../components/PluginRegistry';
import type { SilencesQueryPlugin } from '../model';
import { MOCK_SILENCES_DATA } from '../test';
import { mockPluginRegistry } from '../test-utils';
import type { SilencesQueryDefinition } from './silences-queries';
import { SILENCES_QUERY_KEY, useSilencesQueries } from './silences-queries';
import type { VariableStateMap } from './variables';

const runtime = vi.hoisted(() => ({
  variables: {} as VariableStateMap,
}));
vi.mock('./variables', () => ({ useAllVariableValues: (): VariableStateMap => runtime.variables }));
vi.mock('./datasources', () => ({ useDatasourceStore: (): Record<string, never> => ({}) }));

const definition: SilencesQueryDefinition = {
  kind: 'SilencesQuery',
  spec: {
    plugin: {
      kind: 'TestSilencesQuery',
      spec: {},
    },
  },
};

const getSilencesData = vi.fn<SilencesQueryPlugin['getSilencesData']>();
const plugin: SilencesQueryPlugin = {
  createInitialOptions: () => ({}),
  getSilencesData,
};
const registryProps = mockPluginRegistry({
  kind: 'SilencesQuery',
  spec: { name: 'TestSilencesQuery' },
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
  getSilencesData.mockReset().mockResolvedValue(MOCK_SILENCES_DATA);
});

afterEach(() => {
  queryClient.clear();
});

describe('useSilencesQueries', () => {
  it('refetches an invalidated inactive query on remount', async () => {
    const first = renderHook(() => useSilencesQueries([definition]), { wrapper });
    await waitFor(() => expect(first.result.current[0]?.data).toEqual(MOCK_SILENCES_DATA));
    expect(getSilencesData).toHaveBeenCalledTimes(1);

    first.unmount();

    const updatedData: SilencesData = {
      silences: MOCK_SILENCES_DATA.silences.map((silence) => ({
        ...silence,
        state: 'expired',
      })),
    };
    getSilencesData.mockResolvedValue(updatedData);

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ['query', SILENCES_QUERY_KEY] });
    });
    expect(getSilencesData).toHaveBeenCalledTimes(1);

    const remounted = renderHook(() => useSilencesQueries([definition]), { wrapper });
    await waitFor(() => expect(remounted.result.current[0]?.data).toEqual(updatedData));
    expect(getSilencesData).toHaveBeenCalledTimes(2);
  });

  it('does not refetch a fresh query on remount within staleTime', async () => {
    const first = renderHook(() => useSilencesQueries([definition]), { wrapper });
    await waitFor(() => expect(first.result.current[0]?.data).toEqual(MOCK_SILENCES_DATA));
    expect(getSilencesData).toHaveBeenCalledTimes(1);

    first.unmount();

    const remounted = renderHook(() => useSilencesQueries([definition]), { wrapper });
    await waitFor(() => {
      expect(remounted.result.current[0]?.data).toEqual(MOCK_SILENCES_DATA);
      expect(remounted.result.current[0]?.isFetching).toBe(false);
    });
    expect(getSilencesData).toHaveBeenCalledTimes(1);
  });
});

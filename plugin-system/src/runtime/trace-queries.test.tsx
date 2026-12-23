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

import type { AbsoluteTimeRange } from '@perses-dev/spec';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { PluginRegistry } from '../components/PluginRegistry';
import type { TraceQueryPlugin } from '../model';
import { mockPluginRegistry } from '../test-utils';
import type { DatasourceStore } from './datasources';
import { DatasourceStoreContext } from './datasources';
import type { TraceQueryDefinition } from './trace-queries';
import { useTraceQueries } from './trace-queries';
import type { VariableStateMap } from './variables';

vi.mock('./TimeRangeProvider', () => {
  const absoluteTimeRange = { start: new Date('2026-01-01'), end: new Date('2026-01-02') };
  return { useTimeRange: (): { absoluteTimeRange: AbsoluteTimeRange } => ({ absoluteTimeRange }) };
});

vi.mock('./variables', () => {
  const variableState = {};
  return { useAllVariableValues: (): VariableStateMap => variableState };
});

const definition: TraceQueryDefinition = {
  kind: 'TraceQuery',
  spec: { plugin: { kind: 'TestTraceQuery', spec: { query: '0123456789abcdef' } } },
};

const baseDatasourceStore: DatasourceStore = {
  getDatasource: vi.fn(),
  getDatasourceClient: vi.fn(),
  listDatasourceSelectItems: vi.fn(),
  getLocalDatasources: vi.fn(),
  setLocalDatasources: vi.fn(),
  getSavedDatasources: vi.fn(),
  setSavedDatasources: vi.fn(),
};

function TraceResult(): ReactElement {
  const [result] = useTraceQueries([definition]);
  return <div>{result?.data?.metadata?.executedQueryString}</div>;
}

function traceResultInScope(store: DatasourceStore): ReactElement {
  return (
    <DatasourceStoreContext.Provider value={store}>
      <TraceResult />
    </DatasourceStoreContext.Provider>
  );
}

it('fetches the same trace query in each datasource scope and reuses its cached result on return', async () => {
  const getTraceData = vi.fn<TraceQueryPlugin['getTraceData']>((_, { datasourceStore }) =>
    Promise.resolve({ metadata: { executedQueryString: datasourceStore.project ?? 'Global' } }),
  );
  const registryProps = mockPluginRegistry({
    kind: 'TraceQuery',
    spec: { name: 'TestTraceQuery' },
    plugin: { getTraceData, createInitialOptions: () => ({}) },
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return (
      <QueryClientProvider client={queryClient}>
        <PluginRegistry {...registryProps}>{children}</PluginRegistry>
      </QueryClientProvider>
    );
  }

  const teamA = traceResultInScope({ ...baseDatasourceStore, project: 'team-a' });
  const teamB = traceResultInScope({ ...baseDatasourceStore, project: 'team-b' });
  const global = traceResultInScope(baseDatasourceStore);
  const view = render(teamA, { wrapper: Wrapper });
  try {
    await screen.findByText('team-a');

    view.rerender(teamB);
    expect(screen.queryByText('team-a')).not.toBeInTheDocument();
    await screen.findByText('team-b');

    view.rerender(global);
    await screen.findByText('Global');

    view.rerender(teamA);
    await screen.findByText('team-a');
    expect(getTraceData.mock.calls.map(([, context]) => context.datasourceStore.project)).toEqual([
      'team-a',
      'team-b',
      undefined,
    ]);
  } finally {
    view.unmount();
    queryClient.clear();
  }
});

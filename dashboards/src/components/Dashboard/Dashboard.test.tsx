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

import type { DashboardResource } from '@perses-dev/client';
import type { MockPlugin } from '@perses-dev/plugin-system';
import { mockPluginRegistry, PluginRegistry, TimeRangeProviderBasic } from '@perses-dev/plugin-system';
import type { TabDefinition } from '@perses-dev/spec';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';

import { DashboardProvider, VariableProvider } from '../../context';
import { getTestDashboard, renderWithContext } from '../../test';
import { MOCK_PLUGINS } from '../../test/plugin-registry';
import { Dashboard } from './Dashboard';

const testDashboard = getTestDashboard();
const [cpuStats, , diskStats] = testDashboard.spec.layouts;
if (cpuStats?.kind !== 'Grid' || diskStats?.kind !== 'Grid') throw new Error('Unexpected test dashboard layouts');

// Tab "first": "CPU Stats" (CPU and Disk I/O panels). Tab "second": "Disk Stats", expanded to render its panel.
const expandedDiskStats = {
  ...diskStats,
  spec: { ...diskStats.spec, display: { title: 'Disk Stats', collapse: { open: true } } },
};
const tabsDashboard: DashboardResource = {
  ...testDashboard,
  spec: {
    ...testDashboard.spec,
    layouts: [
      {
        kind: 'Tabs',
        spec: {
          tabs: [
            { name: 'first', layouts: [cpuStats] },
            { name: 'second', layouts: [expandedDiskStats] },
            { name: 'empty', layouts: [] },
          ],
        },
      },
    ],
  },
};

function renderDashboard(resource: DashboardResource, isEditMode = false): void {
  renderWithContext(<DashboardWithProviders resource={resource} isEditMode={isEditMode} />);
}

function DashboardWithProviders({
  resource,
  isEditMode,
}: {
  resource: DashboardResource;
  isEditMode: boolean;
}): ReactElement {
  return (
    <TimeRangeProviderBasic initialRefreshInterval="0s" initialTimeRange={{ pastDuration: '30m' }}>
      <VariableProvider>
        <DashboardProvider initialState={{ dashboardResource: resource, isEditMode }}>
          <Dashboard />
        </DashboardProvider>
      </VariableProvider>
    </TimeRangeProviderBasic>
  );
}

function renderDashboardRecordingQueries(resource: DashboardResource): string[] {
  const queries: string[] = [];
  const recordingPlugin: MockPlugin = {
    kind: 'TimeSeriesQuery',
    spec: { name: 'PrometheusTimeSeriesQuery' },
    plugin: {
      createInitialOptions: () => ({}),
      getTimeSeriesData: async (spec) => {
        queries.push(String(spec.query));
        return { series: [] };
      },
    },
  };
  const registry = mockPluginRegistry(...MOCK_PLUGINS, recordingPlugin);
  renderWithContext(
    <PluginRegistry pluginLoader={registry.pluginLoader} defaultPluginKinds={registry.defaultPluginKinds}>
      <DashboardWithProviders resource={resource} isEditMode={false} />
    </PluginRegistry>,
  );
  return queries;
}

function panelQuery(panelKey: string): string {
  const query = testDashboard.spec.panels[panelKey]?.spec.queries?.[0]?.spec.plugin.spec;
  if (typeof query?.query !== 'string') throw new Error(`No query for panel ${panelKey}`);
  return query.query;
}

describe('Dashboard using the tabs layout', () => {
  it('renders only the panel groups and panels of the active tab', () => {
    renderDashboard(tabsDashboard);
    expect(screen.getByText('CPU Stats')).toBeInTheDocument();
    expect(screen.getByText('CPU')).toBeInTheDocument();
    expect(screen.getByText('Disk I/O Utilization')).toBeInTheDocument();
    expect(screen.queryByText('Disk Stats')).not.toBeInTheDocument();
    expect(screen.queryByText('Filesystem Fullness')).not.toBeInTheDocument();
  });

  it('renders the panel groups of another tab once selected, and unmounts the previous ones', async () => {
    renderDashboard(tabsDashboard);
    userEvent.click(screen.getByRole('tab', { name: 'second' }));
    await waitFor(() => expect(screen.getByText('Disk Stats')).toBeInTheDocument());
    expect(screen.getByText('Filesystem Fullness')).toBeInTheDocument();
    expect(screen.queryByText('CPU Stats')).not.toBeInTheDocument();
    expect(screen.queryByText('Disk I/O Utilization')).not.toBeInTheDocument();
    expect(screen.queryByText('CPU')).not.toBeInTheDocument();
  });

  it('runs the queries of the panels of the active tab only', async () => {
    const queries = renderDashboardRecordingQueries(tabsDashboard);
    await waitFor(() => expect(queries).toContain(panelQuery('cpu')));
    expect(queries).toContain(panelQuery('diskIO'));
    expect(queries).not.toContain(panelQuery('filesystemFullness'));
  });

  it('runs the queries of the panels of a tab once selected', async () => {
    const queries = renderDashboardRecordingQueries(tabsDashboard);
    await waitFor(() => expect(queries).toContain(panelQuery('cpu')));
    userEvent.click(screen.getByRole('tab', { name: 'second' }));
    await waitFor(() => expect(queries).toContain(panelQuery('filesystemFullness')));
  });

  it('renders every panel group of a dashboard using the grid layout', () => {
    renderDashboard(testDashboard);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByText('CPU Stats')).toBeInTheDocument();
    expect(screen.getByText('Disk Stats')).toBeInTheDocument();
  });

  it('tells that the tab is empty, not the dashboard, when the active tab has no panel group', async () => {
    renderDashboard(tabsDashboard);
    userEvent.click(screen.getByRole('tab', { name: 'empty' }));
    await waitFor(() => expect(screen.getByText('This tab is empty')).toBeInTheDocument());
    expect(
      screen.getByText('Select another tab, or edit the dashboard to add panels to this tab.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/dashboard is currently empty/)).not.toBeInTheDocument();
  });

  it('invites to add panels to an empty tab in edit mode', async () => {
    renderDashboard(tabsDashboard, true);
    userEvent.click(screen.getByRole('tab', { name: 'empty' }));
    await waitFor(() => expect(screen.getByText('This tab is empty')).toBeInTheDocument());
    expect(screen.getByText('Add a panel or a panel group to this tab.')).toBeInTheDocument();
  });

  // Rejected by the server, but possible from the JSON editor.
  it('renders a tabs layout without tabs as empty instead of crashing', () => {
    const tabsWithoutTabs = { kind: 'Tabs', spec: { tabs: [] } } as unknown as TabDefinition;
    renderDashboard({
      ...testDashboard,
      spec: { ...testDashboard.spec, layouts: [tabsWithoutTabs] },
    });
    expect(screen.getByRole('tab', { name: 'Tab 1' })).toBeInTheDocument();
    expect(screen.getByText('This tab is empty')).toBeInTheDocument();
  });
});

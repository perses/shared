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
import { TimeRangeProviderBasic } from '@perses-dev/plugin-system';
import type { GridDefinition, GridItemDefinition, TabDefinition } from '@perses-dev/spec';
import { act, waitFor } from '@testing-library/react';

import { createDashboardProviderSpy, getTestDashboard, renderWithContext } from '../test';
import { DashboardProviderWithQueryParams } from './DashboardProvider/DashboardProviderWithQueryParams';
import { useDashboard } from './useDashboard';
import { VariableProviderWithQueryParams } from './VariableProvider';

const visibility = { variable: 'phase', operator: 'notEquals' as const, value: ['PRD'] };
const initialTimeRange = { pastDuration: '30m' as const };
const captured: { dashboard?: DashboardResource } = {};

const testDashboard = getTestDashboard();
const [firstLayout, ...otherLayouts] = testDashboard.spec.layouts.filter(
  (layout): layout is GridDefinition => layout.kind === 'Grid',
);
if (firstLayout === undefined) throw new Error('Test dashboard must start with a Grid layout');
const dashboardResource: DashboardResource = {
  ...testDashboard,
  spec: {
    ...testDashboard.spec,
    layouts: [
      { ...firstLayout, spec: { ...firstLayout.spec, display: { title: 'Workers', visibility } } },
      ...otherLayouts,
    ],
  },
};
const initialState = { dashboardResource };

function capture(dashboard: DashboardResource): void {
  captured.dashboard = dashboard;
}

function DashboardCapture(): null {
  capture(useDashboard().dashboard as DashboardResource);
  return null;
}

describe('useDashboard layout visibility', () => {
  it('keeps the visibility of a grid layout when the dashboard is saved', async () => {
    renderWithContext(
      <TimeRangeProviderBasic initialTimeRange={initialTimeRange}>
        <VariableProviderWithQueryParams initialVariableDefinitions={dashboardResource.spec.variables}>
          <DashboardProviderWithQueryParams initialState={initialState}>
            <DashboardCapture />
          </DashboardProviderWithQueryParams>
        </VariableProviderWithQueryParams>
      </TimeRangeProviderBasic>,
    );

    await waitFor(() => expect(captured.dashboard).toBeDefined());
    const [savedLayout] = captured.dashboard?.spec.layouts ?? [];
    expect(savedLayout?.kind === 'Grid' && savedLayout.spec.display?.visibility).toEqual(visibility);
  });
});

describe('useDashboard tabs layout', () => {
  const [cpuKey, memoryKey] = Object.keys(testDashboard.spec.panels);
  if (cpuKey === undefined || memoryKey === undefined) throw new Error('Test dashboard needs two panels');
  const item = (key: string): GridItemDefinition => ({
    x: 0,
    y: 0,
    width: 12,
    height: 6,
    content: { $ref: `#/spec/panels/${key}` },
  });
  const tabsLayout: TabDefinition = {
    kind: 'Tabs',
    spec: {
      defaultTab: 'details',
      tabs: [
        {
          name: 'overview',
          display: { name: 'Overview' },
          layouts: [
            { kind: 'Grid', spec: { display: { title: 'CPU', collapse: { open: true } }, items: [item(cpuKey)] } },
            { kind: 'Grid', spec: { display: { title: 'Memory', collapse: { open: false } }, items: [] } },
          ],
        },
        {
          name: 'details',
          layouts: [
            {
              kind: 'Grid',
              spec: { display: { title: 'Details', collapse: { open: true } }, items: [item(memoryKey)] },
            },
          ],
        },
        { name: 'empty', layouts: [] },
      ],
    },
  };
  const tabsDashboard: DashboardResource = { ...testDashboard, spec: { ...testDashboard.spec, layouts: [tabsLayout] } };

  function renderDashboard(resource: DashboardResource): ReturnType<typeof createDashboardProviderSpy>['store'] {
    const { DashboardProviderSpy, store } = createDashboardProviderSpy();
    renderWithContext(
      <TimeRangeProviderBasic initialTimeRange={initialTimeRange}>
        <VariableProviderWithQueryParams initialVariableDefinitions={resource.spec.variables}>
          <DashboardProviderWithQueryParams initialState={{ dashboardResource: resource }}>
            <DashboardCapture />
            <DashboardProviderSpy />
          </DashboardProviderWithQueryParams>
        </VariableProviderWithQueryParams>
      </TimeRangeProviderBasic>,
    );
    return store;
  }

  beforeEach(() => {
    captured.dashboard = undefined;
  });

  it('saves a tabbed dashboard as the same single Tabs layout', async () => {
    renderDashboard(tabsDashboard);
    await waitFor(() => expect(captured.dashboard).toBeDefined());
    expect(captured.dashboard?.spec.layouts).toEqual([tabsLayout]);
  });

  it('does not add a defaultTab that was not set', async () => {
    const { defaultTab: _defaultTab, ...specWithoutDefault } = tabsLayout.spec;
    renderDashboard({
      ...tabsDashboard,
      spec: { ...tabsDashboard.spec, layouts: [{ kind: 'Tabs', spec: specWithoutDefault }] },
    });
    await waitFor(() => expect(captured.dashboard).toBeDefined());
    const [saved] = captured.dashboard?.spec.layouts ?? [];
    expect(saved?.kind).toBe('Tabs');
    expect(saved?.kind === 'Tabs' && 'defaultTab' in saved.spec).toBe(false);
  });

  it('saves a grid dashboard with Grid layouts only', async () => {
    renderDashboard(testDashboard);
    await waitFor(() => expect(captured.dashboard).toBeDefined());
    const kinds = captured.dashboard?.spec.layouts.map((layout) => layout.kind);
    expect(kinds?.length).toBe(testDashboard.spec.layouts.length);
    expect(new Set(kinds)).toEqual(new Set(['Grid']));
  });

  it('switches to the tabs layout when a tabbed dashboard replaces a grid one', async () => {
    const store = renderDashboard(testDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    act(() => store.value?.getState().setDashboard(tabsDashboard));
    await waitFor(() => expect(captured.dashboard?.spec.layouts).toEqual([tabsLayout]));
    expect(store.value?.getState().tabs?.map((tab) => tab.name)).toEqual(['overview', 'details', 'empty']);
  });
});

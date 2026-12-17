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
import { mockPluginRegistry, PluginRegistry } from '@perses-dev/plugin-system';
import type { GridItemDefinition } from '@perses-dev/spec';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryHistory } from 'history';
import type { MemoryHistory } from 'history';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { QueryParamProvider } from 'use-query-params';
import { ReactRouter6Adapter } from 'use-query-params/adapters/react-router-6';

import { DashboardTabs } from '../../components/DashboardTabs';
import { createDashboardProviderSpy, getTestDashboard, renderWithContext } from '../../test';
import { MOCK_PLUGINS } from '../../test/plugin-registry';
import { DashboardProvider } from './DashboardProvider';
import { DashboardProviderWithQueryParams } from './DashboardProviderWithQueryParams';

const testDashboard = getTestDashboard();
const item = (key: string): GridItemDefinition => ({
  x: 0,
  y: 0,
  width: 12,
  height: 6,
  content: { $ref: `#/spec/panels/${key}` },
});
const tabsDashboard: DashboardResource = {
  ...testDashboard,
  spec: {
    ...testDashboard.spec,
    layouts: [
      {
        kind: 'Tabs',
        spec: {
          tabs: [
            { name: 'first', layouts: [{ kind: 'Grid', spec: { items: [item('cpu')] } }] },
            { name: 'second', layouts: [{ kind: 'Grid', spec: { items: [item('filesystemFullness')] } }] },
          ],
        },
      },
    ],
  },
};

const viewPanelParam = (ref: string): string => `viewPanelRef=${encodeURIComponent(JSON.stringify({ ref }))}`;

function renderWithUrl(url: string): {
  history: MemoryHistory;
  store: ReturnType<typeof createDashboardProviderSpy>['store'];
} {
  const history = createMemoryHistory({ initialEntries: [url] });
  const { DashboardProviderSpy, store } = createDashboardProviderSpy();
  renderWithContext(
    <DashboardProviderWithQueryParams initialState={{ dashboardResource: tabsDashboard }}>
      <DashboardTabs />
      <DashboardProviderSpy />
    </DashboardProviderWithQueryParams>,
    undefined,
    history,
  );
  return { history, store };
}

function expectActiveTab(name: string): void {
  expect(screen.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
}

describe('full-screen panel of a dashboard using the tabs layout', () => {
  it('displays the tab holding the panel viewed from the URL', async () => {
    const { store } = renderWithUrl(`/?${viewPanelParam('filesystemFullness')}`);
    await waitFor(() => expectActiveTab('second'));
    const viewed = store.value?.getState().getViewPanel();
    const secondTab = store.value?.getState().tabs?.[1];
    expect(secondTab?.panelGroupOrder).toContain(viewed?.panelGroupId);
  });

  it('gives the viewed panel precedence over the tab of the URL', async () => {
    renderWithUrl(`/?tab=first&${viewPanelParam('filesystemFullness')}`);
    await waitFor(() => expectActiveTab('second'));
  });

  it('displays the tab of a panel viewed after navigation', async () => {
    const { history } = renderWithUrl('/');
    expectActiveTab('first');
    act(() => history.push(`/?${viewPanelParam('filesystemFullness')}`));
    await waitFor(() => expectActiveTab('second'));
  });

  it('stays on the tab of the panel when leaving full screen', async () => {
    const { store, history } = renderWithUrl(`/?${viewPanelParam('filesystemFullness')}`);
    await waitFor(() => expectActiveTab('second'));
    act(() => store.value?.getState().setViewPanel(undefined));
    await waitFor(() => expect(history.location.search).not.toContain('viewPanelRef'));
    expectActiveTab('second');
  });

  it('writes the tab of the viewed panel in the URL, so it is kept after leaving full screen and reloading', async () => {
    const { store, history } = renderWithUrl(`/?tab=first&${viewPanelParam('filesystemFullness')}`);
    await waitFor(() => expect(searchParams(history).get('tab')).toBe('second'));
    act(() => store.value?.getState().setViewPanel(undefined));
    await waitFor(() => expect(searchParams(history).has('viewPanelRef')).toBe(false));
    expect(searchParams(history).get('tab')).toBe('second');
    expectActiveTab('second');
  });

  it('leaves full screen when another tab is selected', async () => {
    const { store, history } = renderWithUrl(`/?${viewPanelParam('filesystemFullness')}`);
    await waitFor(() => expectActiveTab('second'));
    userEvent.click(screen.getByRole('tab', { name: 'first' }));
    await waitFor(() => expect(searchParams(history).has('viewPanelRef')).toBe(false));
    expect(searchParams(history).get('tab')).toBe('first');
    expectActiveTab('first');
    expect(store.value?.getState().getViewPanel()).toBeUndefined();
  });

  it('leaves full screen when another tab is selected in an embedded dashboard', async () => {
    const { DashboardProviderSpy, store } = createDashboardProviderSpy();
    renderWithContext(
      <DashboardProvider initialState={{ dashboardResource: tabsDashboard }}>
        <DashboardTabs />
        <DashboardProviderSpy />
      </DashboardProvider>,
    );
    await waitFor(() => expect(store.value).toBeDefined());
    act(() => store.value?.getState().setViewPanelFromRef({ ref: 'filesystemFullness' }));
    await waitFor(() => expectActiveTab('second'));
    userEvent.click(screen.getByRole('tab', { name: 'first' }));
    await waitFor(() => expectActiveTab('first'));
    expect(store.value?.getState().getViewPanel()).toBeUndefined();
  });

  // The Perses app uses a data router.
  it('leaves full screen when another tab is selected with a data router', async () => {
    const mockRegistry = mockPluginRegistry(...MOCK_PLUGINS);
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <QueryParamProvider adapter={ReactRouter6Adapter}>
              <PluginRegistry
                pluginLoader={mockRegistry.pluginLoader}
                defaultPluginKinds={mockRegistry.defaultPluginKinds}
              >
                <DashboardProviderWithQueryParams initialState={{ dashboardResource: tabsDashboard }}>
                  <DashboardTabs />
                </DashboardProviderWithQueryParams>
              </PluginRegistry>
            </QueryParamProvider>
          ),
        },
      ],
      { initialEntries: [`/?${viewPanelParam('filesystemFullness')}`] },
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    await waitFor(() => expectActiveTab('second'));
    userEvent.click(screen.getByRole('tab', { name: 'first' }));
    await waitFor(() => expectActiveTab('first'));
    await waitFor(() => expect(new URLSearchParams(router.state.location.search).get('tab')).toBe('first'));
    expect(new URLSearchParams(router.state.location.search).has('viewPanelRef')).toBe(false);
    expectActiveTab('first');
  });
});

function searchParams(history: MemoryHistory): URLSearchParams {
  return new URLSearchParams(history.location.search);
}

describe('full-screen panel referenced in several tabs', () => {
  const sharedPanelDashboard: DashboardResource = {
    ...testDashboard,
    spec: {
      ...testDashboard.spec,
      layouts: [
        {
          kind: 'Tabs',
          spec: {
            tabs: [
              { name: 'first', layouts: [{ kind: 'Grid', spec: { items: [item('cpu')] } }] },
              { name: 'second', layouts: [{ kind: 'Grid', spec: { items: [item('cpu')] } }] },
            ],
          },
        },
      ],
    },
  };

  it('stays on the tab of the URL after reloading and leaving full screen', async () => {
    const history = createMemoryHistory({ initialEntries: [`/?tab=second&${viewPanelParam('cpu')}`] });
    const { DashboardProviderSpy, store } = createDashboardProviderSpy();
    renderWithContext(
      <DashboardProviderWithQueryParams initialState={{ dashboardResource: sharedPanelDashboard }}>
        <DashboardTabs />
        <DashboardProviderSpy />
      </DashboardProviderWithQueryParams>,
      undefined,
      history,
    );
    await waitFor(() => expect(store.value).toBeDefined());
    const secondTab = store.value?.getState().tabs?.[1];
    expect(secondTab?.panelGroupOrder).toContain(store.value?.getState().getViewPanel()?.panelGroupId);
    expectActiveTab('second');
    act(() => store.value?.getState().setViewPanel(undefined));
    await waitFor(() => expect(searchParams(history).has('viewPanelRef')).toBe(false));
    expect(searchParams(history).get('tab')).toBe('second');
    expectActiveTab('second');
  });
});

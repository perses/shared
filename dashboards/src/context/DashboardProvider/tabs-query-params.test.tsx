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
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryHistory } from 'history';
import type { MemoryHistory } from 'history';

import { DashboardTabs } from '../../components/DashboardTabs';
import { createDashboardProviderSpy, getTestDashboard, renderWithContext } from '../../test';
import { DashboardProvider } from './DashboardProvider';
import { DashboardProviderWithQueryParams } from './DashboardProviderWithQueryParams';

const testDashboard = getTestDashboard();
const tabsDashboard: DashboardResource = {
  ...testDashboard,
  spec: {
    ...testDashboard.spec,
    layouts: [
      {
        kind: 'Tabs',
        spec: {
          defaultTab: 'details',
          tabs: [
            { name: 'overview', display: { name: 'Overview' }, layouts: [] },
            { name: 'details', display: { name: 'Details' }, layouts: [] },
            { name: 'logs', display: { name: 'Logs' }, layouts: [] },
          ],
        },
      },
    ],
  },
};

type Store = ReturnType<typeof createDashboardProviderSpy>['store'];

function renderWithStore(url: string, withQueryParams = true): { history: MemoryHistory; store: Store } {
  const history = createMemoryHistory({ initialEntries: [url] });
  const Provider = withQueryParams ? DashboardProviderWithQueryParams : DashboardProvider;
  const { DashboardProviderSpy, store } = createDashboardProviderSpy();
  renderWithContext(
    <Provider initialState={{ dashboardResource: tabsDashboard }}>
      <DashboardTabs />
      <DashboardProviderSpy />
    </Provider>,
    undefined,
    history,
  );
  return { history, store };
}

function renderWithUrl(url: string, withQueryParams = true): MemoryHistory {
  return renderWithStore(url, withQueryParams).history;
}

function urlTab(history: MemoryHistory): string | null {
  return new URLSearchParams(history.location.search).get('tab');
}

function tabId(store: Store, name: string): number {
  const id = store.value?.getState().tabs?.find((tab) => tab.name === name)?.id;
  if (id === undefined) throw new Error(`No tab ${name}`);
  return id;
}

function expectActiveTab(label: string): void {
  expect(screen.getByRole('tab', { name: label })).toHaveAttribute('aria-selected', 'true');
}

describe('active tab and URL', () => {
  it('displays the default tab when the URL has no tab', () => {
    renderWithUrl('/');
    expectActiveTab('Details');
  });

  it('displays the tab named in the URL', () => {
    renderWithUrl('/?tab=logs');
    expectActiveTab('Logs');
  });

  it('falls back to the default tab when the tab of the URL does not exist', () => {
    renderWithUrl('/?tab=missing');
    expectActiveTab('Details');
  });

  it('writes the selected tab name in the URL', async () => {
    const history = renderWithUrl('/');
    userEvent.click(screen.getByRole('tab', { name: 'Overview' }));
    await waitFor(() => expect(new URLSearchParams(history.location.search).get('tab')).toBe('overview'));
    expectActiveTab('Overview');
  });

  it('follows the URL when it changes, e.g. on browser navigation', async () => {
    const history = renderWithUrl('/?tab=logs');
    act(() => history.push('/?tab=overview'));
    await waitFor(() => expectActiveTab('Overview'));
    act(() => history.push('/'));
    await waitFor(() => expectActiveTab('Details'));
  });

  it('does not add a browser history entry when switching tabs', async () => {
    const history = renderWithUrl('/');
    userEvent.click(screen.getByRole('tab', { name: 'Overview' }));
    await waitFor(() => expect(urlTab(history)).toBe('overview'));
    userEvent.click(screen.getByRole('tab', { name: 'Logs' }));
    await waitFor(() => expect(urlTab(history)).toBe('logs'));
    expect(history.index).toBe(0);
  });

  it('does not write the URL while it designates the displayed tab', async () => {
    const history = renderWithUrl('/?other=1');
    act(() => history.push('/?other=2'));
    await waitFor(() => expectActiveTab('Details'));
    expect(history.location.search).toBe('?other=2');
  });

  it('writes an added tab in the URL', async () => {
    const { history, store } = renderWithStore('/?tab=logs');
    await waitFor(() => expect(store.value).toBeDefined());
    act(() => store.value?.getState().addTab('Errors'));
    await waitFor(() => expect(urlTab(history)).toBe('errors'));
    expectActiveTab('Errors');
  });

  it('writes the tab displayed after deleting the active tab in the URL', async () => {
    const { history, store } = renderWithStore('/?tab=logs');
    await waitFor(() => expect(store.value).toBeDefined());
    act(() => store.value?.getState().deleteTab(tabId(store, 'logs')));
    await waitFor(() => expect(urlTab(history)).toBe('details'));
    expectActiveTab('Details');
  });

  it('removes the tab from the URL when switching to the grid layout', async () => {
    const { history, store } = renderWithStore('/?tab=logs&other=1');
    await waitFor(() => expect(store.value).toBeDefined());
    act(() => store.value?.getState().convertToGrid());
    await waitFor(() => expect(history.location.search).toBe('?other=1'));
  });

  it('keeps the active tab in memory without touching the URL when embedded without query params', async () => {
    const history = renderWithUrl('/?other=1', false);
    expectActiveTab('Details');
    userEvent.click(screen.getByRole('tab', { name: 'Logs' }));
    await waitFor(() => expectActiveTab('Logs'));
    expect(history.location.search).toBe('?other=1');
  });
});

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
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DashboardProvider } from '../../context';
import { createDashboardProviderSpy, getTestDashboard, renderWithContext } from '../../test';
import { DashboardTabs } from './DashboardTabs';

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
            { name: 'details', layouts: [] },
            { name: 'logs', display: { name: 'Logs', description: 'Application logs' }, layouts: [] },
          ],
        },
      },
    ],
  },
};

function renderTabs(resource: DashboardResource): ReturnType<typeof createDashboardProviderSpy>['store'] {
  const { DashboardProviderSpy, store } = createDashboardProviderSpy();
  renderWithContext(
    <DashboardProvider initialState={{ dashboardResource: resource }}>
      <DashboardTabs>
        <div>dashboard content</div>
      </DashboardTabs>
      <DashboardProviderSpy />
    </DashboardProvider>,
  );
  return store;
}

describe('DashboardTabs', () => {
  it('renders one tab per dashboard tab, in order, labeled with the display name or the name', () => {
    renderTabs(tabsDashboard);
    const tablist = screen.getByRole('tablist', { name: 'Dashboard tabs' });
    expect(tablist).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Overview', 'details', 'Logs']);
  });

  it('selects the default tab and renders the content in its tab panel', () => {
    renderTabs(tabsDashboard);
    expect(screen.getByRole('tab', { name: 'details' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'false');
    const panel = screen.getByRole('tabpanel', { name: 'details' });
    expect(panel).toHaveTextContent('dashboard content');
  });

  it('activates a tab when it is selected', async () => {
    const store = renderTabs(tabsDashboard);
    await userEvent.click(screen.getByRole('tab', { name: 'Logs' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Logs' })).toHaveAttribute('aria-selected', 'true'));
    const logsTab = store.value?.getState().tabs?.[2];
    expect(store.value?.getState().activeTabId).toBe(logsTab?.id);
    expect(screen.getByRole('tabpanel', { name: 'Logs' })).toHaveTextContent('dashboard content');
  });

  it('shows the tab description as a tooltip title', () => {
    renderTabs(tabsDashboard);
    expect(screen.getByRole('tab', { name: 'Logs' })).toHaveAttribute('title', 'Application logs');
  });

  it('renders only the content, without tab bar, for a dashboard using the grid layout', () => {
    renderTabs(testDashboard);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument();
    expect(screen.getByText('dashboard content')).toBeInTheDocument();
  });
});

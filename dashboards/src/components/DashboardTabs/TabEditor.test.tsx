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
import type { GridDefinition, GridItemDefinition } from '@perses-dev/spec';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DashboardProvider } from '../../context';
import { createDashboardProviderSpy, getTestDashboard, renderWithContext } from '../../test';
import { DashboardTabs } from './DashboardTabs';

const testDashboard = getTestDashboard();
const item = (key: string): GridItemDefinition => ({
  x: 0,
  y: 0,
  width: 12,
  height: 6,
  content: { $ref: `#/spec/panels/${key}` },
});
const grid = (title: string, items: GridItemDefinition[] = []): GridDefinition => ({
  kind: 'Grid',
  spec: { display: { title, collapse: { open: true } }, items },
});
// The "memory" panel is used in two tabs, the "cpu" panel only in the first one.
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
            {
              name: 'overview',
              display: { name: 'Overview' },
              layouts: [grid('A', [item('cpu'), item('memory')]), grid('B')],
            },
            { name: 'details', display: { name: 'Details' }, layouts: [grid('C', [item('memory')])] },
            { name: 'logs', display: { name: 'Logs' }, layouts: [] },
          ],
        },
      },
    ],
  },
};
const singleTabDashboard: DashboardResource = {
  ...testDashboard,
  spec: { ...testDashboard.spec, layouts: [{ kind: 'Tabs', spec: { tabs: [{ name: 'only', layouts: [] }] } }] },
};

type Store = ReturnType<typeof createDashboardProviderSpy>['store'];

function renderTabs(resource: DashboardResource, isEditMode = true): Store {
  const { DashboardProviderSpy, store } = createDashboardProviderSpy();
  renderWithContext(
    <DashboardProvider initialState={{ dashboardResource: resource, isEditMode }}>
      <DashboardTabs />
      <DashboardProviderSpy />
    </DashboardProvider>,
  );
  return store;
}

const tabLabels = (): Array<string | null> => screen.getAllByRole('tab').map((tab) => tab.textContent);
const tabNames = (store: Store): Array<string | undefined> =>
  store.value?.getState().tabs?.map((tab) => tab.name) ?? [];

function selectTab(label: string): void {
  userEvent.click(screen.getByRole('tab', { name: label }));
}

function submitLabel(button: string, label: string): void {
  userEvent.click(screen.getByRole('button', { name: button }));
  const input = screen.getByRole('textbox', { name: 'Tab label' });
  userEvent.clear(input);
  userEvent.type(input, label);
  userEvent.click(screen.getByRole('button', { name: 'Save' }));
}

describe('TabEditor', () => {
  it('is not displayed outside edit mode', () => {
    renderTabs(tabsDashboard, false);
    expect(screen.queryByRole('button', { name: 'Add tab' })).not.toBeInTheDocument();
  });

  it('adds a tab with a name derived from its label, and displays it', async () => {
    const store = renderTabs(tabsDashboard);
    submitLabel('Add tab', 'CPU & Memory');
    await waitFor(() => expect(tabLabels()).toEqual(['Overview', 'Details', 'Logs', 'CPU & Memory']));
    expect(tabNames(store)).toEqual(['overview', 'details', 'logs', 'cpu_memory']);
    expect(screen.getByRole('tab', { name: 'CPU & Memory' })).toHaveAttribute('aria-selected', 'true');
    expect(store.value?.getState().tabs?.[3]?.panelGroupOrder).toEqual([]);
  });

  it('adds a tab with a unique name when the derived name is already used', async () => {
    const store = renderTabs(tabsDashboard);
    submitLabel('Add tab', 'Overview');
    await waitFor(() => expect(tabNames(store)).toEqual(['overview', 'details', 'logs', 'overview_2']));
  });

  it('renames the active tab without changing its name', async () => {
    const store = renderTabs(tabsDashboard);
    expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    submitLabel('Rename tab', 'Summary');
    await waitFor(() => expect(tabLabels()).toEqual(['Overview', 'Summary', 'Logs']));
    expect(tabNames(store)).toEqual(['overview', 'details', 'logs']);
    expect(store.value?.getState().tabs?.[1]?.display).toEqual({ name: 'Summary' });
  });

  it('moves the active tab, keeping the same default tab', async () => {
    const store = renderTabs(tabsDashboard);
    selectTab('Overview');
    expect(screen.getByRole('button', { name: 'Move tab left' })).toBeDisabled();
    userEvent.click(screen.getByRole('button', { name: 'Move tab right' }));
    await waitFor(() => expect(tabLabels()).toEqual(['Details', 'Overview', 'Logs']));
    // "details" (default) moved from index 1 to 0.
    expect(store.value?.getState().defaultTab).toBe('details');
    selectTab('Logs');
    expect(screen.getByRole('button', { name: 'Move tab right' })).toBeDisabled();
    userEvent.click(screen.getByRole('button', { name: 'Move tab left' }));
    await waitFor(() => expect(tabLabels()).toEqual(['Details', 'Logs', 'Overview']));
  });

  it('deletes the active tab with its panel groups after confirmation', async () => {
    const store = renderTabs(tabsDashboard);
    selectTab('Overview');
    const [aId, bId] = store.value?.getState().tabs?.[0]?.panelGroupOrder ?? [];
    userEvent.click(screen.getByRole('button', { name: 'Delete tab' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('2 panel groups');
    userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(tabLabels()).toEqual(['Details', 'Logs']));
    const state = store.value?.getState();
    expect(state?.panelGroups[aId ?? -1]).toBeUndefined();
    expect(state?.panelGroups[bId ?? -1]).toBeUndefined();
    // "cpu" was only used in the deleted tab.
    expect(state?.panels.cpu).toBeUndefined();
    expect(state?.panels.memory).toBeDefined();
    // "details" (default) moved from index 1 to 0.
    expect(state?.defaultTab).toBe('details');
    expect(state?.tabs?.some((tab) => tab.id === state.activeTabId)).toBe(true);
  });

  it('keeps the tab when the deletion is cancelled', async () => {
    const store = renderTabs(tabsDashboard);
    userEvent.click(screen.getByRole('button', { name: 'Delete tab' }));
    userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(tabNames(store)).toEqual(['overview', 'details', 'logs']);
  });

  it('does not allow deleting the last tab', () => {
    renderTabs(singleTabDashboard);
    expect(screen.getByRole('button', { name: 'Delete tab' })).toBeDisabled();
  });
});

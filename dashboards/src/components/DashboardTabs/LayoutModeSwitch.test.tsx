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
import type { GridDefinition } from '@perses-dev/spec';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DashboardProvider } from '../../context';
import { createDashboardProviderSpy, getTestDashboard, renderWithContext } from '../../test';
import { LayoutModeSwitch } from './LayoutModeSwitch';

const testDashboard = getTestDashboard();
const grid = (title: string): GridDefinition => ({
  kind: 'Grid',
  spec: { display: { title, collapse: { open: true } }, items: [] },
});
const tabsDashboard: DashboardResource = {
  ...testDashboard,
  spec: {
    ...testDashboard.spec,
    layouts: [
      {
        kind: 'Tabs',
        spec: {
          defaultTab: 'second',
          tabs: [
            { name: 'first', layouts: [grid('A'), grid('B')] },
            { name: 'second', layouts: [grid('C')] },
            { name: 'empty', layouts: [] },
          ],
        },
      },
    ],
  },
};

function renderSwitch(resource: DashboardResource): ReturnType<typeof createDashboardProviderSpy>['store'] {
  const { DashboardProviderSpy, store } = createDashboardProviderSpy();
  renderWithContext(
    <DashboardProvider initialState={{ dashboardResource: resource, isEditMode: true }}>
      <LayoutModeSwitch />
      <DashboardProviderSpy />
    </DashboardProvider>,
  );
  return store;
}

function titles(store: ReturnType<typeof renderSwitch>, ids: number[] | undefined): Array<string | undefined> {
  const panelGroups = store.value?.getState().panelGroups;
  return (ids ?? []).map((id) => panelGroups?.[id]?.title);
}

describe('LayoutModeSwitch', () => {
  it('shows the action of the button in its visible label', async () => {
    const gridStore = renderSwitch(testDashboard);
    await waitFor(() => expect(gridStore.value).toBeDefined());
    expect(screen.getByRole('button', { name: 'Use tabs' })).toHaveTextContent(/^Use Tabs$/);
    userEvent.click(screen.getByRole('button', { name: 'Use tabs' }));
    expect(screen.getByRole('button', { name: 'Remove tabs' })).toHaveTextContent(/^Remove Tabs$/);
  });
  it('moves every panel group, in order, into a single new tab', async () => {
    const store = renderSwitch(testDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    const groupOrder = [...(store.value?.getState().panelGroupOrder ?? [])];
    const groupCount = Object.keys(store.value?.getState().panelGroups ?? {}).length;

    userEvent.click(screen.getByRole('button', { name: 'Use tabs' }));

    const state = store.value?.getState();
    expect(state?.tabs).toHaveLength(1);
    expect(state?.tabs?.[0]).toMatchObject({ name: 'tab_1', display: { name: 'Tab 1' }, panelGroupOrder: groupOrder });
    expect(state?.activeTabId).toBe(state?.tabs?.[0]?.id);
    expect(state?.panelGroupOrder).toEqual([]);
    expect(Object.keys(state?.panelGroups ?? {})).toHaveLength(groupCount);
    expect(screen.getByRole('button', { name: 'Remove tabs' })).toBeInTheDocument();
  });

  it('asks for confirmation before removing the tabs', async () => {
    const store = renderSwitch(tabsDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    userEvent.click(screen.getByRole('button', { name: 'Remove tabs' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Remove the tabs?');
    expect(dialog).toHaveTextContent('3 tabs');
    expect(dialog).toHaveTextContent('3 panel groups');
    expect(store.value?.getState().tabs).toHaveLength(3);
  });

  it('keeps the tabs when the removal is cancelled', async () => {
    const store = renderSwitch(tabsDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    userEvent.click(screen.getByRole('button', { name: 'Remove tabs' }));
    userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(store.value?.getState().tabs).toHaveLength(3);
    expect(store.value?.getState().panelGroupOrder).toEqual([]);
  });

  it('merges the panel groups of all tabs, in tab order, when the removal is confirmed', async () => {
    const store = renderSwitch(tabsDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    userEvent.click(screen.getByRole('button', { name: 'Remove tabs' }));
    userEvent.click(screen.getByRole('button', { name: 'Remove tabs and keep panel groups' }));
    await waitFor(() => expect(store.value?.getState().tabs).toBeUndefined());
    const state = store.value?.getState();
    expect(titles(store, state?.panelGroupOrder)).toEqual(['A', 'B', 'C']);
    expect(state?.activeTabId).toBeUndefined();
    expect(state?.defaultTab).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Use tabs' })).toBeInTheDocument();
  });
});

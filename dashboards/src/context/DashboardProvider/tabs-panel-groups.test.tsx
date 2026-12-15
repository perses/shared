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
import { act, waitFor } from '@testing-library/react';

import { createDashboardProviderSpy, getTestDashboard, renderWithContext } from '../../test';
import {
  useActivePanelGroupIds,
  useListPanelGroups,
  usePanelGroupActions,
  usePanelGroupIds,
  usePanelGroupOptions,
} from './dashboard-provider-api';
import { DashboardProvider } from './DashboardProvider';

const testDashboard = getTestDashboard();
const [panelKey] = Object.keys(testDashboard.spec.panels);
if (panelKey === undefined) throw new Error('Test dashboard needs a panel');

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

const tabsDashboard: DashboardResource = {
  ...testDashboard,
  spec: {
    ...testDashboard.spec,
    layouts: [
      {
        kind: 'Tabs',
        spec: {
          tabs: [
            { name: 'first', layouts: [grid('A', [item(panelKey)]), grid('B')] },
            {
              name: 'second',
              display: { name: 'Second' },
              layouts: [grid('C'), { kind: 'Grid', spec: { items: [] } }],
            },
          ],
        },
      },
    ],
  },
};

const hooks: {
  activeIds?: number[];
  allIds?: number[];
  allGroups?: ReturnType<typeof useListPanelGroups>;
  groupOptions?: ReturnType<typeof usePanelGroupOptions>;
  firstGroupActions?: ReturnType<typeof usePanelGroupActions>;
} = {};

function capture(values: typeof hooks): void {
  Object.assign(hooks, values);
}

function HookCapture(): null {
  const activeIds = useActivePanelGroupIds();
  const allIds = usePanelGroupIds();
  const allGroups = useListPanelGroups();
  const firstGroupActions = usePanelGroupActions(activeIds[0] ?? -1);
  const groupOptions = usePanelGroupOptions();
  capture({ activeIds, allIds, allGroups, firstGroupActions, groupOptions });
  return null;
}

function renderStore(resource: DashboardResource): ReturnType<typeof createDashboardProviderSpy>['store'] {
  const { DashboardProviderSpy, store } = createDashboardProviderSpy();
  renderWithContext(
    <DashboardProvider initialState={{ dashboardResource: resource, isEditMode: true }}>
      <HookCapture />
      <DashboardProviderSpy />
    </DashboardProvider>,
  );
  return store;
}

function titlesOf(store: ReturnType<typeof renderStore>, ids: number[] | undefined): Array<string | undefined> {
  const panelGroups = store.value?.getState().panelGroups;
  return (ids ?? []).map((id) => panelGroups?.[id]?.title);
}

function activateTab(store: ReturnType<typeof renderStore>, index: number): void {
  act(() => store.value?.setState({ activeTabId: store.value.getState().tabs?.[index]?.id }));
}

describe('panel groups of a dashboard using the tabs layout', () => {
  it('lists the panel groups of the active tab with useActivePanelGroupIds, and all of them with usePanelGroupIds', async () => {
    const store = renderStore(tabsDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    expect(titlesOf(store, hooks.activeIds)).toEqual(['A', 'B']);
    expect(titlesOf(store, hooks.allIds)).toEqual(['A', 'B', 'C', undefined]);
    expect(hooks.allGroups?.map((group) => group.title)).toEqual(['A', 'B', 'C', undefined]);

    activateTab(store, 1);
    expect(titlesOf(store, hooks.activeIds)).toEqual(['C', undefined]);
    expect(titlesOf(store, hooks.allIds)).toEqual(['A', 'B', 'C', undefined]);
    expect(hooks.allGroups?.map((group) => group.title)).toEqual(['A', 'B', 'C', undefined]);
  });

  it('moves panel groups within the active tab only', async () => {
    const store = renderStore(tabsDashboard);
    await waitFor(() => expect(hooks.firstGroupActions).toBeDefined());
    activateTab(store, 1);
    expect(hooks.firstGroupActions?.moveUp).toBeUndefined();
    act(() => hooks.firstGroupActions?.moveDown?.());
    expect(titlesOf(store, hooks.activeIds)).toEqual([undefined, 'C']);
    expect(titlesOf(store, store.value?.getState().tabs?.[0]?.panelGroupOrder)).toEqual(['A', 'B']);
    // The untitled group is now first: it can only move down.
    expect(hooks.firstGroupActions?.moveUp).toBeUndefined();
    expect(hooks.firstGroupActions?.moveDown).toBeDefined();
  });

  it('adds a new panel group at the start of the active tab', async () => {
    const store = renderStore(tabsDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    activateTab(store, 1);
    act(() => store.value?.getState().openAddPanelGroup());
    act(() =>
      store.value?.getState().panelGroupEditor?.applyChanges({ title: 'New', isCollapsed: false, repeatVariable: '' }),
    );
    expect(titlesOf(store, hooks.activeIds)).toEqual(['New', 'C', undefined]);
    expect(titlesOf(store, store.value?.getState().tabs?.[0]?.panelGroupOrder)).toEqual(['A', 'B']);
    expect(store.value?.getState().panelGroupOrder).toEqual([]);
  });

  it('deletes a panel group from the tab holding it', async () => {
    const store = renderStore(tabsDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    const [aId] = store.value?.getState().tabs?.[0]?.panelGroupOrder ?? [];
    if (aId === undefined) throw new Error('Missing group A');
    act(() => store.value?.getState().deletePanelGroup(aId));
    expect(titlesOf(store, store.value?.getState().tabs?.[0]?.panelGroupOrder)).toEqual(['B']);
    expect(store.value?.getState().panelGroups[aId]).toBeUndefined();
    // Its now unused panel is removed too.
    expect(store.value?.getState().panels[panelKey]).toBeUndefined();
  });

  it('adds a panel to the first panel group of the active tab by default', async () => {
    const store = renderStore(tabsDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    activateTab(store, 1);
    act(() => store.value?.getState().openAddPanel());
    const [cId] = store.value?.getState().tabs?.[1]?.panelGroupOrder ?? [];
    expect(store.value?.getState().panelEditor?.initialValues.groupId).toBe(cId);
  });

  it('moves a panel group to the end of another tab', async () => {
    const store = renderStore(tabsDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    const [, secondTab] = store.value?.getState().tabs ?? [];
    const [aId] = store.value?.getState().tabs?.[0]?.panelGroupOrder ?? [];
    if (aId === undefined || secondTab === undefined) throw new Error('Missing test data');
    act(() => store.value?.getState().movePanelGroupToTab(aId, secondTab.id));
    const tabs = store.value?.getState().tabs;
    expect(titlesOf(store, tabs?.[0]?.panelGroupOrder)).toEqual(['B']);
    expect(titlesOf(store, tabs?.[1]?.panelGroupOrder)).toEqual(['C', undefined, 'A']);
    expect(Object.values(store.value?.getState().panelGroups[aId]?.itemPanelKeys ?? {})).toEqual([panelKey]);
  });

  it('lists the panel groups of all the tabs, prefixed with their tab, for the panel editor', async () => {
    const store = renderStore(tabsDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    expect(hooks.groupOptions?.map((option) => option.title)).toEqual([
      'first / A',
      'first / B',
      'Second / C',
      'Second / Group 2',
    ]);
    expect(hooks.groupOptions?.map((option) => option.id)).toEqual(hooks.allIds);
  });

  it('moves a panel to a panel group of another tab from the panel editor', async () => {
    const store = renderStore(tabsDashboard);
    await waitFor(() => expect(store.value).toBeDefined());
    const state = store.value?.getState();
    const aId = state?.tabs?.[0]?.panelGroupOrder[0];
    const cId = state?.tabs?.[1]?.panelGroupOrder[0];
    const layoutId = Object.keys(state?.panelGroups[aId ?? -1]?.itemPanelKeys ?? {})[0];
    if (aId === undefined || cId === undefined || layoutId === undefined) throw new Error('Missing test data');
    act(() => store.value?.getState().openEditPanel({ panelGroupId: aId, panelGroupItemLayoutId: layoutId }));
    const editor = store.value?.getState().panelEditor;
    if (editor === undefined) throw new Error('Panel editor not opened');
    act(() => editor.applyChanges({ ...editor.initialValues, groupId: cId }));
    const panelGroups = store.value?.getState().panelGroups;
    expect(Object.values(panelGroups?.[aId]?.itemPanelKeys ?? {})).toEqual([]);
    expect(Object.values(panelGroups?.[cId]?.itemPanelKeys ?? {})).toEqual([panelKey]);
  });
});

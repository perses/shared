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

import type { GridDefinition, LayoutDefinition, TabDefinition, TabItemDefinition } from '@perses-dev/spec';
import { createStore } from 'zustand';
import type { StoreApi } from 'zustand';
import { devtools } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import type { PanelGroupSlice } from './panel-group-slice';
import { convertLayoutsToPanelGroups, createPanelGroupSlice, selectActivePanelGroupOrder } from './panel-group-slice';
import type { PanelSlice } from './panel-slice';
import { createPanelSlice } from './panel-slice';
import type { TabsSlice } from './tabs-slice';
import { createTabsSlice } from './tabs-slice';
import type { ViewPanelSlice } from './view-panel-slice';
import { createViewPanelSlice } from './view-panel-slice';

const layouts: LayoutDefinition[] = [
  {
    kind: 'Grid',
    spec: {
      items: [
        {
          x: 0,
          y: 0,
          width: 12,
          height: 4,
          content: { $ref: '#/spec/panels/cpu' },
          repeatVariable: { value: 'instance', maxPer: 2 },
        },
        { x: 0, y: 4, width: 12, height: 3, content: { $ref: '#/spec/panels/memory' } },
      ],
    },
  },
  { kind: 'Grid', spec: { items: [] } },
];

function setup(definitions: LayoutDefinition[] = layouts): {
  store: ReturnType<typeof createPanelGroupStore>;
  sourceId: number;
  destinationId: number;
} {
  const store = createPanelGroupStore(definitions);
  const [sourceId, destinationId] = store.getState().panelGroupOrder;
  if (sourceId === undefined || destinationId === undefined) throw new Error('Missing test groups');
  return { store, sourceId, destinationId };
}

type TestStoreState = PanelGroupSlice & TabsSlice & PanelSlice & ViewPanelSlice;

// The tabs slice depends on the panel and view panel slices.
function createPanelGroupStore(definitions: LayoutDefinition[]): StoreApi<TestStoreState> {
  const initialLayoutState = convertLayoutsToPanelGroups(definitions);
  return createStore<TestStoreState>()(
    immer(
      devtools((...args) => ({
        ...createPanelGroupSlice(initialLayoutState)(...args),
        ...createTabsSlice(initialLayoutState)(...args),
        ...createPanelSlice({})(...args),
        ...createViewPanelSlice()(...args),
      })),
    ),
  );
}

it.each(['source first', 'destination first'])('moves panel references and repeat settings (%s)', (order) => {
  const { store, sourceId, destinationId } = setup();
  const { updatePanelGroupLayouts, panelGroups } = store.getState();
  const [panel, remaining] = panelGroups[sourceId]?.itemLayouts ?? [];
  if (!panel || !remaining) throw new Error('Missing test panels');
  const sourceLayout = [{ ...remaining, y: 0 }];
  // A drag reports the displayed height of a repeated panel, not its saved single-panel height.
  const destinationLayout = [{ ...panel, x: 12, y: 0, h: 9 }];
  if (order === 'source first') {
    updatePanelGroupLayouts(sourceId, sourceLayout);
    updatePanelGroupLayouts(destinationId, destinationLayout);
  } else {
    updatePanelGroupLayouts(destinationId, destinationLayout);
    updatePanelGroupLayouts(sourceId, sourceLayout);
  }
  const next = store.getState().panelGroups;
  expect(next[sourceId]?.itemLayouts).toEqual(sourceLayout);
  expect(next[sourceId]?.itemPanelKeys).toEqual({ [remaining.i]: 'memory' });
  expect(next[destinationId]?.itemLayouts).toEqual([{ ...panel, x: 12, y: 0 }]);
  expect(next[destinationId]?.itemPanelKeys).toEqual({ [panel.i]: 'cpu' });
  // Moving the last panel back leaves an empty, valid group.
  updatePanelGroupLayouts(destinationId, []);
  updatePanelGroupLayouts(sourceId, [...sourceLayout, { ...panel, y: 3 }]);
  expect(store.getState().panelGroups[destinationId]?.itemLayouts).toEqual([]);
  expect(store.getState().panelGroups[destinationId]?.itemPanelKeys).toEqual({});
});

it('persists resizing without losing repeat settings or panel references', () => {
  const { store, sourceId } = setup();
  const group = store.getState().panelGroups[sourceId];
  if (!group) throw new Error('Missing test group');
  const next = group.itemLayouts.map(({ repeatVariable: _repeatVariable, ...layout }) => ({ ...layout, h: 6 }));
  store.getState().updatePanelGroupLayouts(sourceId, next);
  expect(store.getState().panelGroups[sourceId]?.itemLayouts[0]).toMatchObject({
    h: 6,
    repeatVariable: { value: 'instance', maxPer: 2 },
  });
  expect(store.getState().panelGroups[sourceId]?.itemPanelKeys).toEqual(group.itemPanelKeys);
});

it.each(['moving row first', 'receiving row first'])(
  'reflows a panel moved between two rows of the same repeated group (%s)',
  (order) => {
    const { store, sourceId } = setup();
    const [panel, remaining] = store.getState().panelGroups[sourceId]?.itemLayouts ?? [];
    if (!panel || !remaining) throw new Error('Missing test panels');
    // The row the panel left reports the compacted layout without it; the receiving row reports it dropped on top.
    const movingRowLayout = [{ ...remaining, y: 0 }];
    const receivingRowLayout = [
      { ...panel, x: 0, y: 0 },
      { ...remaining, y: 4 },
    ];
    const { updatePanelGroupLayouts } = store.getState();
    if (order === 'moving row first') {
      updatePanelGroupLayouts(sourceId, movingRowLayout);
      updatePanelGroupLayouts(sourceId, receivingRowLayout);
    } else {
      updatePanelGroupLayouts(sourceId, receivingRowLayout);
      updatePanelGroupLayouts(sourceId, movingRowLayout);
    }
    const itemLayouts = store.getState().panelGroups[sourceId]?.itemLayouts ?? [];
    expect(itemLayouts).toHaveLength(2);
    expect(itemLayouts.find((item) => item.i === panel.i)).toMatchObject({
      h: 4,
      repeatVariable: panel.repeatVariable,
    });
    expect(itemLayouts.find((item) => item.i === remaining.i)).toMatchObject({ h: 3 });
    const [first, second] = itemLayouts;
    const overlaps = first && second && first.y < second.y + second.h && second.y < first.y + first.h;
    expect(overlaps).toBe(false);
    expect(store.getState().panelGroups[sourceId]?.itemPanelKeys).toEqual({
      [panel.i]: 'cpu',
      [remaining.i]: 'memory',
    });
  },
);

it('reflows items around a received repeated panel restored to its base height', () => {
  const [source] = layouts;
  if (!source) throw new Error('Missing test layout');
  const { store, sourceId, destinationId } = setup([
    source,
    {
      kind: 'Grid',
      spec: { items: [{ x: 0, y: 0, width: 24, height: 2, content: { $ref: '#/spec/panels/other' } }] },
    },
  ]);
  const [panel] = store.getState().panelGroups[sourceId]?.itemLayouts ?? [];
  const [other] = store.getState().panelGroups[destinationId]?.itemLayouts ?? [];
  if (!panel || !other) throw new Error('Missing test panels');
  // The destination grid laid out `other` below the expanded (h: 9) preview of the repeated panel.
  store.getState().updatePanelGroupLayouts(destinationId, [
    { ...panel, x: 0, y: 0, h: 9 },
    { ...other, y: 9 },
  ]);
  expect(store.getState().panelGroups[destinationId]?.itemLayouts).toEqual([
    { ...panel, x: 0, y: 0 },
    { ...other, y: 4 },
  ]);
});

it('rejects an unknown received item without modifying either group', () => {
  const { store, destinationId } = setup();
  const before = store.getState().panelGroups;
  expect(() =>
    store.getState().updatePanelGroupLayouts(destinationId, [{ i: 'missing', x: 0, y: 0, w: 12, h: 4 }]),
  ).toThrow('Cannot find panel');
  expect(store.getState().panelGroups).toBe(before);
});

it('keeps the layout visibility on the panel group', () => {
  const visibility = { variable: 'phase', value: ['DEV'] };
  const store = createPanelGroupStore([
    { kind: 'Grid', spec: { display: { title: 'Workers', visibility }, items: [] } },
  ]);
  const { panelGroups, panelGroupOrder } = store.getState();
  expect(panelGroups[panelGroupOrder[0] ?? -1]?.visibility).toEqual(visibility);
});

describe('tabs layout', () => {
  const tabsLayouts: LayoutDefinition[] = [
    {
      kind: 'Tabs',
      spec: {
        defaultTab: 'details',
        tabs: [
          {
            name: 'overview',
            display: { name: 'Overview' },
            layouts: [
              {
                kind: 'Grid',
                spec: {
                  display: { title: 'CPU', collapse: { open: false } },
                  items: [{ x: 0, y: 0, width: 12, height: 4, content: { $ref: '#/spec/panels/cpu' } }],
                },
              },
              { kind: 'Grid', spec: { display: { title: 'Memory' }, items: [] } },
            ],
          },
          { name: 'details', layouts: [] },
        ],
      },
    },
  ];

  it('loads each tab with its own panel group order and keeps grid mode unset', () => {
    const { panelGroups, panelGroupOrder, tabs, defaultTab } = createPanelGroupStore(tabsLayouts).getState();
    expect(panelGroupOrder).toEqual([]);
    expect(defaultTab).toBe('details');
    expect(tabs).toHaveLength(2);
    const [overview, details] = tabs ?? [];
    expect(overview).toMatchObject({ name: 'overview', display: { name: 'Overview' } });
    expect(details).toMatchObject({ name: 'details', panelGroupOrder: [] });
    expect(details?.display).toBeUndefined();
    // No group is created for the Tabs layout itself.
    expect(Object.keys(panelGroups)).toHaveLength(2);
    const [cpuId, memoryId] = overview?.panelGroupOrder ?? [];
    expect(panelGroups[cpuId ?? -1]).toMatchObject({ title: 'CPU', isCollapsed: true });
    expect(Object.values(panelGroups[cpuId ?? -1]?.itemPanelKeys ?? {})).toEqual(['cpu']);
    expect(panelGroups[memoryId ?? -1]).toMatchObject({ title: 'Memory', isCollapsed: false });
    expect(new Set(tabs?.map((tab) => tab.id)).size).toBe(2);
  });

  it('activates the default tab and exposes its panel group order as the active order', () => {
    const state = createPanelGroupStore(tabsLayouts).getState();
    const details = state.tabs?.[1];
    expect(state.activeTabId).toBe(details?.id);
    expect(selectActivePanelGroupOrder(state)).toBe(details?.panelGroupOrder);
  });

  it('falls back to the first tab when defaultTab is not set', () => {
    const [tabsLayout] = tabsLayouts;
    if (tabsLayout?.kind !== 'Tabs') throw new Error('Missing tabs layout');
    const state = createPanelGroupStore([{ kind: 'Tabs', spec: { tabs: tabsLayout.spec.tabs } }]).getState();
    expect(state.defaultTab).toBeUndefined();
    expect(state.activeTabId).toBe(state.tabs?.[0]?.id);
  });

  it('uses the top-level order as the active order for grid dashboards', () => {
    const state = createPanelGroupStore(layouts).getState();
    expect(state.tabs).toBeUndefined();
    expect(state.activeTabId).toBeUndefined();
    expect(selectActivePanelGroupOrder(state)).toBe(state.panelGroupOrder);
    expect(state.panelGroupOrder).toHaveLength(2);
  });
});

// Rejected by the server, but possible from the JSON editor.
const grid = (title: string): GridDefinition => ({ kind: 'Grid', spec: { display: { title }, items: [] } });
const tabItem = (name: string): TabItemDefinition => ({ name, layouts: [grid(`${name} group`)] });
const tabs = (first: string, ...others: string[]): LayoutDefinition => ({
  kind: 'Tabs',
  spec: { tabs: [tabItem(first), ...others.map(tabItem)] },
});
// The spec requires at least one tab.
const tabsWithoutTabs = { kind: 'Tabs', spec: { tabs: [] } } as unknown as TabDefinition;

function tabGroupTitles(state: TestStoreState): Array<[string, Array<string | undefined>]> {
  return (state.tabs ?? []).map((tab) => [tab.name, tab.panelGroupOrder.map((id) => state.panelGroups[id]?.title)]);
}

describe('invalid layouts', () => {
  it('loads a tabs layout without tabs with a single empty tab, as a dashboard using the tabs layout has at least one', () => {
    const state = createPanelGroupStore([tabsWithoutTabs]).getState();
    expect(state.tabs).toEqual([
      { id: expect.any(Number), name: 'tab_1', display: { name: 'Tab 1' }, panelGroupOrder: [] },
    ]);
    expect(state.activeTabId).toBe(state.tabs?.[0]?.id);
    expect(selectActivePanelGroupOrder(state)).toEqual([]);
  });

  it('keeps the grid layouts placed before or after the tabs layout in the first tab', () => {
    const state = createPanelGroupStore([grid('before'), tabs('first', 'second'), grid('after')]).getState();
    expect(tabGroupTitles(state)).toEqual([
      ['first', ['before', 'first group', 'after']],
      ['second', ['second group']],
    ]);
    expect(state.panelGroupOrder).toEqual([]);
    expect(Object.keys(state.panelGroups)).toHaveLength(4);
  });

  it('keeps the tabs of every tabs layout', () => {
    const state = createPanelGroupStore([tabs('first'), tabs('second')]).getState();
    expect(tabGroupTitles(state)).toEqual([
      ['first', ['first group']],
      ['second', ['second group']],
    ]);
  });

  it('keeps the grid layouts in a single tab when the tabs layout has no tabs', () => {
    const state = createPanelGroupStore([grid('before'), tabsWithoutTabs]).getState();
    expect(state.tabs).toHaveLength(1);
    expect(selectActivePanelGroupOrder(state).map((id) => state.panelGroups[id]?.title)).toEqual(['before']);
  });
});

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

import type { PanelGroupId } from '@perses-dev/plugin-system';
import type { GridDefinition, LayoutDefinition, TabDefinition } from '@perses-dev/spec';
import { getPanelKeyFromRef } from '@perses-dev/spec';
import type { WritableDraft } from 'immer';
import type { StateCreator } from 'zustand';

import { GRID_LAYOUT_COLS } from '../../constants';
import type { DashboardTabDefinition, PanelGroupDefinition, PanelGroupItemLayout } from '../../model';
import { compactLayout } from '../../utils';
import type { Middleware } from './common';
import { generateId } from './common';
import type { TabsSlice, TabsState } from './tabs-slice';
import { createFirstTab } from './tabs-slice';

/**
 * Slice with the state of Panel Groups, as well as any actions that modify only Panel Group state.
 */
export interface PanelGroupSlice {
  /**
   * Panel groups indexed by their ID.
   */
  panelGroups: Record<PanelGroupId, PanelGroupDefinition>;

  /**
   * Panel group order of a grid layout dashboard. Empty in tabs mode, where each tab keeps its own order.
   */
  panelGroupOrder: PanelGroupId[];

  /**
   * Rearrange the order of the displayed panel groups by swapping the positions
   */
  swapPanelGroups: (xIndex: number, yIndex: number) => void;

  /**
   * Commit a grid gesture, transferring panel references and repeat settings for received items.
   * Source removals are completed by the receiving grid so either callback order preserves metadata.
   */
  updatePanelGroupLayouts: (panelGroupId: PanelGroupId, itemLayouts: PanelGroupItemLayout[]) => void;
}

export type PanelGroupState = Pick<PanelGroupSlice, 'panelGroups' | 'panelGroupOrder'>;

/**
 * Curried function for creating a PanelGroupSlice. `initialState` comes from `convertLayoutsToPanelGroups`.
 */
export function createPanelGroupSlice(
  initialState: PanelGroupState,
): StateCreator<PanelGroupSlice & TabsSlice, Middleware, [], PanelGroupSlice> {
  const { panelGroups, panelGroupOrder } = initialState;

  // Return the state creator function for Zustand
  return (set) => ({
    panelGroups,
    panelGroupOrder,

    swapPanelGroups(x, y): void {
      set((state) => {
        const order = selectActivePanelGroupOrder(state);
        if (x < 0 || x >= order.length || y < 0 || y >= order.length) {
          throw new Error('index out of bound');
        }
        const xPanelGroup = order[x];
        const yPanelGroup = order[y];

        if (xPanelGroup === undefined || yPanelGroup === undefined) {
          throw new Error('panel group is undefined');
        }
        // assign yPanelGroup to layouts[x] and assign xGroup to layouts[y], swapping two panel groups
        [order[x], order[y]] = [yPanelGroup, xPanelGroup];
      });
    },

    updatePanelGroupLayouts(panelGroupId, itemLayouts): void {
      set((state) => {
        const group = state.panelGroups[panelGroupId];
        if (!group) {
          throw new Error(`Cannot find panel group ${panelGroupId}`);
        }
        const nextLayouts = new Map<string, PanelGroupItemLayout>();
        for (const layout of itemLayouts) {
          const existing = group.itemLayouts.find((item) => item.i === layout.i);
          if (existing) {
            nextLayouts.set(layout.i, { ...existing, ...layout, repeatVariable: existing.repeatVariable });
            continue;
          }
          const source = Object.values(state.panelGroups).find((candidate) =>
            candidate.itemLayouts.some((item) => item.i === layout.i),
          );
          const original = source?.itemLayouts.find((item) => item.i === layout.i);
          const panelKey = source?.itemPanelKeys[layout.i];
          if (!source || !original || panelKey === undefined) {
            throw new Error(`Cannot find panel for grid item ${layout.i}`);
          }
          // A received repeated panel carries an expanded display height. Keep its base height.
          nextLayouts.set(layout.i, {
            ...original,
            x: Math.min(layout.x, GRID_LAYOUT_COLS.sm - original.w),
            y: layout.y,
          });
          group.itemPanelKeys[layout.i] = panelKey;
          source.itemLayouts = source.itemLayouts.filter((item) => item.i !== layout.i);
          delete source.itemPanelKeys[layout.i];
        }
        // Snapgrid calls both grids independently. Retain outgoing metadata until the receiver commits.
        for (const layout of group.itemLayouts) {
          if (!nextLayouts.has(layout.i)) {
            nextLayouts.set(layout.i, layout);
          }
        }
        // Retained items and received items restored to their base height may overlap: reflow them.
        group.itemLayouts = compactLayout([...nextLayouts.values()]);
      });
    },
  });
}

/** Order of the displayed panel groups. Works on drafts, so actions can modify it in place. */
export function selectActivePanelGroupOrder(
  state: Pick<PanelGroupSlice, 'panelGroupOrder'> & Pick<TabsSlice, 'tabs' | 'activeTabId'>,
): PanelGroupId[] {
  if (state.tabs === undefined) {
    return state.panelGroupOrder;
  }
  const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId) ?? state.tabs[0];
  if (activeTab === undefined) {
    throw new Error('A dashboard using the tabs layout must have at least one tab');
  }
  return activeTab.panelGroupOrder;
}

/**
 * Converts the layouts of a dashboard to the initial state of both the PanelGroupSlice and the TabsSlice, as tabs
 * reference the IDs of the panel groups.
 */
export function convertLayoutsToPanelGroups(layouts: LayoutDefinition[]): PanelGroupState & TabsState {
  // Convert the initial layouts from the JSON
  const panelGroups: PanelGroupSlice['panelGroups'] = {};
  const firstTabsLayout = layouts.find((layout): layout is TabDefinition => layout.kind === 'Tabs');
  if (firstTabsLayout !== undefined) {
    // Invalid layouts can be applied from the JSON editor: keep every tab, and put stray Grid layouts in the first tab.
    const leadingGroups: PanelGroupId[] = [];
    const trailingGroups: PanelGroupId[] = [];
    const tabs: DashboardTabDefinition[] = [];
    let isAfterTabs = false;
    for (const layout of layouts) {
      if (layout.kind === 'Grid') {
        (isAfterTabs ? trailingGroups : leadingGroups).push(addGridPanelGroup(panelGroups, layout));
      } else {
        isAfterTabs = true;
        tabs.push(
          ...layout.spec.tabs.map((tab) => ({
            id: generateId(),
            name: tab.name,
            display: tab.display,
            panelGroupOrder: tab.layouts.map((grid) => addGridPanelGroup(panelGroups, grid)),
          })),
        );
      }
    }
    const firstTab = tabs[0] ?? createFirstTab([]);
    firstTab.panelGroupOrder = [...leadingGroups, ...firstTab.panelGroupOrder, ...trailingGroups];
    if (tabs.length === 0) {
      tabs.push(firstTab);
    }
    const { defaultTab } = firstTabsLayout.spec;
    return {
      panelGroups,
      panelGroupOrder: [],
      tabs,
      activeTabId: (tabs.find((tab) => tab.name === defaultTab) ?? firstTab).id,
      defaultTab,
    };
  }
  const panelGroupOrder: PanelGroupId[] = [];
  for (const layout of layouts) {
    if (layout.kind === 'Grid') {
      panelGroupOrder.push(addGridPanelGroup(panelGroups, layout));
    }
  }
  return {
    panelGroups,
    panelGroupOrder,
    tabs: undefined,
    activeTabId: undefined,
    defaultTab: undefined,
  };
}

/** Adds the panel group of a Grid layout to `panelGroups` and returns its ID. */
function addGridPanelGroup(panelGroups: PanelGroupSlice['panelGroups'], layout: GridDefinition): PanelGroupId {
  const itemLayouts: PanelGroupDefinition['itemLayouts'] = [];
  const itemPanelKeys: PanelGroupDefinition['itemPanelKeys'] = {};

  // Split layout information from panel keys to make it easier to update just layouts on move/resize of panels
  for (const item of layout.spec.items) {
    const panelGroupLayoutId = generateId().toString();
    itemLayouts.push({
      i: panelGroupLayoutId,
      w: item.width,
      h: item.height,
      x: item.x,
      y: item.y,
      repeatVariable: item.repeatVariable,
    });
    itemPanelKeys[panelGroupLayoutId] = getPanelKeyFromRef(item.content);
  }

  const { display, repeatVariable } = layout.spec;
  const panelGroupId = generateId();
  panelGroups[panelGroupId] = {
    id: panelGroupId,
    isCollapsed: display?.collapse?.open === false,
    repeatVariable,
    title: display?.title,
    visibility: display?.visibility,
    itemLayouts,
    itemPanelKeys,
  };
  return panelGroupId;
}

/**
 * Private helper function for creating an empty panel group.
 */
export function createEmptyPanelGroup(): PanelGroupDefinition {
  return {
    id: generateId(),
    title: undefined,
    isCollapsed: false,
    itemLayouts: [],
    itemPanelKeys: {},
  };
}

/**
 * Private helper function that modifies panel group state to add a new panel
 */
export function addPanelGroup(draft: WritableDraft<PanelGroupSlice & TabsSlice>, newGroup: PanelGroupDefinition): void {
  draft.panelGroups[newGroup.id] = newGroup;
  selectActivePanelGroupOrder(draft).unshift(newGroup.id);
}

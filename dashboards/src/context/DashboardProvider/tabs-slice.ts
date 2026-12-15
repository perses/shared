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
import type { StateCreator } from 'zustand';

import type { DashboardTabDefinition, DashboardTabId } from '../../model';
import { getTabNameFromLabel } from '../../utils';
import type { Middleware } from './common';
import { generateId } from './common';
import { getUsedPanelKeys } from './delete-panel-group-slice';
import type { PanelGroupSlice } from './panel-group-slice';
import type { PanelSlice } from './panel-slice';
import type { ViewPanelSlice } from './view-panel-slice';

const FIRST_TAB_LABEL = 'Tab 1';

/**
 * Slice with the state of the tabs layout, as well as the actions managing tabs.
 */
export interface TabsSlice {
  /** Undefined for a grid layout dashboard. */
  tabs?: DashboardTabDefinition[];

  activeTabId?: DashboardTabId;

  /** Name of the default tab, as saved (undefined when not set). */
  defaultTab?: string;

  /** Also leaves the full-screen view, if any. */
  setActiveTab: (tabId: DashboardTabId) => void;

  /** Falls back to the default tab when no tab has this name. */
  setActiveTabFromName: (name: string | undefined) => void;

  /** Puts all panel groups, in order, into a single tab. */
  convertToTabs: () => void;

  /** Keeps the panel groups of all tabs, in tab order. */
  convertToGrid: () => void;

  /** Adds an empty tab at the end, with a name derived from the label, and displays it. */
  addTab: (label: string) => void;

  /** Changes the label only: the name (used in URLs) is kept. */
  renameTab: (tabId: DashboardTabId, label: string) => void;

  /** Moves a tab by `offset` positions. The default tab follows the tab. */
  moveTab: (tabId: DashboardTabId, offset: number) => void;

  /** Deletes the tab with its panel groups, and the panels used only in them. The last tab cannot be deleted. */
  deleteTab: (tabId: DashboardTabId) => void;

  /** Appends the panel group to the target tab. */
  movePanelGroupToTab: (panelGroupId: PanelGroupId, tabId: DashboardTabId) => void;
}

export type TabsState = Pick<TabsSlice, 'tabs' | 'activeTabId' | 'defaultTab'>;

export interface TabsSliceOptions {
  /** Falls back to the default tab when no tab has this name. */
  initialTab?: string;
}

/**
 * Curried function for creating a TabsSlice. The tabs reference panel groups, so `initialState` comes from the same
 * layouts conversion as the PanelGroupSlice state (see `convertLayoutsToPanelGroups`).
 */
export function createTabsSlice(
  initialState: TabsState,
  { initialTab }: TabsSliceOptions = {},
): StateCreator<TabsSlice & PanelGroupSlice & PanelSlice & ViewPanelSlice, Middleware, [], TabsSlice> {
  // Return the state creator function for Zustand
  return (set, get) => ({
    tabs: initialState.tabs,
    activeTabId: initialState.tabs?.find((tab) => tab.name === initialTab)?.id ?? initialState.activeTabId,
    defaultTab: initialState.defaultTab,

    setActiveTab(tabId): void {
      const { tabs, getViewPanel, setViewPanel } = get();
      if (!tabs?.some((candidate) => candidate.id === tabId)) {
        throw new Error(`Cannot find tab ${tabId}`);
      }
      if (getViewPanel() !== undefined) {
        setViewPanel(undefined);
      }
      set((state) => {
        state.activeTabId = tabId;
      });
    },

    setActiveTabFromName(name): void {
      const { tabs, defaultTab } = get();
      if (tabs === undefined) {
        return;
      }
      const tab =
        tabs.find((candidate) => candidate.name === name) ??
        tabs.find((candidate) => candidate.name === defaultTab) ??
        tabs[0];
      set((state) => {
        state.activeTabId = tab?.id;
      });
    },

    convertToTabs(): void {
      set((state) => {
        if (state.tabs !== undefined) {
          return;
        }
        const tab = createFirstTab(state.panelGroupOrder);
        state.tabs = [tab];
        state.activeTabId = tab.id;
        state.defaultTab = undefined;
        state.panelGroupOrder = [];
      });
    },

    convertToGrid(): void {
      set((state) => {
        if (state.tabs === undefined) {
          return;
        }
        state.panelGroupOrder = state.tabs.flatMap((tab) => tab.panelGroupOrder);
        state.tabs = undefined;
        state.activeTabId = undefined;
        state.defaultTab = undefined;
      });
    },

    addTab(label): void {
      set((state) => {
        if (state.tabs === undefined) {
          throw new Error('Tabs can only be added to a dashboard using the tabs layout');
        }
        const tab: DashboardTabDefinition = {
          id: generateId(),
          name: getTabNameFromLabel(
            label,
            state.tabs.map((existing) => existing.name),
          ),
          display: { name: label },
          panelGroupOrder: [],
        };
        state.tabs.push(tab);
        state.activeTabId = tab.id;
      });
    },

    renameTab(tabId, label): void {
      set((state) => {
        const tab = state.tabs?.find((candidate) => candidate.id === tabId);
        if (tab === undefined) {
          throw new Error(`Cannot find tab ${tabId}`);
        }
        tab.display = { ...tab.display, name: label };
      });
    },

    moveTab(tabId, offset): void {
      set((state) => {
        const tabs = state.tabs;
        const from = tabs?.findIndex((tab) => tab.id === tabId) ?? -1;
        const to = from + offset;
        if (tabs === undefined || from === -1 || to < 0 || to >= tabs.length) {
          throw new Error('index out of bound');
        }
        const defaultTabId = getDefaultTabId(state);
        const [tab] = tabs.splice(from, 1);
        if (tab !== undefined) {
          tabs.splice(to, 0, tab);
        }
        state.defaultTab = getDefaultTabName(state, defaultTabId);
      });
    },

    deleteTab(tabId): void {
      const { tabs } = get();
      const index = tabs?.findIndex((tab) => tab.id === tabId) ?? -1;
      const tab = tabs?.[index];
      if (tabs === undefined || tab === undefined) {
        throw new Error(`Cannot find tab ${tabId}`);
      }
      if (tabs.length === 1) {
        throw new Error('The last tab of a dashboard using the tabs layout cannot be deleted');
      }
      set((draft) => {
        const defaultTabId = getDefaultTabId(draft);
        const panelKeys = tab.panelGroupOrder.flatMap((groupId) =>
          Object.values(draft.panelGroups[groupId]?.itemPanelKeys ?? {}),
        );
        for (const groupId of tab.panelGroupOrder) {
          delete draft.panelGroups[groupId];
        }
        draft.tabs?.splice(index, 1);
        const usedPanelKeys = getUsedPanelKeys(draft.panelGroups);
        for (const panelKey of panelKeys) {
          if (!usedPanelKeys.has(panelKey)) {
            delete draft.panels[panelKey];
          }
        }
        draft.defaultTab = getDefaultTabName(draft, defaultTabId);
        if (draft.activeTabId === tabId) {
          draft.activeTabId = (draft.tabs?.[index] ?? draft.tabs?.[index - 1])?.id;
        }
      });
    },

    movePanelGroupToTab(panelGroupId, tabId): void {
      set((state) => {
        const source = state.tabs?.find((tab) => tab.panelGroupOrder.includes(panelGroupId));
        const target = state.tabs?.find((tab) => tab.id === tabId);
        if (source === undefined || target === undefined) {
          throw new Error(`Cannot move panel group ${panelGroupId} to tab ${tabId}`);
        }
        if (source.id === target.id) {
          return;
        }
        source.panelGroupOrder = source.panelGroupOrder.filter((id) => id !== panelGroupId);
        target.panelGroupOrder.push(panelGroupId);
      });
    },
  });
}

/** The tab named `defaultTab`, or the first tab. */
export function getDefaultTabId(state: Pick<TabsSlice, 'tabs' | 'defaultTab'>): DashboardTabId | undefined {
  return (state.tabs?.find((tab) => tab.name === state.defaultTab) ?? state.tabs?.[0])?.id;
}

/** `defaultTab` designating the given tab after the tabs changed, left unset when it is still unset and first. */
export function getDefaultTabName(
  state: Pick<TabsSlice, 'tabs' | 'defaultTab'>,
  defaultTabId: DashboardTabId | undefined,
): string | undefined {
  const index = state.tabs?.findIndex((tab) => tab.id === defaultTabId) ?? -1;
  if (index === -1 || (index === 0 && state.defaultTab === undefined)) {
    return undefined;
  }
  return state.tabs?.[index]?.name;
}

/** The `tab` URL parameter for the displayed tab. `urlTab` is kept while it still designates it. */
export function getUrlTab(
  state: Pick<TabsSlice, 'tabs' | 'activeTabId' | 'defaultTab'>,
  urlTab: string | undefined,
): string | undefined {
  if (state.tabs === undefined) {
    return undefined;
  }
  const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
  if (activeTab === undefined || (urlTab === undefined && activeTab.id === getDefaultTabId(state))) {
    return urlTab;
  }
  return activeTab.name;
}

export function createFirstTab(panelGroupOrder: PanelGroupId[]): DashboardTabDefinition {
  return {
    id: generateId(),
    name: getTabNameFromLabel(FIRST_TAB_LABEL),
    display: { name: FIRST_TAB_LABEL },
    panelGroupOrder,
  };
}

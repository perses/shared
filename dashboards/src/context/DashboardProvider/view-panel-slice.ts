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
import type { WritableDraft } from 'immer';
import type { StateCreator } from 'zustand';

import type { PanelGroupDefinition, PanelGroupItemId } from '../../model';
import type { Middleware } from './common';
import type { PanelGroupSlice } from './panel-group-slice';
import { selectActivePanelGroupOrder } from './panel-group-slice';
import type { TabsSlice } from './tabs-slice';

/*
 * A reference to a Panel that can be repeated in a PanelGroup.
 */
export interface VirtualPanelRef {
  ref: string;
  repeatVariable?: {
    group?: [string, string];
    panel?: [string, string];
  };
}

/**
 * Slice that handles viewing Panels in max size ("full screen").
 */
export interface ViewPanelSlice {
  viewPanel: ViewPanelState;
  getViewPanel: () => PanelGroupItemId | undefined;
  setViewPanel: (panelGroupItemId?: PanelGroupItemId) => void;
  setViewPanelFromRef: (panelRef?: VirtualPanelRef) => void;
}

export interface ViewPanelState {
  // Do not use directly, use `getViewPanel()` instead for getting the current viewed PanelGroupItemId!
  panelGroupItemId?: PanelGroupItemId;
  panelRef?: VirtualPanelRef;
}

/**
 * Curried function for viewing panel in max size ("full screen").
 */
export function createViewPanelSlice(
  viewPanelRef?: VirtualPanelRef,
  setViewPanelRef?: (ref: VirtualPanelRef | undefined) => void,
): StateCreator<ViewPanelSlice & PanelGroupSlice & TabsSlice, Middleware, [], ViewPanelSlice> {
  return (set, get) => ({
    viewPanel: {
      panelGroupItemId: undefined,
      panelRef: viewPanelRef,
    },

    getViewPanel(): PanelGroupItemId | undefined {
      const state = get();
      return getViewPanelGroupId(state, state.viewPanel.panelGroupItemId, state.viewPanel.panelRef);
    },

    setViewPanel(panelGroupItemId?: PanelGroupItemId): void {
      set((state) => {
        state.viewPanel = {
          panelRef: undefined,
          panelGroupItemId: panelGroupItemId,
        };
        activateTabOfViewedPanel(state);
        const panelRef = findPanelRefOfPanelGroupItemId(get().panelGroups, panelGroupItemId);
        if (setViewPanelRef) {
          setViewPanelRef(panelRef);
        }
      });
    },

    setViewPanelFromRef(panelRef?: VirtualPanelRef): void {
      set((state) => {
        const currentPanelRef =
          state.viewPanel.panelRef ??
          findPanelRefOfPanelGroupItemId(state.panelGroups, state.viewPanel.panelGroupItemId);
        if (!areViewPanelRefsEqual(currentPanelRef, panelRef)) {
          state.viewPanel = {
            panelGroupItemId: undefined,
            panelRef,
          };
        }
        // Also applied when the viewed panel didn't change, so it overrides the URL tab.
        activateTabOfViewedPanel(state);
      });
    },
  });
}

/**
 * In tabs mode, displays the tab holding the panel viewed in full screen, as only the active tab is rendered.
 */
function activateTabOfViewedPanel(state: WritableDraft<ViewPanelSlice & PanelGroupSlice & TabsSlice>): void {
  if (state.tabs === undefined) {
    return;
  }
  const viewed = getViewPanelGroupId(state, state.viewPanel.panelGroupItemId, state.viewPanel.panelRef);
  if (viewed === undefined) {
    return;
  }
  const tab = state.tabs.find((candidate) => candidate.panelGroupOrder.includes(viewed.panelGroupId));
  if (tab !== undefined) {
    state.activeTabId = tab.id;
  }
}

function areViewPanelRefsEqual(left?: VirtualPanelRef, right?: VirtualPanelRef): boolean {
  return (
    left?.ref === right?.ref &&
    left?.repeatVariable?.group?.[0] === right?.repeatVariable?.group?.[0] &&
    left?.repeatVariable?.group?.[1] === right?.repeatVariable?.group?.[1] &&
    left?.repeatVariable?.panel?.[0] === right?.repeatVariable?.panel?.[0] &&
    left?.repeatVariable?.panel?.[1] === right?.repeatVariable?.panel?.[1]
  );
}

type PanelGroupLookupState = Pick<PanelGroupSlice, 'panelGroups' | 'panelGroupOrder'> &
  Pick<TabsSlice, 'tabs' | 'activeTabId'>;

function getViewPanelGroupId(
  state: PanelGroupLookupState,
  panelGroupItemId?: PanelGroupItemId,
  panelRef?: VirtualPanelRef,
): PanelGroupItemId | undefined {
  if (panelGroupItemId) {
    return panelGroupItemId;
  }

  if (panelRef) {
    return findPanelGroupItemIdOfPanelRef(state, panelRef);
  }

  return undefined;
}

// Find the PanelGroupItemId of a Panel from a PanelRef. priority is given to the active tab's panel groups.
function findPanelGroupItemIdOfPanelRef(
  state: PanelGroupLookupState,
  panelRef: VirtualPanelRef,
): PanelGroupItemId | undefined {
  const { panelGroups } = state;
  const activeTabGroups =
    state.tabs === undefined ? [] : selectActivePanelGroupOrder(state).flatMap((id) => panelGroups[id] ?? []);
  for (const panelGroup of [...activeTabGroups, ...Object.values(panelGroups)]) {
    const itemPanel = Object.entries(panelGroup.itemPanelKeys ?? []).find(([_, value]) => value === panelRef.ref);
    if (itemPanel) {
      const [key] = itemPanel;
      return {
        panelGroupId: panelGroup.id,
        panelGroupItemLayoutId: key,
        repeatVariable: panelRef.repeatVariable,
      };
    }
  }
  return undefined;
}

// Find the PanelRef from a PanelGroupItemId
function findPanelRefOfPanelGroupItemId(
  panelGroups: Record<PanelGroupId, PanelGroupDefinition>,
  panelGroupItemId?: PanelGroupItemId,
): VirtualPanelRef | undefined {
  if (!panelGroupItemId) {
    return undefined;
  }
  const panelGroup = panelGroups[panelGroupItemId.panelGroupId];
  if (panelGroup) {
    const panelRef = panelGroup.itemPanelKeys[panelGroupItemId.panelGroupItemLayoutId];
    if (panelRef) {
      return { ref: panelRef, repeatVariable: panelGroupItemId.repeatVariable };
    }
  }
  return undefined;
}

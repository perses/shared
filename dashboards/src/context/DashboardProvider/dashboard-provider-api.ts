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
import type { PanelGroupId } from '@perses-dev/plugin-system';
import type { DurationString, Link, PanelDefinition } from '@perses-dev/spec';
import { useCallback, useMemo } from 'react';

import type {
  DashboardTabDefinition,
  DashboardTabId,
  PanelGroupDefinition,
  PanelGroupItemId,
  PanelGroupItemLayout,
} from '../../model';
import { getTabLabel } from '../../utils';
import type { DashboardStoreState } from './DashboardProvider';
import { useDashboardStore } from './DashboardProvider';
import type { DeletePanelGroupDialogState } from './delete-panel-group-slice';
import type { DeletePanelDialogState } from './delete-panel-slice';
import type { DiscardChangesConfirmationDialogState } from './discard-changes-dialog-slice';
import type { EditJsonDialogState } from './edit-json-dialog-slice';
import type { PanelEditorState } from './panel-editor-slice';
import type { PanelGroupEditor } from './panel-group-editor-slice';
import { selectActivePanelGroupOrder } from './panel-group-slice';
import type { SaveChangesConfirmationDialogState } from './save-changes-dialog-slice';
import type { ViewPanelSlice } from './view-panel-slice';

const selectEditMode: ({ isEditMode, setEditMode }: DashboardStoreState) => {
  setEditMode: (isEditMode: boolean) => void;
  isEditMode: boolean;
} = ({ isEditMode, setEditMode }: DashboardStoreState) => ({ isEditMode, setEditMode });
export function useEditMode(): { setEditMode: (isEditMode: boolean) => void; isEditMode: boolean } {
  return useDashboardStore(selectEditMode);
}

const selectDashboardActions: ({ setDashboard, openAddPanelGroup, openAddPanel }: DashboardStoreState) => {
  openAddPanelGroup: () => void;
  openAddPanel: (panelGroupId?: PanelGroupId) => void;
  setDashboard: (dashboard: DashboardResource) => void;
} = ({ setDashboard, openAddPanelGroup, openAddPanel }: DashboardStoreState) => ({
  setDashboard,
  openAddPanelGroup,
  openAddPanel,
});
/**
 * Returns actions that can be performed on the current dashboard.
 */
export function useDashboardActions(): {
  openAddPanelGroup: () => void;
  openAddPanel: () => void;
  setDashboard: (dashboard: DashboardResource) => void;
} {
  const { setDashboard, openAddPanelGroup, openAddPanel } = useDashboardStore(selectDashboardActions);
  return {
    setDashboard,
    openAddPanelGroup: () => openAddPanelGroup(),
    openAddPanel: () => openAddPanel(),
  };
}

const selectDashboardLinks: (state: DashboardStoreState) => Link[] | undefined = (state: DashboardStoreState) =>
  state.links;
/**
 * Returns the dashboard links.
 */
export function useDashboardLinks(): Link[] {
  return useDashboardStore(selectDashboardLinks) ?? [];
}

export interface DashboardLinksActions {
  setLinks?: (links: Link[]) => void;
}

const selectDashboardLinksActions: (state: DashboardStoreState) => DashboardLinksActions = (
  state: DashboardStoreState,
) => ({
  setLinks: state.setLinks,
});
/**
 * Returns actions that can be performed on dashboard links.
 */
export function useDashboardLinksActions(): DashboardLinksActions {
  return useDashboardStore(selectDashboardLinksActions);
}

const selectPanelGroupIds = (state: DashboardStoreState): number[] =>
  state.tabs === undefined ? state.panelGroupOrder : state.tabs.flatMap((tab) => tab.panelGroupOrder);
/**
 * Returns an array of PanelGroupIds in the order they appear in the dashboard: those of every tab, in tab order, in
 * tabs mode. See `useActivePanelGroupIds` for the displayed ones only.
 */
export function usePanelGroupIds(): number[] {
  return useDashboardStore(selectPanelGroupIds);
}

/**
 * Returns the displayed panel group IDs, in order: only the active tab's groups in tabs mode.
 */
export function useActivePanelGroupIds(): number[] {
  return useDashboardStore(selectActivePanelGroupOrder);
}

const selectDashboardTabs = ({
  tabs,
  activeTabId,
  setActiveTab,
}: DashboardStoreState): {
  tabs: DashboardTabDefinition[] | undefined;
  activeTabId: DashboardTabId | undefined;
  setActiveTab: (tabId: DashboardTabId) => void;
} => ({ tabs, activeTabId, setActiveTab });
/**
 * Returns the tabs (undefined in grid mode), the active tab and the action selecting a tab.
 */
export function useDashboardTabs(): {
  tabs: DashboardTabDefinition[] | undefined;
  activeTabId: DashboardTabId | undefined;
  setActiveTab: (tabId: DashboardTabId) => void;
} {
  return useDashboardStore(selectDashboardTabs);
}

const selectLayoutModeActions = ({
  convertToTabs,
  convertToGrid,
}: DashboardStoreState): { convertToTabs: () => void; convertToGrid: () => void } => ({ convertToTabs, convertToGrid });
/**
 * Returns the actions switching between the grid and tabs layouts.
 */
export function useLayoutModeActions(): { convertToTabs: () => void; convertToGrid: () => void } {
  return useDashboardStore(selectLayoutModeActions);
}

export interface TabEditorActions {
  addTab: (label: string) => void;
  renameTab: (tabId: DashboardTabId, label: string) => void;
  moveTab: (tabId: DashboardTabId, offset: number) => void;
  deleteTab: (tabId: DashboardTabId) => void;
}
const selectTabEditorActions = ({ addTab, renameTab, moveTab, deleteTab }: DashboardStoreState): TabEditorActions => ({
  addTab,
  renameTab,
  moveTab,
  deleteTab,
});
/**
 * Returns the actions editing tabs.
 */
export function useTabEditorActions(): TabEditorActions {
  return useDashboardStore(selectTabEditorActions);
}

const selectTabsAndGroups = ({
  tabs,
  panelGroups,
  panelGroupOrder,
}: DashboardStoreState): Pick<DashboardStoreState, 'tabs' | 'panelGroups' | 'panelGroupOrder'> => ({
  tabs,
  panelGroups,
  panelGroupOrder,
});

const selectTabs = (state: DashboardStoreState): DashboardTabDefinition[] | undefined => state.tabs;
const selectMovePanelGroupToTab = (state: DashboardStoreState): DashboardStoreState['movePanelGroupToTab'] =>
  state.movePanelGroupToTab;

/**
 * Returns the tabs a panel group can be moved to (empty in grid mode) and the action moving it.
 */
export function usePanelGroupTabActions(panelGroupId: PanelGroupId): {
  targetTabs: Array<{ id: DashboardTabId; label: string }>;
  moveToTab: (tabId: DashboardTabId) => void;
} {
  const tabs = useDashboardStore(selectTabs);
  const movePanelGroupToTab = useDashboardStore(selectMovePanelGroupToTab);
  const targetTabs = useMemo(
    () =>
      (tabs ?? [])
        .filter((tab) => !tab.panelGroupOrder.includes(panelGroupId))
        .map((tab) => ({ id: tab.id, label: getTabLabel(tab) })),
    [tabs, panelGroupId],
  );
  return { targetTabs, moveToTab: (tabId) => movePanelGroupToTab(panelGroupId, tabId) };
}

/**
 * Returns every panel group a panel can be placed in, titled "Tab / Group" in tabs mode.
 */
export function usePanelGroupOptions(): Array<{ id: PanelGroupId; title?: string }> {
  const { tabs, panelGroups, panelGroupOrder } = useDashboardStore(selectTabsAndGroups);
  return useMemo(() => {
    if (tabs === undefined) {
      return panelGroupOrder.map((id) => ({ id, title: panelGroups[id]?.title }));
    }
    return tabs.flatMap((tab) =>
      tab.panelGroupOrder.map((id, index) => ({
        id,
        title: `${getTabLabel(tab)} / ${panelGroups[id]?.title || `Group ${index + 1}`}`,
      })),
    );
  }, [tabs, panelGroups, panelGroupOrder]);
}

const selectPanelGroups: (state: DashboardStoreState) => Record<number, PanelGroupDefinition> = (
  state: DashboardStoreState,
) => state.panelGroups;
/**
 * Returns an array of PanelGroupDefinitions in the order they appear in the dashboard (see `usePanelGroupIds`).
 */
export function useListPanelGroups(): PanelGroupDefinition[] {
  const panelGroupIds = usePanelGroupIds();
  const panelGroups = useDashboardStore(selectPanelGroups);
  return useMemo(() => {
    return panelGroupIds.map((id) => {
      const group = panelGroups[id];
      if (group === undefined) {
        throw new Error(`Invalid panel group Id found ${id}`);
      }
      return group;
    });
  }, [panelGroupIds, panelGroups]);
}

/**
 * Gets a specific panel group by its id. Throws if the panel group does not exist.
 */
export function usePanelGroup(panelGroupId: PanelGroupId): PanelGroupDefinition {
  const panelGroup = useDashboardStore(useCallback((state) => state.panelGroups[panelGroupId], [panelGroupId]));
  if (panelGroup === undefined) {
    throw new Error(`Panel group with Id ${panelGroupId} was not found`);
  }
  return panelGroup;
}

const selectPanelGroupActions: ({
  openEditPanelGroup,
  deletePanelGroup,
  openAddPanel,
  updatePanelGroupLayouts,
}: DashboardStoreState) => {
  updatePanelGroupLayouts: (panelGroupId: PanelGroupId, itemLayouts: PanelGroupItemLayout[]) => void;
  openEditPanelGroup: (panelGroupId: PanelGroupId) => void;
  openAddPanel: (panelGroupId?: PanelGroupId) => void;
  deletePanelGroup: (panelGroupId: PanelGroupId) => void;
} = ({ openEditPanelGroup, deletePanelGroup, openAddPanel, updatePanelGroupLayouts }: DashboardStoreState) => ({
  openEditPanelGroup,
  deletePanelGroup,
  openAddPanel,
  updatePanelGroupLayouts,
});
/**
 * Returns actions that can be performed on the given panel group.
 */
export function usePanelGroupActions(panelGroupId: PanelGroupId): {
  updatePanelGroupLayouts: (itemLayouts: PanelGroupItemLayout[]) => void;
  openEditPanelGroup: () => void;
  openAddPanel: () => void;
  moveDown: (() => void) | undefined;
  deletePanelGroup: () => void;
  moveUp: (() => void) | undefined;
} {
  const { moveUp, moveDown } = useMovePanelGroup(panelGroupId);
  const { openEditPanelGroup, deletePanelGroup, openAddPanel, updatePanelGroupLayouts } =
    useDashboardStore(selectPanelGroupActions);

  return {
    openEditPanelGroup: () => openEditPanelGroup(panelGroupId),
    deletePanelGroup: () => deletePanelGroup(panelGroupId),
    openAddPanel: () => openAddPanel(panelGroupId),
    moveUp,
    moveDown,
    updatePanelGroupLayouts: (itemLayouts: PanelGroupItemLayout[]) =>
      updatePanelGroupLayouts(panelGroupId, itemLayouts),
  };
}

const selectSwapPanelGroups: (state: DashboardStoreState) => (xIndex: number, yIndex: number) => void = (
  state: DashboardStoreState,
) => state.swapPanelGroups;
const selectPanelGroupsLength: (state: DashboardStoreState) => number = (state: DashboardStoreState) =>
  selectActivePanelGroupOrder(state).length;
/**
 * Returns functions for moving a panel group up or down. A function will be undefined if the panel group can't be
 * moved in that direction.
 */
function useMovePanelGroup(panelGroupId: PanelGroupId): {
  moveDown: (() => void) | undefined;
  moveUp: (() => void) | undefined;
} {
  const currentIndex = useDashboardStore(
    useCallback((store) => selectActivePanelGroupOrder(store).findIndex((id) => id === panelGroupId), [panelGroupId]),
  );
  const panelGroupsLength = useDashboardStore(selectPanelGroupsLength);
  const swapPanelGroups = useDashboardStore(selectSwapPanelGroups);

  if (currentIndex < 0) {
    throw new Error(`Could not find panel group with Id ${panelGroupId} in order array`);
  }

  const moveUp: () => void = () => swapPanelGroups(currentIndex, currentIndex - 1);
  const moveDown: () => void = () => swapPanelGroups(currentIndex, currentIndex + 1);
  return {
    moveUp: currentIndex > 0 ? moveUp : undefined,
    moveDown: currentIndex < panelGroupsLength - 1 ? moveDown : undefined,
  };
}

const selectPanelGroupEditor: (state: DashboardStoreState) => PanelGroupEditor | undefined = (
  state: DashboardStoreState,
) => state.panelGroupEditor;
/**
 * Gets the Panel Group editor state.
 */
export function usePanelGroupEditor(): PanelGroupEditor | undefined {
  return useDashboardStore(selectPanelGroupEditor);
}

const selectDeletePanelGroupDialog: ({
  deletePanelGroupDialog,
  openDeletePanelGroupDialog,
  closeDeletePanelGroupDialog,
  deletePanelGroup,
}: DashboardStoreState) => {
  deletePanelGroupDialog: DeletePanelGroupDialogState | undefined;
  closeDeletePanelGroupDialog: () => void;
  openDeletePanelGroupDialog: (panelGroupId: PanelGroupId) => void;
  deletePanelGroup: (panelGroupId: PanelGroupId) => void;
} = ({
  deletePanelGroupDialog,
  openDeletePanelGroupDialog,
  closeDeletePanelGroupDialog,
  deletePanelGroup,
}: DashboardStoreState) => ({
  deletePanelGroupDialog,
  openDeletePanelGroupDialog,
  closeDeletePanelGroupDialog,
  deletePanelGroup,
});
/**
 * Gets the Delete Panel Group dialog state.
 */
export function useDeletePanelGroupDialog(): {
  deletePanelGroupDialog: DeletePanelGroupDialogState | undefined;
  closeDeletePanelGroupDialog: () => void;
  openDeletePanelGroupDialog: (panelGroupId: PanelGroupId) => void;
  deletePanelGroup: (panelGroupId: PanelGroupId) => void;
} {
  const { deletePanelGroupDialog, openDeletePanelGroupDialog, closeDeletePanelGroupDialog, deletePanelGroup } =
    useDashboardStore(selectDeletePanelGroupDialog);
  return {
    deletePanelGroupDialog,
    deletePanelGroup,
    openDeletePanelGroupDialog,
    closeDeletePanelGroupDialog: () => closeDeletePanelGroupDialog(),
  };
}

export function usePanelKey(panelGroupItemId?: PanelGroupItemId): string | undefined {
  const panelKey = useDashboardStore(
    useCallback(
      (store) => {
        if (panelGroupItemId === undefined) {
          return undefined;
        }

        return store.panelGroups[panelGroupItemId.panelGroupId]?.itemPanelKeys[panelGroupItemId.panelGroupItemLayoutId];
      },
      [panelGroupItemId],
    ),
  );
  return panelKey;
}

/**
 * Gets an individual panel in the store. Throws if the panel can't be found.
 */
export function usePanel(panelGroupItemId: PanelGroupItemId): PanelDefinition {
  const { panelGroupId, panelGroupItemLayoutId: panelGroupLayoutId } = panelGroupItemId;
  const panel = useDashboardStore(
    useCallback(
      (store) => {
        const panelKey = store.panelGroups[panelGroupId]?.itemPanelKeys[panelGroupLayoutId];
        if (panelKey === undefined) return;
        return store.panels[panelKey];
      },
      [panelGroupId, panelGroupLayoutId],
    ),
  );

  if (panel === undefined) {
    throw new Error(`Could not find panel for Id ${panelGroupItemId}`);
  }
  return panel;
}

const selectPanelActions: ({
  openEditPanel,
  openDeletePanelDialog,
  duplicatePanel,
  setViewPanel,
}: DashboardStoreState) => {
  openDeletePanelDialog: (panelGroupItemId: PanelGroupItemId) => void;
  duplicatePanel: (panelGroupItemId: PanelGroupItemId) => void;
  openEditPanel: (panelGroupItemId: PanelGroupItemId) => void;
  setViewPanel: (panelGroupItemId?: PanelGroupItemId) => void;
} = ({ openEditPanel, openDeletePanelDialog, duplicatePanel, setViewPanel }: DashboardStoreState) => ({
  openEditPanel,
  openDeletePanelDialog,
  duplicatePanel,
  setViewPanel,
});

/**
 * Returns actions that can be performed on the given Panel.
 */
export function usePanelActions(panelGroupItemId: PanelGroupItemId): {
  openDeletePanelDialog: () => void;
  duplicatePanel: () => void;
  openEditPanel: () => void;
  viewPanel: (panelGroupItemId?: PanelGroupItemId) => void;
} {
  const { openEditPanel, openDeletePanelDialog, duplicatePanel, setViewPanel } = useDashboardStore(selectPanelActions);
  return {
    openEditPanel: () => openEditPanel(panelGroupItemId),
    openDeletePanelDialog: () => openDeletePanelDialog(panelGroupItemId),
    duplicatePanel: () => duplicatePanel(panelGroupItemId),
    viewPanel: (panelGroupItemId?: PanelGroupItemId) => setViewPanel(panelGroupItemId),
  };
}

const selectPanelEditor: (state: DashboardStoreState) => PanelEditorState | undefined = (state: DashboardStoreState) =>
  state.panelEditor;
/**
 * Gets the state for the Panel Editor.
 */
export function usePanelEditor(): PanelEditorState | undefined {
  return useDashboardStore(selectPanelEditor);
}

const selectDeletePanelDialog: ({ deletePanelDialog, deletePanel, closeDeletePanelDialog }: DashboardStoreState) => {
  deletePanelDialog: DeletePanelDialogState | undefined;
  closeDeletePanelDialog: () => void;
  deletePanel: (panelGroupItemId: PanelGroupItemId) => void;
} = ({ deletePanelDialog, deletePanel, closeDeletePanelDialog }: DashboardStoreState) => ({
  deletePanelDialog,
  deletePanel,
  closeDeletePanelDialog,
});

/**
 * Gets the state for the Delete Panel dialog.
 */
export function useDeletePanelDialog(): {
  deletePanelDialog: DeletePanelDialogState | undefined;
  closeDeletePanelDialog: () => void;
  deletePanel: (panelGroupItemId: PanelGroupItemId) => void;
} {
  // TODO: Refactor similar to other dialogs/editors so these are on the editor state itself
  return useDashboardStore(selectDeletePanelDialog);
}

const selectDashboardDuration: (state: DashboardStoreState) => DurationString = (state: DashboardStoreState) =>
  state.duration;
export function useDashboardDuration(): DurationString {
  return useDashboardStore(selectDashboardDuration);
}

const selectViewPanel: (state: DashboardStoreState) => {
  setViewPanel: DashboardStoreState['setViewPanel'];
  getViewPanel: DashboardStoreState['getViewPanel'];
  viewPanelId: DashboardStoreState['viewPanel']['panelGroupItemId'];
} = (state: DashboardStoreState) => ({
  setViewPanel: state.setViewPanel,
  getViewPanel: state.getViewPanel,
  viewPanelId: state.getViewPanel(),
});
/**
 * Returns actions related to the ViewPanel.
 */
export function useViewPanel(): {
  setViewPanel: ViewPanelSlice['setViewPanel'];
  getViewPanel: ViewPanelSlice['getViewPanel'];
  viewPanelId: ViewPanelSlice['viewPanel']['panelGroupItemId'];
} {
  return useDashboardStore(selectViewPanel);
}

const selectViewPanelGroup: (state: DashboardStoreState) => PanelGroupItemId | undefined = (
  state: DashboardStoreState,
) => state.getViewPanel();
/**
 * Gets the Panel Group for the view panel.
 */
export function useViewPanelGroup(): PanelGroupItemId | undefined {
  return useDashboardStore(selectViewPanelGroup);
}

const selectSaveChangesConfirmationDialog: ({
  saveChangesConfirmationDialog,
  openSaveChangesConfirmationDialog,
  closeSaveChangesConfirmationDialog,
}: DashboardStoreState) => {
  closeSaveChangesConfirmationDialog: () => void;
  openSaveChangesConfirmationDialog: (saveChangesConfirmationDialog: SaveChangesConfirmationDialogState) => void;
  saveChangesConfirmationDialog: SaveChangesConfirmationDialogState | undefined;
} = ({
  saveChangesConfirmationDialog,
  openSaveChangesConfirmationDialog,
  closeSaveChangesConfirmationDialog,
}: DashboardStoreState) => ({
  saveChangesConfirmationDialog,
  openSaveChangesConfirmationDialog,
  closeSaveChangesConfirmationDialog,
});
export function useSaveChangesConfirmationDialog(): {
  closeSaveChangesConfirmationDialog: () => void;
  openSaveChangesConfirmationDialog: (saveChangesConfirmationDialog: SaveChangesConfirmationDialogState) => void;
  saveChangesConfirmationDialog: SaveChangesConfirmationDialogState | undefined;
} {
  return useDashboardStore(selectSaveChangesConfirmationDialog);
}

const selectDiscardChangesConfirmationDialog: ({
  discardChangesConfirmationDialog,
  openDiscardChangesConfirmationDialog,
  closeDiscardChangesConfirmationDialog,
}: DashboardStoreState) => {
  discardChangesConfirmationDialog: DiscardChangesConfirmationDialogState | undefined;
  closeDiscardChangesConfirmationDialog: () => void;
  openDiscardChangesConfirmationDialog: (
    discardChangesConfirmationDialog: DiscardChangesConfirmationDialogState,
  ) => void;
} = ({
  discardChangesConfirmationDialog,
  openDiscardChangesConfirmationDialog,
  closeDiscardChangesConfirmationDialog,
}: DashboardStoreState) => ({
  discardChangesConfirmationDialog,
  openDiscardChangesConfirmationDialog,
  closeDiscardChangesConfirmationDialog,
});
export function useDiscardChangesConfirmationDialog(): {
  discardChangesConfirmationDialog: DiscardChangesConfirmationDialogState | undefined;
  closeDiscardChangesConfirmationDialog: () => void;
  openDiscardChangesConfirmationDialog: (
    discardChangesConfirmationDialog: DiscardChangesConfirmationDialogState,
  ) => void;
} {
  return useDashboardStore(selectDiscardChangesConfirmationDialog);
}

const selectEditJsonDialog: ({ editJsonDialog, openEditJsonDialog, closeEditJsonDialog }: DashboardStoreState) => {
  openEditJsonDialog: () => void;
  closeEditJsonDialog: () => void;
  editJsonDialog: EditJsonDialogState | undefined;
} = ({ editJsonDialog, openEditJsonDialog, closeEditJsonDialog }: DashboardStoreState) => ({
  editJsonDialog,
  openEditJsonDialog,
  closeEditJsonDialog,
});
/**
 * Gets the state for the edit JSON dialog.
 */
export function useEditJsonDialog(): {
  openEditJsonDialog: () => void;
  closeEditJsonDialog: () => void;
  editJsonDialog: EditJsonDialogState | undefined;
} {
  return useDashboardStore(selectEditJsonDialog);
}

export function useRepeatVariableMaxValues(): number {
  return useDashboardStore((state) => state.repeatVariableMaxValues);
}

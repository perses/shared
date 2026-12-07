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

export const TOOLTIP_TEXT = {
  // Toolbar buttons
  addPanel: 'Add panel',
  addGroup: 'Add panel group',
  enableTabs: 'Organize the panel groups in tabs',
  removeTabs: 'Remove the tabs and keep all the panel groups',
  editDatasources: 'Edit datasources',
  editJson: 'Edit JSON',
  editLinks: 'Edit links',
  editVariables: 'Edit variables',
  editAnnotations: 'Edit annotations',
  viewJson: 'View JSON',
  // Group buttons
  addPanelToGroup: 'Add panel to group',
  deleteGroup: 'Delete group',
  editGroup: 'Edit group',
  moveGroupDown: 'Move group down',
  moveGroupUp: 'Move group up',
  moveGroupToTab: 'Move group to another tab',
  // Tab buttons
  addTab: 'Add tab',
  renameTab: 'Rename tab',
  moveTabLeft: 'Move tab left',
  moveTabRight: 'Move tab right',
  deleteTab: 'Delete tab',
  deleteLastTab: 'The last tab cannot be deleted',
  // Panel buttons
  viewPanel: 'Toggle View Mode',
  editPanel: 'Edit',
  duplicatePanel: 'Duplicate',
  deletePanel: 'Delete',
  movePanel: 'Move',
  // Variable editor buttons
  refreshVariableValues: 'Refresh values',
  copyVariableValues: 'Copy values to clipboard',
  queryView: 'Open query view',
};

export const ARIA_LABEL_TEXT = {
  // Toolbar buttons
  enableTabs: 'Use tabs',
  removeTabs: 'Remove tabs',
  confirmRemoveTabs: 'Remove tabs and keep panel groups',
  // Tab bar and tab buttons
  dashboardTabs: 'Dashboard tabs',
  addTab: 'Add tab',
  renameTab: 'Rename tab',
  moveTabLeft: 'Move tab left',
  moveTabRight: 'Move tab right',
  deleteTab: 'Delete tab',
  // Group buttons
  addPanelToGroup: (groupName: string): string => `add panel to group ${groupName}`,
  deleteGroup: (groupName: string): string => `delete group ${groupName}`,
  editGroup: (groupName: string): string => `edit group ${groupName}`,
  moveGroupDown: (groupName: string): string => `move group ${groupName} down`,
  moveGroupUp: (groupName: string): string => `move group ${groupName} up`,
  moveGroupToTab: (groupName: string): string => `move group ${groupName} to another tab`,
  // Panel buttons
  viewPanel: (panelName?: string): string =>
    panelName ? `toggle panel ${panelName} view mode` : 'toggle panel view mode',
  editPanel: (panelName?: string): string => (panelName ? `edit panel ${panelName}` : 'edit panel'),
  duplicatePanel: (panelName?: string): string => (panelName ? `duplicate panel ${panelName}` : 'duplicate panel'),
  deletePanel: (panelName?: string): string => (panelName ? `delete panel ${panelName}` : 'delete panel'),
  showPanelActions: (panelName?: string): string =>
    panelName ? `show panel actions for ${panelName}` : 'show panel actions',
  movePanel: (panelName?: string): string => (panelName ? `move panel ${panelName}` : 'move panel'),
  openQueryView: (panelName?: string): string =>
    panelName ? `open query view for panel ${panelName}` : 'open query view for panel',
};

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

import { Box, useTheme } from '@mui/material';
import type { DashboardResource } from '@perses-dev/client';
import { ChartsProvider, ErrorAlert, ErrorBoundary, useChartsTheme } from '@perses-dev/components';
import { useDatasourceStore } from '@perses-dev/plugin-system';
import type { DashboardSpec } from '@perses-dev/spec';
import type { ReactElement, ReactNode } from 'react';
import { useMemo, useState } from 'react';

import type { EmptyDashboardProps } from '../../components';
import {
  PanelDrawer,
  Dashboard,
  useDashboardShortcuts,
  PanelGroupDialog,
  DeletePanelGroupDialog,
  DashboardDiscardChangesConfirmationDialog,
  DashboardToolbar,
  DeletePanelDialog,
  EditJsonDialog,
  SaveChangesConfirmationDialog,
  LeaveDialog,
} from '../../components';
import type { OnSaveDashboard } from '../../context';
import { useDashboard, useDiscardChangesConfirmationDialog, useEditMode } from '../../context';
import { PanelFocusProvider } from '../../keyboard-shortcuts';
import { resolveDashboardTimeZone } from '../../utils/timezone';

export interface DashboardAppProps {
  dashboardResource: DashboardResource;
  emptyDashboardProps?: Partial<EmptyDashboardProps>;
  isReadonly: boolean;
  isVariableEnabled: boolean;
  isAnnotationEnabled: boolean;
  isDatasourceEnabled: boolean;
  disableShortcuts?: boolean;
  isCreating?: boolean;
  // If true, add a button that locks/unlocks the dashboard: pins every plugin it uses to an exact version or unpin all versions.
  isLockModeAvailable?: boolean;
  // If true, add a button will open a drawer that shows the plugins that can be updated and allows the user to update them.
  isUpdateButtonAvailable?: boolean;
  isInitialVariableSticky?: boolean;
  // If true, browser confirmation dialog will be shown when navigating away with unsaved changes (closing tab, ...).
  isLeavingConfirmDialogEnabled?: boolean;
  dashboardTitleComponent?: ReactNode;
  userPreferenceTimezone?: DashboardSpec['timezone'];
  onSave?: OnSaveDashboard;
  onDiscard?: (name: string, spec: DashboardSpec) => void;
}

export const DashboardApp = (props: DashboardAppProps): ReactElement => {
  return (
    <PanelFocusProvider>
      <DashboardAppContent {...props} />
    </PanelFocusProvider>
  );
};

const DashboardAppContent = (props: DashboardAppProps): ReactElement => {
  const {
    dashboardResource,
    emptyDashboardProps,
    isReadonly,
    isVariableEnabled,
    isAnnotationEnabled,
    isDatasourceEnabled,
    disableShortcuts,
    isCreating,
    isInitialVariableSticky,
    isLeavingConfirmDialogEnabled,
    isLockModeAvailable,
    isUpdateButtonAvailable,
    dashboardTitleComponent,
    userPreferenceTimezone,
    onSave,
    onDiscard,
  } = props;

  const chartsTheme = useChartsTheme();
  const theme = useTheme();

  const { isEditMode, setEditMode } = useEditMode();

  const { dashboard, setDashboard } = useDashboard();
  const [originalDashboard, setOriginalDashboard] = useState<DashboardResource | undefined>(undefined);

  const { setLocalDatasources, setSavedDatasources } = useDatasourceStore();

  const { openDiscardChangesConfirmationDialog, closeDiscardChangesConfirmationDialog } =
    useDiscardChangesConfirmationDialog();

  const handleDiscardChanges = (): void => {
    // Reset to the original spec and exit edit mode
    if (originalDashboard) {
      const originalDatasources = originalDashboard.spec.datasources ?? {};
      setDashboard(originalDashboard);
      // The datasource store keeps its own copy of the dashboard datasources, so it must be rolled back as well
      setLocalDatasources(originalDatasources);
      setSavedDatasources(originalDatasources);
    }
    setEditMode(false);
    closeDiscardChangesConfirmationDialog();
    if (onDiscard) {
      onDiscard(dashboard.metadata.name, dashboard.spec);
    }
  };

  const onEditButtonClick = (): void => {
    setEditMode(true);
    setOriginalDashboard(dashboard);
    setSavedDatasources(dashboard.spec.datasources ?? {});
  };

  const onCancelButtonClick = (): void => {
    // check if dashboard has been modified
    if (JSON.stringify(dashboard) === JSON.stringify(originalDashboard)) {
      setEditMode(false);
    } else {
      openDiscardChangesConfirmationDialog({
        onDiscardChanges: () => {
          handleDiscardChanges();
        },
        onCancel: () => {
          closeDiscardChangesConfirmationDialog();
        },
      });
    }
  };

  useDashboardShortcuts({
    onSave,
    isReadonly,
    onEditButtonClick,
    onCancelButtonClick,
    disabled: disableShortcuts,
  });

  const toolBarTimezone = useMemo((): string => {
    return resolveDashboardTimeZone(dashboardResource.spec.timezone, userPreferenceTimezone);
  }, [dashboardResource.spec.timezone, userPreferenceTimezone]);

  return (
    <Box
      sx={{
        flexGrow: 1,
        overflowX: 'hidden',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <DashboardToolbar
        dashboardName={dashboardResource.metadata.name}
        timezone={toolBarTimezone}
        dashboardTitleComponent={dashboardTitleComponent}
        initialVariableIsSticky={isInitialVariableSticky}
        onSave={onSave}
        isReadonly={isReadonly}
        isVariableEnabled={isVariableEnabled}
        isAnnotationEnabled={isAnnotationEnabled}
        isDatasourceEnabled={isDatasourceEnabled}
        isLockModeAvailable={isLockModeAvailable}
        isUpdateButtonAvailable={isUpdateButtonAvailable}
        onEditButtonClick={onEditButtonClick}
        onCancelButtonClick={onCancelButtonClick}
      />
      <Box sx={{ paddingTop: 2, paddingX: 2, height: '100%' }}>
        <ErrorBoundary FallbackComponent={ErrorAlert}>
          <Dashboard
            emptyDashboardProps={{
              onEditButtonClick,
              ...emptyDashboardProps,
            }}
          />
        </ErrorBoundary>
        {/* The panel editor is a modal drawer: a pinned tooltip of its preview (e.g. an exemplar
            tooltip, pinned to click its links) must be displayed above it. It stays below the dialogs,
            menus, popovers and snackbars opened from the drawer, which a pinned tooltip must not cover. */}
        <ChartsProvider
          chartsTheme={chartsTheme}
          enablePinning={false}
          enableSyncGrouping={false}
          pinnedTooltipZIndex={theme.zIndex.drawer + 1}
        >
          <PanelDrawer />
        </ChartsProvider>
        <PanelGroupDialog />
        <DeletePanelGroupDialog />
        <DeletePanelDialog />
        <DashboardDiscardChangesConfirmationDialog />
        <EditJsonDialog isReadonly={!isEditMode} disableMetadataEdition={!isCreating} />
        <SaveChangesConfirmationDialog />
        {isLeavingConfirmDialogEnabled && isEditMode && (
          <LeaveDialog original={originalDashboard} current={dashboard} />
        )}
      </Box>
    </Box>
  );
};

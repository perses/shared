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

import { Box, Tab, Tabs } from '@mui/material';
import type { ReactElement, ReactNode } from 'react';

import { ARIA_LABEL_TEXT } from '../../constants';
import { useDashboardTabs, useEditMode } from '../../context';
import { getTabLabel } from '../../utils';
import { TabEditor } from './TabEditor';

export interface DashboardTabsProps {
  /**
   * Content of the active tab, or of the whole dashboard in grid mode.
   */
  children?: ReactNode;
}

const tabId = (id: number): string => `dashboard-tab-${id}`;
const tabPanelId = (id: number): string => `dashboard-tabpanel-${id}`;

/**
 * Tab bar and active tab panel. Renders only the children in grid mode.
 */
export function DashboardTabs({ children }: DashboardTabsProps): ReactElement {
  const { tabs, activeTabId, setActiveTab } = useDashboardTabs();
  const { isEditMode } = useEditMode();
  if (tabs === undefined) {
    return <>{children}</>;
  }
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', borderBottom: 1, borderColor: 'divider', marginBottom: 1 }}>
        <Tabs
          sx={{ minWidth: 0 }}
          value={activeTab?.id ?? false}
          onChange={(_, value: number) => setActiveTab(value)}
          aria-label={ARIA_LABEL_TEXT.dashboardTabs}
          variant="scrollable"
          scrollButtons="auto"
        >
          {tabs.map((tab) => (
            <Tab
              key={tab.id}
              value={tab.id}
              label={getTabLabel(tab)}
              title={tab.display?.description}
              id={tabId(tab.id)}
              aria-controls={tabPanelId(tab.id)}
              sx={{ textTransform: 'none' }}
            />
          ))}
        </Tabs>
        {isEditMode && activeTab !== undefined && <TabEditor tabs={tabs} activeTab={activeTab} />}
      </Box>
      {activeTab !== undefined && (
        <Box role="tabpanel" id={tabPanelId(activeTab.id)} aria-labelledby={tabId(activeTab.id)}>
          {children}
        </Box>
      )}
    </>
  );
}

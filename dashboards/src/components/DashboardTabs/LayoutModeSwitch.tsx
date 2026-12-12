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

import { Button } from '@mui/material';
import { Dialog, InfoTooltip } from '@perses-dev/components';
import TabsIcon from 'mdi-material-ui/Tab';
import TabRemoveIcon from 'mdi-material-ui/TabRemove';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { ARIA_LABEL_TEXT, TOOLTIP_TEXT, editButtonStyle } from '../../constants';
import { useAllPanelGroupIds, useDashboardTabs, useLayoutModeActions } from '../../context';
import { pluralize } from '../../utils';

/**
 * Edit mode button switching between the grid and tabs layouts. Removing the tabs asks for confirmation.
 */
export function LayoutModeSwitch(): ReactElement {
  const { tabs } = useDashboardTabs();
  const panelGroupIds = useAllPanelGroupIds();
  const { convertToTabs, convertToGrid } = useLayoutModeActions();
  const [isConfirmOpen, setConfirmOpen] = useState(false);

  if (tabs === undefined) {
    return (
      <InfoTooltip description={TOOLTIP_TEXT.enableTabs}>
        <Button
          startIcon={<TabsIcon />}
          onClick={convertToTabs}
          aria-label={ARIA_LABEL_TEXT.enableTabs}
          sx={editButtonStyle}
        >
          Use Tabs
        </Button>
      </InfoTooltip>
    );
  }

  return (
    <>
      <InfoTooltip description={TOOLTIP_TEXT.removeTabs}>
        <Button
          startIcon={<TabRemoveIcon />}
          onClick={() => setConfirmOpen(true)}
          aria-label={ARIA_LABEL_TEXT.removeTabs}
          sx={editButtonStyle}
        >
          Remove Tabs
        </Button>
      </InfoTooltip>
      <Dialog open={isConfirmOpen} onClose={() => setConfirmOpen(false)}>
        <Dialog.Header>Remove the tabs?</Dialog.Header>
        <Dialog.Content dividers sx={{ width: '500px' }}>
          The {pluralize(tabs.length, 'tab')} will be removed and their names lost. All the{' '}
          {pluralize(panelGroupIds.length, 'panel group')} are kept, one after the other in the order of the tabs.
        </Dialog.Content>
        <Dialog.Actions>
          <Button
            variant="contained"
            aria-label={ARIA_LABEL_TEXT.confirmRemoveTabs}
            onClick={() => {
              convertToGrid();
              setConfirmOpen(false);
            }}
          >
            Remove tabs
          </Button>
          <Button variant="outlined" color="secondary" onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
        </Dialog.Actions>
      </Dialog>
    </>
  );
}

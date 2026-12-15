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

import { Button, IconButton, Stack, TextField } from '@mui/material';
import { Dialog, InfoTooltip } from '@perses-dev/components';
import ArrowLeftIcon from 'mdi-material-ui/ArrowLeft';
import ArrowRightIcon from 'mdi-material-ui/ArrowRight';
import DeleteIcon from 'mdi-material-ui/DeleteOutline';
import PencilIcon from 'mdi-material-ui/PencilOutline';
import AddIcon from 'mdi-material-ui/Plus';
import type { FormEvent, ReactElement } from 'react';
import { useState } from 'react';

import { ARIA_LABEL_TEXT, TOOLTIP_TEXT } from '../../constants';
import { useTabEditorActions } from '../../context';
import type { DashboardTabDefinition } from '../../model';
import { getTabLabel, pluralize } from '../../utils';

export interface TabEditorProps {
  tabs: DashboardTabDefinition[];
  activeTab: DashboardTabDefinition;
}

type OpenDialog = 'add' | 'rename' | 'delete' | undefined;

/**
 * Edit mode controls: add a tab, and rename, move or delete the active tab.
 */
export function TabEditor({ tabs, activeTab }: TabEditorProps): ReactElement {
  const { addTab, renameTab, moveTab, deleteTab } = useTabEditorActions();
  const [openDialog, setOpenDialog] = useState<OpenDialog>(undefined);
  const index = tabs.findIndex((tab) => tab.id === activeTab.id);
  const close = (): void => setOpenDialog(undefined);

  return (
    <Stack direction="row" alignItems="center" sx={{ marginLeft: 'auto', paddingLeft: 1 }}>
      <InfoTooltip description={TOOLTIP_TEXT.addTab}>
        <IconButton size="small" aria-label={ARIA_LABEL_TEXT.addTab} onClick={() => setOpenDialog('add')}>
          <AddIcon fontSize="inherit" />
        </IconButton>
      </InfoTooltip>
      <InfoTooltip description={TOOLTIP_TEXT.renameTab}>
        <IconButton size="small" aria-label={ARIA_LABEL_TEXT.renameTab} onClick={() => setOpenDialog('rename')}>
          <PencilIcon fontSize="inherit" />
        </IconButton>
      </InfoTooltip>
      <InfoTooltip description={TOOLTIP_TEXT.moveTabLeft}>
        <span>
          <IconButton
            size="small"
            aria-label={ARIA_LABEL_TEXT.moveTabLeft}
            disabled={index <= 0}
            onClick={() => moveTab(activeTab.id, -1)}
          >
            <ArrowLeftIcon fontSize="inherit" />
          </IconButton>
        </span>
      </InfoTooltip>
      <InfoTooltip description={TOOLTIP_TEXT.moveTabRight}>
        <span>
          <IconButton
            size="small"
            aria-label={ARIA_LABEL_TEXT.moveTabRight}
            disabled={index >= tabs.length - 1}
            onClick={() => moveTab(activeTab.id, 1)}
          >
            <ArrowRightIcon fontSize="inherit" />
          </IconButton>
        </span>
      </InfoTooltip>
      <InfoTooltip description={tabs.length > 1 ? TOOLTIP_TEXT.deleteTab : TOOLTIP_TEXT.deleteLastTab}>
        <span>
          <IconButton
            size="small"
            aria-label={ARIA_LABEL_TEXT.deleteTab}
            disabled={tabs.length <= 1}
            onClick={() => setOpenDialog('delete')}
          >
            <DeleteIcon fontSize="inherit" />
          </IconButton>
        </span>
      </InfoTooltip>

      {(openDialog === 'add' || openDialog === 'rename') && (
        <TabLabelDialog
          title={openDialog === 'add' ? 'Add Tab' : 'Rename Tab'}
          initialLabel={openDialog === 'rename' ? getTabLabel(activeTab) : ''}
          onSave={(label) => {
            if (openDialog === 'add') {
              addTab(label);
            } else {
              renameTab(activeTab.id, label);
            }
            close();
          }}
          onCancel={close}
        />
      )}

      <Dialog open={openDialog === 'delete'} onClose={close}>
        <Dialog.Header>Delete Tab</Dialog.Header>
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            deleteTab(activeTab.id);
            close();
          }}
        >
          <Dialog.Content dividers sx={{ width: '500px' }}>
            Are you sure you want to delete the tab {getTabLabel(activeTab)}? This will delete its{' '}
            {pluralize(activeTab.panelGroupOrder.length, 'panel group')} and all the panels within them.
          </Dialog.Content>
          <Dialog.Actions>
            <Button variant="contained" type="submit">
              Delete
            </Button>
            <Button variant="outlined" color="secondary" onClick={close}>
              Cancel
            </Button>
          </Dialog.Actions>
        </form>
      </Dialog>
    </Stack>
  );
}

interface TabLabelDialogProps {
  title: string;
  initialLabel: string;
  onSave: (label: string) => void;
  onCancel: () => void;
}

function TabLabelDialog({ title, initialLabel, onSave, onCancel }: TabLabelDialogProps): ReactElement {
  const [label, setLabel] = useState(initialLabel);
  const trimmed = label.trim();
  return (
    <Dialog open onClose={onCancel}>
      <Dialog.Header>{title}</Dialog.Header>
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (trimmed) {
            onSave(trimmed);
          }
        }}
      >
        <Dialog.Content dividers sx={{ width: '500px' }}>
          <TextField
            fullWidth
            required
            label="Tab label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button variant="contained" type="submit" disabled={!trimmed}>
            Save
          </Button>
          <Button variant="outlined" color="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </Dialog.Actions>
      </form>
    </Dialog>
  );
}

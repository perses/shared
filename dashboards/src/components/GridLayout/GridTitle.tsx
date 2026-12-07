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

import { Box, IconButton, Menu, MenuItem, Stack, Typography } from '@mui/material';
import { InfoTooltip } from '@perses-dev/components';
import type { PanelGroupId } from '@perses-dev/plugin-system';
import { useReplaceVariablesInString } from '@perses-dev/plugin-system';
import ArrowDownIcon from 'mdi-material-ui/ArrowDown';
import ArrowUpIcon from 'mdi-material-ui/ArrowUp';
import AddPanelIcon from 'mdi-material-ui/ChartBoxPlusOutline';
import ExpandedIcon from 'mdi-material-ui/ChevronDown';
import CollapsedIcon from 'mdi-material-ui/ChevronRight';
import DeleteIcon from 'mdi-material-ui/DeleteOutline';
import EyeOffIcon from 'mdi-material-ui/EyeOffOutline';
import EyeIcon from 'mdi-material-ui/EyeOutline';
import PencilIcon from 'mdi-material-ui/PencilOutline';
import MoveToTabIcon from 'mdi-material-ui/TabPlus';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { ARIA_LABEL_TEXT, TOOLTIP_TEXT } from '../../constants';
import { usePanelGroupActions, useEditMode, useDeletePanelGroupDialog, usePanelGroupTabActions } from '../../context';
import type { VisibilityNotice } from '../../utils';

export interface GridTitleProps {
  panelGroupId: PanelGroupId;
  title: string;
  /** Number of panels in the group, shown next to the title when the group is collapsed. */
  panelCount?: number;
  collapse?: {
    isOpen: boolean;
    onToggleOpen: () => void;
  };
  /** Set in edit mode when the group has a visibility rule. */
  visibilityNotice?: VisibilityNotice;
}

function VisibilityMark({ notice }: { notice: VisibilityNotice }): ReactElement {
  const Icon = notice.hidden ? EyeOffIcon : EyeIcon;
  return (
    <InfoTooltip description={notice.description}>
      <IconButton
        size="small"
        aria-label={notice.hidden ? 'Group hidden for the current selection' : 'Group shown for the current selection'}
        onClick={(event) => event.stopPropagation()}
        sx={{ ml: 0.5, color: notice.hidden ? 'warning.main' : 'text.secondary' }}
      >
        <Icon fontSize="small" />
      </IconButton>
    </InfoTooltip>
  );
}

/**
 * Renders the title for a Grid section, optionally also supporting expanding
 * and collapsing
 */
export function GridTitle(props: GridTitleProps): ReactElement {
  const { panelGroupId, title: rawTitle, panelCount, collapse, visibilityNotice } = props;

  const title = useReplaceVariablesInString(rawTitle) as string;

  const { openAddPanel, openEditPanelGroup, moveUp, moveDown } = usePanelGroupActions(panelGroupId);
  const { openDeletePanelGroupDialog } = useDeletePanelGroupDialog();
  const { isEditMode } = useEditMode();
  const { targetTabs, moveToTab } = usePanelGroupTabActions(panelGroupId);
  const [moveToTabAnchor, setMoveToTabAnchor] = useState<HTMLElement | null>(null);

  const showCount = collapse !== undefined && !collapse.isOpen && panelCount !== undefined && panelCount > 0;

  const text = (
    <>
      {title !== '' && <Typography variant="h2">{title}</Typography>}
      {showCount && (
        <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
          ({panelCount} {panelCount === 1 ? 'panel' : 'panels'})
        </Typography>
      )}
    </>
  );

  return (
    <Box
      onClick={collapse?.onToggleOpen}
      sx={{
        display: 'flex',
        justifyContent: 'start',
        alignItems: 'center',
        cursor: collapse ? 'pointer' : 'auto',
        backgroundColor: ({ palette }) => palette.background.paper,
      }}
      data-testid="panel-group-header"
    >
      {collapse ? (
        <>
          <IconButton sx={{ marginRight: 1 }} aria-label={`${collapse.isOpen ? 'collapse' : 'expand'} group ${title}`}>
            {collapse.isOpen ? <ExpandedIcon /> : <CollapsedIcon />}
          </IconButton>
          {text}
          {visibilityNotice && <VisibilityMark notice={visibilityNotice} />}
          {isEditMode && (
            <Stack direction="row" marginLeft="auto">
              <InfoTooltip description={TOOLTIP_TEXT.addPanelToGroup}>
                <IconButton
                  aria-label={ARIA_LABEL_TEXT.addPanelToGroup(title)}
                  onClick={(e) => {
                    // Don't trigger expand/collapse
                    e.stopPropagation();
                    openAddPanel();
                  }}
                >
                  <AddPanelIcon />
                </IconButton>
              </InfoTooltip>
              <InfoTooltip description={TOOLTIP_TEXT.editGroup}>
                <IconButton
                  aria-label={ARIA_LABEL_TEXT.editGroup(title)}
                  onClick={(e) => {
                    // Don't trigger expand/collapse
                    e.stopPropagation();
                    openEditPanelGroup();
                  }}
                >
                  <PencilIcon />
                </IconButton>
              </InfoTooltip>
              <InfoTooltip description={TOOLTIP_TEXT.deleteGroup}>
                <IconButton
                  aria-label={ARIA_LABEL_TEXT.deleteGroup(title)}
                  onClick={(e) => {
                    // Don't trigger expand/collapse
                    e.stopPropagation();
                    openDeletePanelGroupDialog(panelGroupId);
                  }}
                >
                  <DeleteIcon />
                </IconButton>
              </InfoTooltip>
              {targetTabs.length > 0 && (
                <>
                  <InfoTooltip description={TOOLTIP_TEXT.moveGroupToTab}>
                    <IconButton
                      aria-label={ARIA_LABEL_TEXT.moveGroupToTab(title)}
                      aria-haspopup="menu"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMoveToTabAnchor(e.currentTarget);
                      }}
                    >
                      <MoveToTabIcon />
                    </IconButton>
                  </InfoTooltip>
                  <Menu
                    anchorEl={moveToTabAnchor}
                    open={moveToTabAnchor !== null}
                    onClose={() => setMoveToTabAnchor(null)}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {targetTabs.map((tab) => (
                      <MenuItem
                        key={tab.id}
                        onClick={() => {
                          setMoveToTabAnchor(null);
                          moveToTab(tab.id);
                        }}
                      >
                        {tab.label}
                      </MenuItem>
                    ))}
                  </Menu>
                </>
              )}
              <InfoTooltip description={TOOLTIP_TEXT.moveGroupDown}>
                <IconButton
                  aria-label={ARIA_LABEL_TEXT.moveGroupDown(title)}
                  disabled={moveDown === undefined}
                  onClick={(e) => {
                    // Don't trigger expand/collapse
                    e.stopPropagation();
                    moveDown?.();
                  }}
                >
                  <ArrowDownIcon />
                </IconButton>
              </InfoTooltip>
              <InfoTooltip description={TOOLTIP_TEXT.moveGroupUp}>
                <IconButton
                  aria-label={ARIA_LABEL_TEXT.moveGroupUp(title)}
                  disabled={moveUp === undefined}
                  onClick={(e) => {
                    // Don't trigger expand/collapse
                    e.stopPropagation();
                    moveUp?.();
                  }}
                >
                  <ArrowUpIcon />
                </IconButton>
              </InfoTooltip>
            </Stack>
          )}
        </>
      ) : (
        // If we don't need expand/collapse, just render the title text
        <>
          {text}
          {visibilityNotice && <VisibilityMark notice={visibilityNotice} />}
        </>
      )}
    </Box>
  );
}

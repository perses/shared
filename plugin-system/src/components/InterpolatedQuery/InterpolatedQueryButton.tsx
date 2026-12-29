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

import type { IconButtonProps } from '@mui/material';
import { IconButton, Tooltip } from '@mui/material';
import { VariableBox as VariableBoxIcon } from 'mdi-material-ui';
import type { ReactElement } from 'react';

export const INTERPOLATED_QUERY_SHOW_LABEL = 'Show interpolated query';
export const INTERPOLATED_QUERY_HIDE_LABEL = 'Hide interpolated query';

export interface InterpolatedQueryButtonProps extends Omit<IconButtonProps, 'onClick' | 'children'> {
  /**
   * Whether the interpolated query is currently displayed.
   */
  open: boolean;
  onClick: () => void;
}

/**
 * Toggle button to show the query with its variables replaced by their current values.
 * Meant to be placed next to a query editor, together with {@link InterpolatedQueryView}.
 */
export function InterpolatedQueryButton({ open, onClick, ...props }: InterpolatedQueryButtonProps): ReactElement {
  const label = open ? INTERPOLATED_QUERY_HIDE_LABEL : INTERPOLATED_QUERY_SHOW_LABEL;
  return (
    <Tooltip title={label}>
      <IconButton
        aria-label={label}
        aria-pressed={open}
        onClick={onClick}
        size="small"
        color={open ? 'primary' : 'default'}
        {...props}
      >
        <VariableBoxIcon sx={{ fontSize: '18px' }} />
      </IconButton>
    </Tooltip>
  );
}

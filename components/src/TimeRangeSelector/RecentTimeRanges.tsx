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

import { List, ListItem, ListItemButton, ListItemText, Stack, Typography } from '@mui/material';
import type { TimeRangeValue } from '@perses-dev/spec';
import type { ReactElement } from 'react';
import { memo, useId } from 'react';

import { serializeTimeRange, toTimeRangeInputs } from './utils';

export interface RecentTimeRangesProps {
  recentTimeRanges: TimeRangeValue[];
  timeZone: string;
  onSelect: (value: TimeRangeValue) => void;
}

// Memoized: typing in the From / To fields re-renders the panel without changing these props.
export const RecentTimeRanges = memo(function RecentTimeRanges({
  recentTimeRanges,
  timeZone,
  onSelect,
}: RecentTimeRangesProps): ReactElement {
  const titleId = useId();
  return (
    <Stack gap={1} sx={{ p: 2 }}>
      <Typography id={titleId} variant="subtitle2">
        Last searches
      </Typography>
      {recentTimeRanges.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          There are no previous searches so far.
        </Typography>
      ) : (
        <List dense disablePadding aria-labelledby={titleId}>
          {recentTimeRanges.map((value) => {
            const { from, to } = toTimeRangeInputs(value, timeZone);
            // Keyed by the exact instants: two ranges can look the same, e.g. when the clocks go back.
            const key = serializeTimeRange(value);
            return (
              <ListItem key={`${key.from}|${key.to}`} disablePadding>
                <ListItemButton onClick={() => onSelect(value)} sx={{ padding: 0 }}>
                  <ListItemText primary={`${from} to ${to}`} slotProps={{ primary: { fontFamily: 'monospace' } }} />
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
      )}
    </Stack>
  );
});

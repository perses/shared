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

import {
  Box,
  Button,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type { DurationString, RelativeTimeRange, TimeRangeValue } from '@perses-dev/spec';
import { isDurationString, isRelativeTimeRange } from '@perses-dev/spec';
import CloseIcon from 'mdi-material-ui/Close';
import DeleteOutlineIcon from 'mdi-material-ui/DeleteOutline';
import MagnifyIcon from 'mdi-material-ui/Magnify';
import PlusIcon from 'mdi-material-ui/Plus';
import type { FormEvent, KeyboardEvent, ReactElement } from 'react';
import { memo, useState } from 'react';

import type { TimeOption } from '../model';
import { buildRelativeTimeOption } from '../model';
import type { CustomDurations } from './storage';
import { getDurationMs, getRelativeRangeKey, isRollingRange, parseDurationInput } from './utils';

export interface QuickTimeRangesProps extends CustomDurations {
  value: TimeRangeValue;
  timeOptions: TimeOption[];
  /**
   * When false, only the configured time options are listed: the search and the custom "Last ..." ranges are hidden.
   */
  allowCustomRanges: boolean;
  onSelect: (value: RelativeTimeRange) => void;
  onClose: () => void;
}

interface QuickTimeOption extends TimeOption {
  isCustom: boolean;
}

const POSITIVE_INTEGER_REGEX = /^\d+$/;

const DURATION_UNITS = [
  { value: 's', label: 'seconds' },
  { value: 'm', label: 'minutes' },
  { value: 'h', label: 'hours' },
  { value: 'd', label: 'days' },
  { value: 'w', label: 'weeks' },
  { value: 'y', label: 'years' },
];

/**
 * Insert the user's custom durations among the configured options, ordered by duration.
 * A saved custom duration stays removable even when it is also listed in the options, e.g. because it is the current
 * time range.
 */
function buildQuickTimeOptions(timeOptions: TimeOption[], customDurations: DurationString[]): QuickTimeOption[] {
  const options: QuickTimeOption[] = [];
  for (const option of timeOptions) {
    const key = getRelativeRangeKey(option.value);
    if (!options.some((item) => getRelativeRangeKey(item.value) === key)) {
      const isCustom = option.value.end === undefined && customDurations.includes(option.value.pastDuration);
      options.push({ ...option, isCustom });
    }
  }
  for (const duration of customDurations) {
    if (options.some((item) => isRollingRange(item.value, duration))) continue;
    const durationMs = getDurationMs(duration);
    const index = options.findIndex((item) => getDurationMs(item.value.pastDuration) > durationMs);
    options.splice(index === -1 ? options.length : index, 0, { ...buildRelativeTimeOption(duration), isCustom: true });
  }
  return options;
}

function filterQuickTimeOptions(options: QuickTimeOption[], search: string): QuickTimeOption[] {
  const query = search.trim().toLowerCase();
  if (query === '') {
    return options;
  }
  const filtered = options.filter(
    (option) => option.display.toLowerCase().includes(query) || option.value.pastDuration.includes(query),
  );
  const typedDuration = parseDurationInput(query);
  if (typedDuration && !filtered.some((option) => isRollingRange(option.value, typedDuration))) {
    filtered.unshift({ ...buildRelativeTimeOption(typedDuration), isCustom: false });
  }
  return filtered;
}

/**
 * Searchable list of relative time ranges. Users can add their own "Last ..." ranges, saved in the local storage.
 */
// Memoized: typing in the From / To fields re-renders the panel without changing these props.
export const QuickTimeRanges = memo(function QuickTimeRanges({
  value,
  timeOptions,
  allowCustomRanges,
  customDurations,
  addCustomDuration,
  removeCustomDuration,
  onSelect,
  onClose,
}: QuickTimeRangesProps): ReactElement {
  const [search, setSearch] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState('m');

  const options = filterQuickTimeOptions(
    buildQuickTimeOptions(timeOptions, allowCustomRanges ? customDurations : []),
    search,
  );
  const selectedKey = isRelativeTimeRange(value) ? getRelativeRangeKey(value) : undefined;
  const customDuration =
    POSITIVE_INTEGER_REGEX.test(amount) && Number(amount) > 0 ? `${Number(amount)}${unit}` : undefined;

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    const query = search.trim();
    if (event.key !== 'Enter' || query === '') return;
    event.preventDefault();
    // A typed duration wins over the first match: searching `5m` must not apply `15m`.
    const typedDuration = parseDurationInput(query);
    const selected = typedDuration ? { pastDuration: typedDuration } : options[0]?.value;
    if (selected) {
      onSelect(selected);
    }
  };

  const handleCreate = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (customDuration && isDurationString(customDuration)) {
      addCustomDuration(customDuration);
      setIsCreating(false);
      setAmount('');
    }
  };

  return (
    <Stack sx={{ flex: 1, minHeight: 0 }}>
      {allowCustomRanges && (
        <Stack direction="row" alignItems="center" gap={1} sx={{ p: 1.5 }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Search or type e.g. 2m, 5 sec"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={handleSearchKeyDown}
            slotProps={{
              htmlInput: { 'aria-label': 'Search or type a relative time range' },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <MagnifyIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />
          <IconButton size="small" aria-label="Close" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
      )}
      <List
        dense
        aria-label="Relative time ranges"
        sx={{
          // Fills the fixed height column next to the custom range form, sized by its items otherwise.
          flex: allowCustomRanges ? '1 1 0' : '0 1 auto',
          minHeight: 0,
          overflowY: 'auto',
        }}
      >
        {options.map((option) => (
          <ListItem
            key={getRelativeRangeKey(option.value)}
            disablePadding
            secondaryAction={
              option.isCustom && (
                <IconButton
                  size="small"
                  edge="end"
                  aria-label={`Remove ${option.display}`}
                  onClick={() => removeCustomDuration(option.value.pastDuration)}
                >
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              )
            }
          >
            <ListItemButton
              selected={getRelativeRangeKey(option.value) === selectedKey}
              aria-current={getRelativeRangeKey(option.value) === selectedKey ? 'true' : undefined}
              onClick={() => onSelect(option.value)}
            >
              <ListItemText primary={option.display} slotProps={{ primary: { variant: 'body1' } }} />
            </ListItemButton>
          </ListItem>
        ))}
        {options.length === 0 && (
          <ListItem>
            <ListItemText secondary="No matching time range" />
          </ListItem>
        )}
      </List>
      {allowCustomRanges && <Divider />}
      {allowCustomRanges && (
        <Box sx={{ p: 1 }}>
          {isCreating ? (
            <Stack component="form" direction="row" alignItems="center" gap={1} onSubmit={handleCreate} noValidate>
              <Typography>Last</Typography>
              <TextField
                size="small"
                type="number"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                slotProps={{ htmlInput: { min: 1, 'aria-label': 'Amount' } }}
                sx={{ width: 80 }}
              />
              <TextField
                select
                size="small"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
                slotProps={{ select: { native: true }, htmlInput: { 'aria-label': 'Unit' } }}
              >
                {DURATION_UNITS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </TextField>
              <Button type="submit" variant="contained" disabled={!customDuration}>
                Save
              </Button>
              <IconButton size="small" aria-label="Cancel custom time range" onClick={() => setIsCreating(false)}>
                <CloseIcon fontSize="small" />
              </IconButton>
            </Stack>
          ) : (
            <Button size="small" startIcon={<PlusIcon />} sx={{ height: 37 }} onClick={() => setIsCreating(true)}>
              Create a custom &quot;Last…&quot; range
            </Button>
          )}
        </Box>
      )}
    </Stack>
  );
});

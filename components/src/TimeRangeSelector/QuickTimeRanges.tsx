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
  Alert,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type { DurationString, TimeRangeValue } from '@perses-dev/spec';
import { isDurationString, isRelativeTimeRange, toAbsoluteTimeRange } from '@perses-dev/spec';
import Delete from 'mdi-material-ui/Delete';
import type { ReactElement } from 'react';
import { useState } from 'react';

import type { TimeOption } from '../model';
import { buildRelativeTimeOption } from '../model';

const STORAGE_KEY = 'perses.timeRangeSelector.quickSelections';

function isPositiveDuration(value: unknown): value is DurationString {
  if (typeof value !== 'string' || !isDurationString(value)) return false;
  const range = toAbsoluteTimeRange({ pastDuration: value });
  return Number.isFinite(+range.start) && range.start < range.end;
}

function readSavedRanges(): { durations: DurationString[]; error?: string } {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === null) return { durations: [] };
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed) || !parsed.every(isPositiveDuration)) {
      throw new Error('Invalid saved quick selections');
    }
    return { durations: [...new Set(parsed)] };
  } catch (error) {
    console.error('Unable to load saved quick selections', error);
    return { durations: [], error: 'Unable to load saved quick selections.' };
  }
}

export function QuickTimeRanges({
  value,
  timeOptions,
  onChange,
}: {
  value: TimeRangeValue;
  timeOptions: TimeOption[];
  onChange: (range: TimeRangeValue) => void;
}): ReactElement {
  const [saved, setSaved] = useState(readSavedRanges);
  const [adding, setAdding] = useState(false);
  const [duration, setDuration] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string>();
  const options = [
    ...timeOptions,
    ...saved.durations
      .filter((item) => !timeOptions.some((option) => option.value.pastDuration === item))
      .map(buildRelativeTimeOption),
  ];

  return (
    <Stack spacing={1}>
      <TextField
        label="Search quick selections"
        size="small"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <Typography variant="overline">Quick selections</Typography>
      <List aria-label="Quick selections" sx={{ maxHeight: 320, overflowY: 'auto' }}>
        {options
          .filter((option) =>
            `${option.display} ${option.value.pastDuration}`.toLowerCase().includes(search.toLowerCase()),
          )
          .map((option) => (
            <ListItem
              key={option.value.pastDuration}
              disablePadding
              secondaryAction={
                saved.durations.includes(option.value.pastDuration) ? (
                  <IconButton
                    edge="end"
                    aria-label={`Delete ${option.display} quick selection`}
                    onClick={() => {
                      const durations = saved.durations.filter((item) => item !== option.value.pastDuration);
                      try {
                        if (durations.length === 0) {
                          window.localStorage.removeItem(STORAGE_KEY);
                        } else {
                          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(durations));
                        }
                      } catch (storageError) {
                        console.error('Unable to delete quick selection', storageError);
                        setError('Unable to delete quick selection. Check your browser storage settings.');
                        return;
                      }
                      setSaved({ durations });
                      setError(undefined);
                    }}
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                ) : undefined
              }
            >
              <ListItemButton
                selected={isRelativeTimeRange(value) && value.pastDuration === option.value.pastDuration}
                onClick={() => onChange(option.value)}
              >
                <ListItemText primary={option.display} />
              </ListItemButton>
            </ListItem>
          ))}
      </List>
      {(error ?? saved.error) && <Alert severity="error">{error ?? saved.error}</Alert>}
      {adding ? (
        <Stack
          component="form"
          spacing={1}
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = duration.trim();
            if (!isPositiveDuration(trimmed)) {
              setError('Enter a positive duration such as 30m, 6h, or 2d.');
              return;
            }
            if (options.some((option) => option.value.pastDuration === trimmed)) {
              setError('This quick selection already exists.');
              return;
            }
            const durations = [...saved.durations, trimmed];
            try {
              window.localStorage.setItem(STORAGE_KEY, JSON.stringify(durations));
            } catch (storageError) {
              console.error('Unable to save quick selection', storageError);
              setError('Unable to save quick selection. Check your browser storage settings.');
              return;
            }
            setSaved({ durations });
            setError(undefined);
            setDuration('');
            setAdding(false);
          }}
        >
          <TextField
            label="Duration"
            placeholder="e.g. 6h"
            size="small"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
          />
          <Stack direction="row" spacing={1}>
            <Button type="submit">Save quick selection</Button>
            <Button
              onClick={() => {
                setAdding(false);
                setError(undefined);
              }}
            >
              Cancel
            </Button>
          </Stack>
        </Stack>
      ) : (
        <Button onClick={() => setAdding(true)}>Add quick selection</Button>
      )}
    </Stack>
  );
}

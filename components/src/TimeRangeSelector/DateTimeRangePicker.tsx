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

import { TZDate } from '@date-fns/tz';
import { Alert, Box, Divider, Stack, Typography, Button } from '@mui/material';
import { DateCalendar, DateTimeField, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFnsV3';
import type { AbsoluteTimeRange } from '@perses-dev/spec';
import { isValid } from 'date-fns';
import type { ReactElement, ReactNode } from 'react';
import { useState } from 'react';

import { ErrorAlert } from '../ErrorAlert';
import { ErrorBoundary } from '../ErrorBoundary';
import { DATE_TIME_FORMAT, formatTimeRange } from './utils';

export interface AbsoluteTimeFormProps {
  initialTimeRange: AbsoluteTimeRange;
  onChange: (timeRange: AbsoluteTimeRange) => void;
  onCancel: () => void;
  timeZone: string;
  /** Content shown in place of the calendar until a date field is focused. */
  quickSelection?: ReactNode;
  /** Recently applied custom ranges, newest first. */
  recentRanges?: AbsoluteTimeRange[];
}

const EMPTY_RANGES: AbsoluteTimeRange[] = [];

/**
 * Editable absolute range fields with a date-only calendar.
 * Calendar selections use the start or end of the day in the selected timezone.
 * @param initialTimeRange initial time range to pre-select.
 * @param onChange event received when start and end has been selected (click on apply)
 * @param onCancel event received when user click on cancel
 * @constructor
 */
export const DateTimeRangePicker = ({
  initialTimeRange,
  onChange,
  onCancel,
  timeZone,
  quickSelection,
  recentRanges = EMPTY_RANGES,
}: AbsoluteTimeFormProps): ReactElement => {
  const stdTimeZone = ['local', 'browser'].includes(timeZone.toLowerCase())
    ? new Intl.DateTimeFormat().resolvedOptions().timeZone
    : timeZone;
  const [timeRange, setTimeRange] = useState<AbsoluteTimeRange>(initialTimeRange);
  const [activeField, setActiveField] = useState<keyof AbsoluteTimeRange | null>(null);
  let error: string | undefined;
  if (!isValid(timeRange.start) || !isValid(timeRange.end)) {
    error = 'Enter a valid start and end time.';
  } else if (timeRange.start >= timeRange.end) {
    error = 'End time must be after start time.';
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Stack direction={{ xs: 'column', sm: 'row' }} divider={<Divider orientation="vertical" flexItem />}>
        <Stack spacing={2} sx={{ p: 2, width: { sm: 320 } }}>
          <Typography variant="subtitle1">Time range</Typography>
          {(['start', 'end'] as const).map((field) => (
            <ErrorBoundary key={field} FallbackComponent={ErrorAlert}>
              <DateTimeField
                data-testid={`${field}_time_input`}
                timezone={stdTimeZone}
                label={field === 'start' ? 'Start Time' : 'End Time'}
                value={new TZDate(timeRange[field], stdTimeZone)}
                onFocus={() => setActiveField(field)}
                onClick={() => setActiveField(field)}
                onChange={(date: Date | null) =>
                  setTimeRange((previous) => ({ ...previous, [field]: date ?? new Date(NaN) }))
                }
                format={DATE_TIME_FORMAT}
              />
            </ErrorBoundary>
          ))}
          {error && <Alert severity="error">{error}</Alert>}
          <Stack direction="row" gap={1}>
            <Button variant="contained" disabled={Boolean(error)} onClick={() => onChange(timeRange)}>
              Apply
            </Button>
            <Button variant="outlined" onClick={onCancel}>
              Cancel
            </Button>
          </Stack>
          <Divider />
          <Typography variant="subtitle2">Last searches</Typography>
          {recentRanges.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              There are no previous searches so far.
            </Typography>
          ) : (
            recentRanges.map((range) => (
              <Button key={`${+range.start}-${+range.end}`} onClick={() => onChange(range)}>
                {formatTimeRange(range, timeZone)}
              </Button>
            ))
          )}
        </Stack>
        <Box sx={{ p: 2, width: { sm: 352 }, minWidth: 0 }}>
          {activeField ? (
            <Stack spacing={1}>
              <Typography variant="subtitle1">
                {activeField === 'start' ? 'Select start date' : 'Select end date'}
              </Typography>
              <DateCalendar
                timezone={stdTimeZone}
                value={isValid(timeRange[activeField]) ? new TZDate(timeRange[activeField], stdTimeZone) : null}
                onChange={(date: Date | null, selectionState) => {
                  if (selectionState !== 'finish' || !date || !isValid(date)) return;
                  const boundary = new TZDate(date, stdTimeZone);
                  boundary.setHours(
                    activeField === 'start' ? 0 : 23,
                    activeField === 'start' ? 0 : 59,
                    activeField === 'start' ? 0 : 59,
                    0,
                  );
                  setTimeRange((previous) => ({ ...previous, [activeField]: new Date(boundary) }));
                  setActiveField(null);
                }}
              />
              <Button onClick={() => setActiveField(null)}>Quick selections</Button>
            </Stack>
          ) : (
            (quickSelection ?? <Typography color="text.secondary">Select a field to choose a date.</Typography>)
          )}
        </Box>
      </Stack>
    </LocalizationProvider>
  );
};

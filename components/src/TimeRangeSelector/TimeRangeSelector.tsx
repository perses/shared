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

import { Box, Button, Divider, Popover, TextField, Stack, Typography } from '@mui/material';
import type { TimeRangeValue, AbsoluteTimeRange } from '@perses-dev/spec';
import { isRelativeTimeRange, toAbsoluteTimeRange } from '@perses-dev/spec';
import Calendar from 'mdi-material-ui/Calendar';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { useTimeZone } from '../context';
import type { TimeOption } from '../model';
import type { TimeZoneOption } from '../model/timeZoneOption';
import { getTimeZoneOptions } from '../model/timeZoneOption';
import { SettingsAutocomplete } from '../SettingsAutocomplete';
import { getGMTOffset } from '../utils/format';
import { DateTimeRangePicker } from './DateTimeRangePicker';
import { QuickTimeRanges } from './QuickTimeRanges';
import { formatTimeRange } from './utils';

interface TimeRangeSelectorProps {
  /**
   * The current value of the time range.
   */
  value: TimeRangeValue;
  /**
   * Relative shortcuts displayed on the right of the popover.
   */
  timeOptions: TimeOption[];
  /**
   * The callback to call when the time range changes.
   */
  onChange: (value: TimeRangeValue) => void;
  /**
   * Custom line height for the trigger.
   */
  height?: string;
  /**
   * Whether to show custom time range fields.
   * Defaults to true.
   */
  showCustomTimeRange?: boolean;
  /** Optional explicit timezone and change handler to enable changing tz from the selector */
  timeZone?: string;
  timeZoneOptions?: TimeZoneOption[];
  onTimeZoneChange?: (timeZone: TimeZoneOption) => void;
}

/**
 * Date & time selection component to customize what data renders on dashboard.
 * This includes relative shortcuts and the ability to pick absolute start and end times.
 * @param props
 * @constructor
 */
export function TimeRangeSelector({
  value,
  timeOptions,
  onChange,
  height,
  showCustomTimeRange = true,
  timeZone: timeZoneProp,
  timeZoneOptions,
  onTimeZoneChange,
}: TimeRangeSelectorProps): ReactElement {
  const { timeZone: ctxTimeZone } = useTimeZone();
  const timeZone = timeZoneProp ?? ctxTimeZone;

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [recentRanges, setRecentRanges] = useState<AbsoluteTimeRange[]>([]);
  const tzOptions = timeZoneOptions ?? getTimeZoneOptions();
  const tzOffset = getGMTOffset(timeZone);
  const localOffset = getGMTOffset('local');
  const tzAutocompleteOptions = tzOptions.map((o) => ({ id: o.value, label: o.display }));
  const tzAutocompleteValue = tzAutocompleteOptions.find((option) => option.id === timeZone);
  const displayValue =
    timeOptions.find((opt) => formatTimeRange(opt.value, timeZone) === formatTimeRange(value, timeZone))?.display ??
    formatTimeRange(value, timeZone);

  const selectRange = (range: TimeRangeValue): void => {
    if (!isRelativeTimeRange(range)) {
      setRecentRanges((previous) => [
        range,
        ...previous.filter((item) => +item.start !== +range.start || +item.end !== +range.end).slice(0, 4),
      ]);
    }
    onChange(range);
    setAnchorEl(null);
  };
  const quickSelection = <QuickTimeRanges value={value} timeOptions={timeOptions} onChange={selectRange} />;

  return (
    <>
      <Button
        variant="outlined"
        endIcon={<Calendar />}
        aria-label={`Select time range. Currently set to ${displayValue}`}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchorEl)}
        onClick={(event) => setAnchorEl(event.currentTarget)}
        sx={height ? { lineHeight: height, py: 0 } : undefined}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <span>{displayValue}</span>
          {tzOffset !== localOffset && (
            <Typography variant="caption" color="text.secondary">
              {tzOffset}
            </Typography>
          )}
        </Stack>
      </Button>
      <Popover
        anchorEl={anchorEl}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        slotProps={{ paper: { role: 'dialog', 'aria-label': 'Select time range' } }}
      >
        <Box>
          {showCustomTimeRange ? (
            <DateTimeRangePicker
              initialTimeRange={isRelativeTimeRange(value) ? toAbsoluteTimeRange(value) : value}
              onChange={selectRange}
              onCancel={() => setAnchorEl(null)}
              timeZone={timeZone}
              quickSelection={quickSelection}
              recentRanges={recentRanges}
            />
          ) : (
            <Box sx={{ p: 2, width: 320 }}>{quickSelection}</Box>
          )}
          <Divider />
          <Box sx={{ p: 2 }}>
            {onTimeZoneChange ? (
              <SettingsAutocomplete
                options={tzAutocompleteOptions}
                value={tzAutocompleteValue}
                onChange={(_event, option) => {
                  const selected = tzOptions.find((item) => item.value === option?.id);
                  if (selected) onTimeZoneChange(selected);
                }}
                disableClearable
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Timezone"
                    size="small"
                    inputProps={{ ...params.inputProps, 'aria-label': 'Timezone' }}
                  />
                )}
              />
            ) : (
              <Typography variant="body2">
                Timezone: {tzOptions.find((option) => option.value === timeZone)?.display ?? timeZone}
              </Typography>
            )}
          </Box>
        </Box>
      </Popover>
    </>
  );
}

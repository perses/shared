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

import { Box, Popover, Select, Stack } from '@mui/material';
import type { AbsoluteTimeRange, TimeRangeValue } from '@perses-dev/spec';
import { isRelativeTimeRange } from '@perses-dev/spec';
import Calendar from 'mdi-material-ui/Calendar';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { useTimeZone } from '../context';
import type { TimeOption } from '../model';
import type { TimeZoneOption } from '../model/timeZoneOption';
import { getGMTOffset } from '../utils/format';
import { TimeRangePanel } from './TimeRangePanel';
import { formatTimeRange, getEffectiveTimeZone, getRelativeRangeKey } from './utils';

interface TimeRangeSelectorProps {
  /**
   * The current value of the time range.
   */
  value: TimeRangeValue;
  /**
   * The list of relative time options displayed as quick ranges.
   * Users can add their own "Last ..." ranges, which are saved in the browser local storage.
   */
  timeOptions: TimeOption[];
  /**
   * The callback to call when the time range changes.
   */
  onChange: (value: TimeRangeValue) => void;
  /**
   * Custom line height for the select component.
   */
  height?: string;
  /**
   * Whether to show the "From" / "To" fields used to enter a custom time range, and the last searches.
   * Defaults to true.
   */
  showCustomTimeRange?: boolean;
  /** Optional explicit timezone and change handler to enable changing tz from the selector */
  timeZone?: string;
  timeZoneOptions?: TimeZoneOption[];
  onTimeZoneChange?: (timeZone: TimeZoneOption) => void;
  /**
   * The absolute time range currently displayed, i.e. `value` resolved at the last refresh.
   * When provided, the "From" / "To" fields preview these dates while they hold the current value, instead of
   * resolving `now` again with the current time.
   */
  absoluteTimeRange?: AbsoluteTimeRange;
}

/**
 * Date & time selection component to customize what data renders on dashboard.
 * The popover contains "From" / "To" fields (absolute dates or `now-<duration>` expressions, with a calendar to pick
 * days), the last searches, searchable relative quick ranges and the time zone settings.
 * Last searches, custom quick ranges and the first day of the week are saved in the browser local storage.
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
  absoluteTimeRange,
}: TimeRangeSelectorProps): ReactElement {
  const { timeZone: ctxTimeZone } = useTimeZone();
  const timeZone = timeZoneProp ?? ctxTimeZone;

  const [anchorEl, setAnchorEl] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  // Each opening gets a fresh panel: reopening during the closing animation would otherwise keep the previous fields.
  const [openCount, setOpenCount] = useState(0);
  // Dates are formatted in the browser time zone when the setting is not a known time zone.
  const effectiveTimeZone = getEffectiveTimeZone(timeZone);
  const tzOffset = getGMTOffset(effectiveTimeZone);
  const localOffset = getGMTOffset('local');
  // Options are relative ranges: the same duration with another end is another range.
  const valueKey = isRelativeTimeRange(value) ? getRelativeRangeKey(value) : undefined;
  const displayValue =
    timeOptions.find((opt) => getRelativeRangeKey(opt.value) === valueKey)?.display ??
    formatTimeRange(value, effectiveTimeZone);

  return (
    <>
      <Box ref={setAnchorEl}>
        <Select
          // The options are rendered in a custom popover instead of the Select menu.
          open={false}
          onOpen={() => {
            setOpen(true);
            setOpenCount((count) => count + 1);
          }}
          value=""
          displayEmpty
          IconComponent={Calendar}
          renderValue={() => (
            <Stack direction="row" alignItems="center" spacing={1}>
              <span>{displayValue}</span>
              {tzOffset !== localOffset && (
                <Box sx={{ typography: 'caption', color: 'text.secondary' }}>· {tzOffset}</Box>
              )}
            </Stack>
          )}
          inputProps={{ 'aria-label': `Select time range. Currently set to ${displayValue}` }}
          SelectDisplayProps={{ 'aria-expanded': open, 'aria-haspopup': 'dialog' }}
          sx={{
            '.MuiSelect-icon': { marginTop: '1px', transform: 'none' },
            '.MuiSelect-select.MuiSelect-outlined.MuiInputBase-input': { paddingRight: '36px' },
            '.MuiSelect-select': height ? { lineHeight: height, paddingY: 0 } : {},
          }}
        />
      </Box>
      <Popover
        open={open}
        anchorEl={anchorEl}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        onClose={() => setOpen(false)}
        slotProps={{ paper: { role: 'dialog', 'aria-label': 'Time range' } }}
      >
        <TimeRangePanel
          key={openCount}
          value={value}
          absoluteTimeRange={absoluteTimeRange}
          timeOptions={timeOptions}
          timeZone={timeZone}
          timeZoneOptions={timeZoneOptions}
          showCustomTimeRange={showCustomTimeRange}
          onChange={(next) => {
            onChange(next);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
          onTimeZoneChange={onTimeZoneChange}
        />
      </Popover>
    </>
  );
}

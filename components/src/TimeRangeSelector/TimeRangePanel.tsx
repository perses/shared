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

import { Box, Divider, Stack } from '@mui/material';
import type { AbsoluteTimeRange, TimeRangeValue } from '@perses-dev/spec';
import { isRelativeTimeRange } from '@perses-dev/spec';
import type { ReactElement } from 'react';
import { useCallback, useMemo, useState } from 'react';

import type { TimeOption } from '../model';
import type { TimeZoneOption } from '../model/timeZoneOption';
import { QuickTimeRanges } from './QuickTimeRanges';
import { RecentTimeRanges } from './RecentTimeRanges';
import { useCustomDurations, useRecentTimeRanges, useWeekStartsOn } from './storage';
import { TimeRangeCalendar } from './TimeRangeCalendar';
import { TimeRangeForm } from './TimeRangeForm';
import { TimeZoneSettings } from './TimeZoneSettings';
import type { TimeRangeField, TimeRangeInputs } from './utils';
import { convertTimeRangeInputs, getEffectiveTimeZone, isRollingRange, toTimeRangeInputs } from './utils';

export interface TimeRangePanelProps {
  value: TimeRangeValue;
  absoluteTimeRange?: AbsoluteTimeRange;
  timeOptions: TimeOption[];
  timeZone: string;
  timeZoneOptions?: TimeZoneOption[];
  showCustomTimeRange: boolean;
  onChange: (value: TimeRangeValue) => void;
  onClose: () => void;
  onTimeZoneChange?: (timeZone: TimeZoneOption) => void;
}

// Fits a last search ("yyyy-MM-dd HH:mm:ss to yyyy-MM-dd HH:mm:ss") on a single line.
const FORM_COLUMN_WIDTH = 340;
// Fits the 320px wide calendar and its padding.
const QUICK_RANGES_COLUMN_WIDTH = 360;
// Constant height so the popover does not resize when switching between the quick ranges and the calendar: fits the
// calendar and about 8 quick ranges, the quick ranges list scrolls beyond that.
const QUICK_RANGES_COLUMN_MIN_HEIGHT = 435;

/**
 * Content of the time range selector popover: custom range form and recent searches on the left, quick ranges (or a
 * calendar while picking a date) on the right, time zone settings at the bottom.
 */
export function TimeRangePanel({
  value,
  absoluteTimeRange,
  timeOptions,
  timeZone: timeZoneSetting,
  timeZoneOptions,
  showCustomTimeRange,
  onChange,
  onClose,
  onTimeZoneChange,
}: TimeRangePanelProps): ReactElement {
  const timeZone = getEffectiveTimeZone(timeZoneSetting);
  const [inputs, setInputs] = useState<TimeRangeInputs>(() => toTimeRangeInputs(value, timeZone));
  const [inputsTimeZone, setInputsTimeZone] = useState(timeZone);
  // The fields are read in the `timeZone` prop: convert them when it actually changes (accepted by the parent or changed
  // from outside the popover) so they keep pointing to the same instants.
  if (inputsTimeZone !== timeZone) {
    setInputsTimeZone(timeZone);
    setInputs((prev) => convertTimeRangeInputs(prev, inputsTimeZone, timeZone));
  }
  // What the dashboard displays, to preview the fields while they still hold the current value.
  const displayed = useMemo(
    () => (absoluteTimeRange ? { inputs: toTimeRangeInputs(value, timeZone), range: absoluteTimeRange } : undefined),
    [absoluteTimeRange, timeZone, value],
  );
  const [calendarField, setCalendarField] = useState<TimeRangeField>();
  const { recentTimeRanges, addRecentTimeRange } = useRecentTimeRanges();
  const customDurations = useCustomDurations();
  const [weekStartsOn, setWeekStartsOn] = useWeekStartsOn();

  const savedDurations = customDurations.customDurations;
  // Stable, as it is passed to the memoized RecentTimeRanges.
  const handleApply = useCallback(
    (next: TimeRangeValue): void => {
      // Rolling ranges already listed in the quick ranges are one click away, logging them would flood the last
      // searches. A range with the same duration but another end is a different range, so it is still logged.
      const isQuickRange =
        isRelativeTimeRange(next) &&
        next.end === undefined &&
        (savedDurations.includes(next.pastDuration) ||
          timeOptions.some((option) => isRollingRange(option.value, next.pastDuration)));
      if (!isQuickRange) {
        addRecentTimeRange(next);
      }
      onChange(next);
    },
    [addRecentTimeRange, onChange, savedDurations, timeOptions],
  );

  const handleReset = (): void => {
    setInputs(toTimeRangeInputs(value, timeZone));
    setCalendarField(undefined);
  };

  const handleCalendarSelect = (field: TimeRangeField, day: string): void => {
    setInputs((prev) => ({ ...prev, [field]: `${day} ${field === 'from' ? '00:00:00' : '23:59:59'}` }));
    setCalendarField(field === 'from' ? 'to' : undefined);
  };

  return (
    // Stacked below `md`: as wide as the quick ranges column, within the screen.
    <Box sx={{ width: { xs: QUICK_RANGES_COLUMN_WIDTH, md: 'auto' }, maxWidth: '100%' }}>
      {/* Side by side from `md`: both columns need 701px, more than the 600px where `sm` starts. */}
      <Stack direction={{ xs: 'column', md: 'row' }}>
        {showCustomTimeRange && (
          <>
            <Stack divider={<Divider />} sx={{ width: { xs: '100%', md: FORM_COLUMN_WIDTH }, flexShrink: 0 }}>
              <TimeRangeForm
                inputs={inputs}
                timeZone={timeZone}
                displayed={displayed}
                calendarField={calendarField}
                onInputsChange={setInputs}
                onCalendarFieldChange={setCalendarField}
                onApply={handleApply}
                onReset={handleReset}
              />
              <RecentTimeRanges recentTimeRanges={recentTimeRanges} timeZone={timeZone} onSelect={handleApply} />
            </Stack>
            <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', md: 'block' } }} />
            <Divider sx={{ display: { md: 'none' } }} />
          </>
        )}
        <Stack
          sx={{
            width: { xs: '100%', md: QUICK_RANGES_COLUMN_WIDTH },
            minHeight: showCustomTimeRange ? QUICK_RANGES_COLUMN_MIN_HEIGHT : undefined,
            flexShrink: 0,
          }}
        >
          {calendarField ? (
            <TimeRangeCalendar
              field={calendarField}
              inputs={inputs}
              timeZone={timeZone}
              weekStartsOn={weekStartsOn}
              onSelect={handleCalendarSelect}
              onClose={() => setCalendarField(undefined)}
            />
          ) : (
            <QuickTimeRanges
              value={value}
              timeOptions={timeOptions}
              allowCustomRanges={showCustomTimeRange}
              {...customDurations}
              onSelect={onChange}
              onClose={onClose}
            />
          )}
        </Stack>
      </Stack>
      <Divider />
      <TimeZoneSettings
        timeZone={timeZoneSetting}
        timeZoneOptions={timeZoneOptions}
        onTimeZoneChange={onTimeZoneChange}
        weekStartsOn={weekStartsOn}
        onWeekStartsOnChange={setWeekStartsOn}
      />
    </Box>
  );
}

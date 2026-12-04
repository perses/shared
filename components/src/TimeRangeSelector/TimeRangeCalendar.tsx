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

import { IconButton, Stack, Typography } from '@mui/material';
import { DateCalendar, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFnsV3';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';
import CloseIcon from 'mdi-material-ui/Close';
import type { ReactElement } from 'react';
import { useMemo, useState } from 'react';

import type { WeekStartsOn } from './storage';
import type { TimeRangeField, TimeRangeInputs } from './utils';
import { DATE_FORMAT, parseTimeExpression, resolveTimeExpression, toCalendarDay } from './utils';

export interface TimeRangeCalendarProps {
  field: TimeRangeField;
  inputs: TimeRangeInputs;
  timeZone: string;
  weekStartsOn: WeekStartsOn;
  /**
   * Called with the selected day, formatted with {@link DATE_FORMAT}.
   */
  onSelect: (field: TimeRangeField, day: string) => void;
  onClose: () => void;
}

function formatDayOfWeek(date: Date): string {
  return format(date, 'EEEEEE');
}

/**
 * Calendar used to pick the day of the "From" or "To" field. Times are not selected here.
 */
export function TimeRangeCalendar({
  field,
  inputs,
  timeZone,
  weekStartsOn,
  onSelect,
  onClose,
}: TimeRangeCalendarProps): ReactElement {
  const [now] = useState(() => new Date());
  const locale = useMemo(() => ({ ...enUS, options: { ...enUS.options, weekStartsOn } }), [weekStartsOn]);

  const getDay = (text: string): Date | undefined => {
    const expression = parseTimeExpression(text, timeZone);
    return expression ? toCalendarDay(resolveTimeExpression(expression, now), timeZone) : undefined;
  };
  const today = toCalendarDay(now, timeZone);
  const selectedDay = getDay(inputs[field]);
  const startDay = field === 'to' ? getDay(inputs.from) : undefined;

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={locale}>
      <Stack sx={{ p: 1.5 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="body2" color="text.secondary">
            {field === 'from' ? 'Select start date' : 'Select end date'}
          </Typography>
          <IconButton size="small" aria-label="Close calendar" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
        <DateCalendar
          // Remount to show the month of the edited field when switching from start to end.
          key={field}
          views={['day']}
          value={selectedDay ?? null}
          referenceDate={selectedDay ?? today}
          maxDate={today}
          minDate={startDay}
          dayOfWeekFormatter={formatDayOfWeek}
          onChange={(day: Date | null) => {
            if (day) {
              onSelect(field, format(day, DATE_FORMAT));
            }
          }}
        />
      </Stack>
    </LocalizationProvider>
  );
}

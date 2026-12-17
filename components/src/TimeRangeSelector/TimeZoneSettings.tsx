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

import { IconButton, Stack, TextField, Typography } from '@mui/material';
import PencilIcon from 'mdi-material-ui/Pencil';
import type { ReactElement } from 'react';
import { useId, useMemo, useState } from 'react';

import type { TimeZoneOption } from '../model/timeZoneOption';
import { getTimeZoneOptions } from '../model/timeZoneOption';
import { SettingsAutocomplete } from '../SettingsAutocomplete';
import { getGMTOffset } from '../utils/format';
import type { WeekStartsOn } from './storage';
import { formatGMTOffset, isKnownTimeZone, resolveTimeZoneName } from './utils';

export interface TimeZoneSettingsProps {
  timeZone: string;
  /**
   * Defaults to all the time zones supported by the browser.
   */
  timeZoneOptions?: TimeZoneOption[];
  onTimeZoneChange?: (timeZone: TimeZoneOption) => void;
  weekStartsOn: WeekStartsOn;
  onWeekStartsOnChange: (weekStartsOn: WeekStartsOn) => void;
}

const WEEK_START_OPTIONS: Array<{ value: WeekStartsOn; label: string }> = [
  { value: 1, label: 'Monday' },
  { value: 0, label: 'Sunday' },
  { value: 6, label: 'Saturday' },
];

export function TimeZoneSettings({
  timeZone,
  timeZoneOptions,
  onTimeZoneChange,
  weekStartsOn,
  onWeekStartsOnChange,
}: TimeZoneSettingsProps): ReactElement {
  const settingsId = useId();
  const timeZoneInputId = useId();
  const [isExpanded, setIsExpanded] = useState(false);
  // The browser supports hundreds of time zones, build the list once instead of on every keystroke in the form.
  const options = useMemo(() => timeZoneOptions ?? getTimeZoneOptions(), [timeZoneOptions]);
  const autocompleteOptions = useMemo(
    () =>
      options.map((option) => ({
        id: option.value,
        // Show which time zone "Local" stands for.
        label: option.value === 'local' ? `${option.display} (${resolveTimeZoneName('local')})` : option.display,
      })),
    [options],
  );
  const autocompleteValue = autocompleteOptions.find((option) => option.id === timeZone);
  const timeZoneLabel = autocompleteValue?.label ?? timeZone;

  return (
    <Stack gap={1.5} sx={{ px: 2, py: 1 }}>
      <Stack direction="row" alignItems="center" gap={0.5}>
        <Typography variant="body2">
          Timezone: {timeZoneLabel}
          {isKnownTimeZone(timeZone) && (
            <Typography component="span" variant="body2" color="text.secondary">
              {` (${formatGMTOffset(getGMTOffset(timeZone))})`}
            </Typography>
          )}
        </Typography>
        <IconButton
          size="small"
          aria-label="Edit time zone settings"
          aria-expanded={isExpanded}
          aria-controls={isExpanded ? settingsId : undefined}
          color={isExpanded ? 'primary' : 'default'}
          onClick={() => setIsExpanded((expanded) => !expanded)}
        >
          <PencilIcon fontSize="small" />
        </IconButton>
      </Stack>
      {isExpanded && (
        <Stack id={settingsId} direction="row" gap={2} sx={{ pb: 1 }}>
          <SettingsAutocomplete
            id={timeZoneInputId}
            options={autocompleteOptions}
            value={autocompleteValue}
            disabled={!onTimeZoneChange}
            disableClearable
            onChange={(_event, option) => {
              const selected = options.find((item) => item.value === option.id);
              if (selected) {
                onTimeZoneChange?.(selected);
              }
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Time zone"
                size="small"
                // SettingsAutocomplete sets the input id from the `id` prop, the label must target the same id.
                slotProps={{ inputLabel: { ...params.InputLabelProps, htmlFor: timeZoneInputId } }}
              />
            )}
            sx={{ flex: 1 }}
          />
          <TextField
            select
            size="small"
            label="Week starts on"
            value={weekStartsOn}
            onChange={(event) => {
              const selected = WEEK_START_OPTIONS.find((option) => String(option.value) === event.target.value);
              if (selected) {
                onWeekStartsOnChange(selected.value);
              }
            }}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            sx={{ flex: 1 }}
          >
            {WEEK_START_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </TextField>
        </Stack>
      )}
    </Stack>
  );
}

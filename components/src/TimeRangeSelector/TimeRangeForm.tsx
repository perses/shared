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

import { Button, FormLabel, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography } from '@mui/material';
import type { AbsoluteTimeRange, TimeRangeValue } from '@perses-dev/spec';
import { isValid } from 'date-fns';
import CalendarIcon from 'mdi-material-ui/Calendar';
import ContentCopyIcon from 'mdi-material-ui/ContentCopy';
import ContentPasteIcon from 'mdi-material-ui/ContentPaste';
import type { FormEvent, ReactElement } from 'react';
import { useEffect, useId, useState } from 'react';

import { formatWithTimeZone } from '../utils';
import type { ParsedTimeRangeInputs, TimeRangeField, TimeRangeInputs } from './utils';
import {
  DATE_TIME_FORMAT,
  formatClipboardTimeRange,
  parseClipboardTimeRange,
  parseTimeRangeExpressions,
  resolveTimeRangeExpressions,
  resolveTimeExpression,
  toTimeRangeInputs,
} from './utils';

export interface TimeRangeFormProps {
  inputs: TimeRangeInputs;
  timeZone: string;
  /**
   * Fields of the current time range and the dates currently displayed for it.
   */
  displayed?: { inputs: TimeRangeInputs; range: AbsoluteTimeRange };
  calendarField?: TimeRangeField;
  onInputsChange: (inputs: TimeRangeInputs) => void;
  onCalendarFieldChange: (field: TimeRangeField | undefined) => void;
  onApply: (value: TimeRangeValue) => void;
  onReset: () => void;
}

interface ClipboardStatus {
  severity: 'error' | 'success';
  message: string;
}

const FIELD_LABELS: Record<TimeRangeField, string> = { from: 'From', to: 'To' };
const CLOCK_INTERVAL_MS = 1000;

/**
 * "From" and "To" fields accepting absolute dates or `now` / `now-<duration>` expressions.
 */
export function TimeRangeForm({
  inputs,
  timeZone,
  displayed,
  calendarField,
  onInputsChange,
  onCalendarFieldChange,
  onApply,
  onReset,
}: TimeRangeFormProps): ReactElement {
  const idPrefix = useId();
  // Current time used to validate `now` expressions and preview edited ones, kept up to date while the popover is open.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), CLOCK_INTERVAL_MS);
    return (): void => window.clearInterval(interval);
  }, []);
  const [clipboardStatus, setClipboardStatus] = useState<ClipboardStatus>();
  // Each field is parsed once per render, then resolved with `now` for the preview or the current time when used.
  const expressions = parseTimeRangeExpressions(inputs, timeZone);
  const parsed = resolveTimeRangeExpressions(expressions, now);

  // Resolve with the current time, and display it so an error found here is shown on the fields.
  const resolveNow = (): ParsedTimeRangeInputs => {
    const current = new Date();
    setNow(current);
    return resolveTimeRangeExpressions(expressions, current);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const { value } = resolveNow();
    if (value) {
      onApply(value);
    }
  };

  const handleCopy = async (): Promise<void> => {
    // Resolved like on Apply, so the copied range is not as old as the popover.
    const { value } = resolveNow();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(formatClipboardTimeRange(value));
      setClipboardStatus({ severity: 'success', message: 'Time range copied to clipboard' });
    } catch {
      setClipboardStatus({ severity: 'error', message: 'Unable to copy to the clipboard' });
    }
  };

  const handlePaste = async (): Promise<void> => {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      setClipboardStatus({ severity: 'error', message: 'Unable to read the clipboard, check the browser permissions' });
      return;
    }
    const value = parseClipboardTimeRange(text);
    if (!value) {
      setClipboardStatus({
        severity: 'error',
        message: 'The clipboard does not contain a valid time range, expected "<ISO date> - <ISO date>"',
      });
      return;
    }
    onInputsChange(toTimeRangeInputs(value, timeZone));
    setClipboardStatus(undefined);
  };

  const renderField = (field: TimeRangeField, error?: string): ReactElement => {
    const id = `${idPrefix}-${field}`;
    const expression = expressions[field];
    // A field still holding the current value previews the date currently displayed, otherwise the date it would have
    // if applied now.
    const displayedDate =
      displayed && inputs[field].trim() === displayed.inputs[field]
        ? displayed.range[field === 'from' ? 'start' : 'end']
        : undefined;
    const resolved =
      expression && expression.kind !== 'absolute'
        ? (displayedDate ?? resolveTimeExpression(expression, now))
        : undefined;
    const preview =
      resolved && isValid(resolved) ? formatWithTimeZone(resolved, DATE_TIME_FORMAT, timeZone) : undefined;
    const isCalendarOpen = calendarField === field;
    const calendarLabel = field === 'from' ? 'Choose start date' : 'Choose end date';
    return (
      <Stack gap={0.5}>
        <Stack direction="row" alignItems="baseline" gap={1}>
          <FormLabel htmlFor={id}>{FIELD_LABELS[field]}</FormLabel>
          {preview && (
            <Typography variant="caption" color="text.secondary">
              ≈ {preview}
            </Typography>
          )}
        </Stack>
        <TextField
          id={id}
          size="small"
          fullWidth
          value={inputs[field]}
          error={error !== undefined}
          helperText={error}
          onChange={(event) => onInputsChange({ ...inputs, [field]: event.target.value })}
          onClick={() => onCalendarFieldChange(field)}
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    edge="end"
                    aria-label={calendarLabel}
                    aria-pressed={isCalendarOpen}
                    color={isCalendarOpen ? 'primary' : 'default'}
                    onClick={(event) => {
                      event.stopPropagation();
                      onCalendarFieldChange(isCalendarOpen ? undefined : field);
                    }}
                  >
                    <CalendarIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
      </Stack>
    );
  };

  return (
    <Stack component="form" gap={2} sx={{ p: 2 }} onSubmit={handleSubmit} noValidate>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography variant="subtitle2">Time range</Typography>
        <Stack direction="row" gap={0.5}>
          <Tooltip title="Copy time range">
            <span>
              <IconButton size="small" aria-label="Copy time range" disabled={!parsed.value} onClick={handleCopy}>
                <ContentCopyIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Paste time range">
            <IconButton size="small" aria-label="Paste time range" onClick={handlePaste}>
              <ContentPasteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>
      {renderField('from', parsed.fromError)}
      {renderField('to', parsed.toError)}
      {clipboardStatus && (
        <Typography
          variant="caption"
          color={clipboardStatus.severity === 'error' ? 'error' : 'text.secondary'}
          role={clipboardStatus.severity === 'error' ? 'alert' : 'status'}
        >
          {clipboardStatus.message}
        </Typography>
      )}
      <Stack direction="row" justifyContent="flex-end" gap={1}>
        <Button type="submit" variant="contained" disabled={!parsed.value}>
          Apply
        </Button>
        <Button variant="outlined" onClick={onReset}>
          Reset
        </Button>
      </Stack>
    </Stack>
  );
}

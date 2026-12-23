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

import type { DurationString, TimeRangeValue } from '@perses-dev/spec';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { TimeOption } from '../model';
import { CUSTOM_DURATIONS_STORAGE_KEY, RECENT_TIME_RANGES_STORAGE_KEY } from './storage';
import { TimeRangeSelector } from './TimeRangeSelector';

const TIME_OPTIONS: TimeOption[] = [
  { value: { pastDuration: '5m' as DurationString }, display: 'Last 5 minutes' },
  { value: { pastDuration: '1h' as DurationString }, display: 'Last 1 hour' },
];

const ONE_HOUR: TimeRangeValue = { pastDuration: '1h' as DurationString };

function renderTimeRangeSelector(value: TimeRangeValue, onChange = vi.fn()): void {
  render(<TimeRangeSelector value={value} timeOptions={TIME_OPTIONS} onChange={onChange} timeZone="UTC" />);
}

function openTimeRangeSelector(): void {
  userEvent.click(screen.getByRole('combobox', { name: /Select time range/ }));
}

// The dialog role is gone as soon as the popover starts closing; wait until it is removed, so the next opening does not
// reuse the closing popover.
async function waitForPopoverRemoved(): Promise<void> {
  await waitFor(() => expect(document.querySelector('.MuiPopover-root')).toBeNull());
}

async function applyFromFields(from: string, to: string): Promise<void> {
  openTimeRangeSelector();
  typeInField('From', from);
  typeInField('To', to);
  userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitForPopoverRemoved();
}

function typeInField(label: string, text: string): void {
  const field = screen.getByLabelText(label);
  userEvent.clear(field);
  // Paste rather than type: each key press re-renders the popover, which is too slow on CI for tests filling many dates.
  userEvent.paste(field, text);
}

describe('TimeRangeSelector', () => {
  it('should name the combobox after the selected time option', () => {
    renderTimeRangeSelector({ pastDuration: '1h' as DurationString });
    expect(
      screen.getByRole('combobox', { name: 'Select time range. Currently set to Last 1 hour' }),
    ).toBeInTheDocument();
  });

  it('should name the combobox after the absolute time range', () => {
    renderTimeRangeSelector({
      start: new Date('2026-03-09T09:00:00Z'),
      end: new Date('2026-03-09T10:00:00Z'),
    });
    expect(
      screen.getByRole('combobox', {
        name: 'Select time range. Currently set to 2026-03-09 09:00:00 - 2026-03-09 10:00:00',
      }),
    ).toBeInTheDocument();
  });

  describe('popover', () => {
    beforeEach(() => {
      window.localStorage.clear();
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it('should show the current range in the fields and apply a quick range', () => {
      const onChange = vi.fn();
      renderTimeRangeSelector(ONE_HOUR, onChange);
      openTimeRangeSelector();

      expect(screen.getByLabelText('From')).toHaveValue('now-1h');
      expect(screen.getByLabelText('To')).toHaveValue('now');
      expect(screen.getByRole('button', { name: 'Last 1 hour' })).toHaveAttribute('aria-current', 'true');

      userEvent.click(screen.getByRole('button', { name: 'Last 5 minutes' }));
      expect(onChange).toHaveBeenCalledWith({ pastDuration: '5m' });
    });

    it('should apply a custom range and list it in the last searches', async () => {
      const onChange = vi.fn();
      renderTimeRangeSelector(ONE_HOUR, onChange);
      openTimeRangeSelector();
      expect(screen.getByText('There are no previous searches so far.')).toBeInTheDocument();

      typeInField('From', '2026-03-09 09:00:00');
      typeInField('To', '2026-03-09 10:00:00');
      userEvent.click(screen.getByRole('button', { name: 'Apply' }));

      const expected = { start: new Date('2026-03-09T09:00:00Z'), end: new Date('2026-03-09T10:00:00Z') };
      expect(onChange).toHaveBeenCalledWith(expected);
      await waitForPopoverRemoved();

      openTimeRangeSelector();
      userEvent.click(screen.getByRole('button', { name: '2026-03-09 09:00:00 to 2026-03-09 10:00:00' }));
      expect(onChange).toHaveBeenLastCalledWith(expected);
    });

    it('should not list relative ranges available in the quick ranges in the last searches', async () => {
      renderTimeRangeSelector({ start: new Date('2026-03-09T09:00:00Z'), end: new Date('2026-03-09T10:00:00Z') });

      // "Last 1 hour" is a quick range. Other ranges are logged, see the tests applying a custom range.
      await applyFromFields('now-1h', 'now');

      openTimeRangeSelector();
      expect(screen.getByText('There are no previous searches so far.')).toBeInTheDocument();
    });

    it('should move a last search picked again to the top', async () => {
      // Most recent first. Deduplication is covered by the storage tests.
      window.localStorage.setItem(
        RECENT_TIME_RANGES_STORAGE_KEY,
        JSON.stringify([
          { from: '2026-03-01T00:00:00.000Z', to: '2026-03-02T00:00:00.000Z' },
          { from: '2026-03-03T00:00:00.000Z', to: '2026-03-04T00:00:00.000Z' },
        ]),
      );
      renderTimeRangeSelector(ONE_HOUR);

      openTimeRangeSelector();
      userEvent.click(screen.getByRole('button', { name: '2026-03-03 00:00:00 to 2026-03-04 00:00:00' }));
      await waitForPopoverRemoved();

      openTimeRangeSelector();
      const lastSearches = within(screen.getByRole('list', { name: 'Last searches' }));
      expect(lastSearches.getAllByRole('button').map((item) => item.textContent)).toEqual([
        '2026-03-03 00:00:00 to 2026-03-04 00:00:00',
        '2026-03-01 00:00:00 to 2026-03-02 00:00:00',
      ]);
    });

    it('should only list the configured time options when custom time ranges are disabled', () => {
      window.localStorage.setItem(CUSTOM_DURATIONS_STORAGE_KEY, JSON.stringify(['45s']));
      render(
        <TimeRangeSelector
          value={ONE_HOUR}
          timeOptions={TIME_OPTIONS}
          onChange={vi.fn()}
          timeZone="UTC"
          showCustomTimeRange={false}
        />,
      );
      openTimeRangeSelector();

      const quickRanges = within(screen.getByRole('list', { name: 'Relative time ranges' }));
      expect(quickRanges.getAllByRole('button').map((item) => item.textContent)).toEqual([
        'Last 5 minutes',
        'Last 1 hour',
      ]);
      expect(screen.queryByLabelText('From')).not.toBeInTheDocument();
      expect(screen.queryByRole('textbox', { name: /Search/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Create a custom/ })).not.toBeInTheDocument();
    });

    it('should convert the typed dates only when the time zone prop changes', () => {
      const props = { value: ONE_HOUR, timeOptions: TIME_OPTIONS, onChange: vi.fn() };
      const { rerender } = render(<TimeRangeSelector {...props} timeZone="UTC" onTimeZoneChange={vi.fn()} />);
      openTimeRangeSelector();
      typeInField('From', '2026-03-09 10:00:00');

      // The parent does not accept the new time zone: the fields keep their meaning.
      userEvent.click(screen.getByRole('button', { name: 'Edit time zone settings' }));
      userEvent.type(screen.getByRole('combobox', { name: 'Time zone' }), 'Europe/Paris');
      userEvent.click(screen.getByRole('option', { name: 'Europe/Paris' }));
      expect(screen.getByLabelText('From')).toHaveValue('2026-03-09 10:00:00');

      // The time zone changes, e.g. from outside the popover.
      rerender(<TimeRangeSelector {...props} timeZone="Europe/Paris" onTimeZoneChange={vi.fn()} />);
      expect(screen.getByLabelText('From')).toHaveValue('2026-03-09 11:00:00');
    });

    it('should show the local time zone name and the UTC offset', () => {
      vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
        ...new Intl.DateTimeFormat().resolvedOptions(),
        timeZone: 'Asia/Kolkata',
      });
      render(<TimeRangeSelector value={ONE_HOUR} timeOptions={TIME_OPTIONS} onChange={vi.fn()} timeZone="local" />);
      openTimeRangeSelector();

      expect(screen.getByText(/^Timezone:/)).toHaveTextContent('Timezone: Local (Asia/Kolkata) (+5:30)');
    });

    it('should apply the typed duration on Enter rather than the first match', () => {
      const onChange = vi.fn();
      const timeOptions: TimeOption[] = [
        { value: { pastDuration: '15m' as DurationString }, display: 'Last 15 minutes' },
        { value: { pastDuration: '5m' as DurationString }, display: 'Last 5 minutes' },
      ];
      render(<TimeRangeSelector value={ONE_HOUR} timeOptions={timeOptions} onChange={onChange} timeZone="UTC" />);
      openTimeRangeSelector();
      const search = screen.getByRole('textbox', { name: 'Search or type a relative time range' });

      userEvent.type(search, '{enter}');
      expect(onChange).not.toHaveBeenCalled();

      userEvent.type(search, '5m{enter}');
      expect(onChange).toHaveBeenCalledWith({ pastDuration: '5m' });
    });

    it('should tell apart ranges with the same duration but another end', async () => {
      const timeOptions: TimeOption[] = [
        {
          value: { pastDuration: '1h' as DurationString, end: new Date('2026-03-08T12:00:00Z') },
          display: 'Noon hour',
        },
      ];
      render(<TimeRangeSelector value={ONE_HOUR} timeOptions={timeOptions} onChange={vi.fn()} timeZone="UTC" />);
      expect(screen.getByRole('combobox', { name: /Select time range/ })).not.toHaveAccessibleName(/Noon hour/);

      // Only a fixed end preset exists, so the rolling "Last 1 hour" is not one click away and is logged.
      await applyFromFields('now-1h', 'now');
      openTimeRangeSelector();
      expect(screen.getByRole('button', { name: 'Noon hour' })).not.toHaveAttribute('aria-current');
      expect(
        within(screen.getByRole('list', { name: 'Last searches' })).getByRole('button', { name: 'now-1h to now' }),
      ).toBeInTheDocument();
    });

    it('should keep a saved custom range removable when it is also a time option', () => {
      window.localStorage.setItem(CUSTOM_DURATIONS_STORAGE_KEY, JSON.stringify(['3h']));
      const timeOptions: TimeOption[] = [
        ...TIME_OPTIONS,
        { value: { pastDuration: '3h' as DurationString }, display: 'Last 3 hours' },
      ];
      render(<TimeRangeSelector value={ONE_HOUR} timeOptions={timeOptions} onChange={vi.fn()} timeZone="UTC" />);
      openTimeRangeSelector();

      expect(screen.getByRole('button', { name: 'Remove Last 3 hours' })).toBeInTheDocument();
    });

    it('should preview the displayed dates until the fields are edited', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-03-09T12:00:00Z'));
      render(
        <TimeRangeSelector
          value={ONE_HOUR}
          // Resolved at the last refresh, two hours ago.
          absoluteTimeRange={{ start: new Date('2026-03-09T09:00:00Z'), end: new Date('2026-03-09T10:00:00Z') }}
          timeOptions={TIME_OPTIONS}
          onChange={vi.fn()}
          timeZone="UTC"
        />,
      );
      openTimeRangeSelector();
      expect(screen.getByText('≈ 2026-03-09 09:00:00')).toBeInTheDocument();
      expect(screen.getByText('≈ 2026-03-09 10:00:00')).toBeInTheDocument();

      typeInField('From', 'now-30m');
      expect(screen.getByText('≈ 2026-03-09 11:30:00')).toBeInTheDocument();
      expect(screen.getByText('≈ 2026-03-09 10:00:00')).toBeInTheDocument();
    });

    it('should validate with the current time while the popover is open', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-03-09T12:00:00Z'));
      renderTimeRangeSelector(ONE_HOUR);
      openTimeRangeSelector();

      vi.setSystemTime(new Date('2026-03-09T12:10:00Z'));
      typeInField('From', '2026-03-09 12:05:00');
      typeInField('To', 'now');

      await waitFor(() => expect(screen.getByRole('button', { name: 'Apply' })).toBeEnabled(), { timeout: 3000 });
    });

    it('should open with an unknown time zone, using the browser time zone', () => {
      render(
        <TimeRangeSelector value={ONE_HOUR} timeOptions={TIME_OPTIONS} onChange={vi.fn()} timeZone="Europe/Pariss" />,
      );
      openTimeRangeSelector();

      expect(screen.getByLabelText('From')).toHaveValue('now-1h');
      expect(screen.getByText(/^Timezone:/)).toHaveTextContent(/^Timezone: Europe\/Pariss$/);
    });

    it('should report a date out of the supported range instead of crashing', () => {
      renderTimeRangeSelector(ONE_HOUR);
      openTimeRangeSelector();

      typeInField('From', 'now-1000000y');
      expect(screen.getByText('Date is out of range')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
    });

    it('should start from the current value when reopened while closing', () => {
      renderTimeRangeSelector(ONE_HOUR);
      openTimeRangeSelector();
      typeInField('From', '2026-03-09 10:00:00');
      expect(screen.getByText('Select start date')).toBeInTheDocument();

      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
      // Reopened during the closing animation.
      openTimeRangeSelector();

      expect(screen.getByLabelText('From')).toHaveValue('now-1h');
      expect(screen.queryByText('Select start date')).not.toBeInTheDocument();
    });

    it('should not apply an invalid range', () => {
      renderTimeRangeSelector(ONE_HOUR);
      openTimeRangeSelector();

      typeInField('From', 'yesterday');
      expect(screen.getByText(/Use yyyy-MM-dd HH:mm:ss or now-<duration>/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
    });

    it('should apply a duration typed in the search field', () => {
      const onChange = vi.fn();
      renderTimeRangeSelector(ONE_HOUR, onChange);
      openTimeRangeSelector();

      userEvent.type(screen.getByRole('textbox', { name: 'Search or type a relative time range' }), '5 sec{enter}');
      expect(onChange).toHaveBeenCalledWith({ pastDuration: '5s' });
    });

    it('should save and remove custom "Last" ranges', () => {
      renderTimeRangeSelector(ONE_HOUR);
      openTimeRangeSelector();

      userEvent.click(screen.getByRole('button', { name: /Create a custom/ }));
      userEvent.type(screen.getByRole('spinbutton', { name: 'Amount' }), '45');
      userEvent.selectOptions(screen.getByRole('combobox', { name: 'Unit' }), 'seconds');
      userEvent.click(screen.getByRole('button', { name: 'Save' }));

      expect(screen.getByRole('button', { name: 'Last 45 seconds' })).toBeInTheDocument();
      expect(JSON.parse(window.localStorage.getItem(CUSTOM_DURATIONS_STORAGE_KEY) ?? '')).toEqual(['45s']);

      userEvent.click(screen.getByRole('button', { name: 'Remove Last 45 seconds' }));
      expect(screen.queryByRole('button', { name: 'Last 45 seconds' })).not.toBeInTheDocument();
      expect(JSON.parse(window.localStorage.getItem(CUSTOM_DURATIONS_STORAGE_KEY) ?? '')).toEqual([]);
    });

    it('should pick the start and end days from the calendar', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-03-15T12:00:00Z'));
      renderTimeRangeSelector(ONE_HOUR);
      openTimeRangeSelector();

      userEvent.click(screen.getByLabelText('From'));
      expect(screen.getByText('Select start date')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Last 1 hour' })).not.toBeInTheDocument();
      userEvent.click(screen.getByRole('gridcell', { name: '10' }));
      expect(screen.getByLabelText('From')).toHaveValue('2026-03-10 00:00:00');

      expect(screen.getByText('Select end date')).toBeInTheDocument();
      // Future days can be picked too, e.g. to adjust a range ending tomorrow.
      userEvent.click(screen.getByRole('gridcell', { name: '20' }));
      expect(screen.getByLabelText('To')).toHaveValue('2026-03-20 23:59:59');
      expect(screen.getByRole('button', { name: 'Last 1 hour' })).toBeInTheDocument();
    });

    it('should change the year from the calendar header', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-03-15T12:00:00Z'));
      renderTimeRangeSelector(ONE_HOUR);
      openTimeRangeSelector();

      userEvent.click(screen.getByRole('button', { name: 'Choose start date' }));
      userEvent.click(screen.getByRole('button', { name: /switch to year view/ }));
      userEvent.click(screen.getByRole('radio', { name: '2024' }));
      expect(screen.getByLabelText('From')).toHaveValue('now-1h');

      // Wait for the month switching animation, both months are rendered while it runs.
      await waitFor(() => expect(screen.getAllByRole('gridcell', { name: '10' })).toHaveLength(1));
      userEvent.click(screen.getByRole('gridcell', { name: '10' }));
      expect(screen.getByLabelText('From')).toHaveValue('2024-03-10 00:00:00');
    });

    it('should start the calendar weeks on the configured day', () => {
      renderTimeRangeSelector(ONE_HOUR);
      openTimeRangeSelector();
      userEvent.click(screen.getByRole('button', { name: 'Choose start date' }));
      expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('Mo');

      userEvent.click(screen.getByRole('button', { name: 'Edit time zone settings' }));
      userEvent.click(screen.getByRole('combobox', { name: 'Week starts on' }));
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Saturday',
        'Sunday',
        'Monday',
      ]);
      userEvent.click(screen.getByRole('option', { name: 'Sunday' }));
      expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('Su');
    });

    it('should copy a range resolved when copying, not when the popover opened', () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-03-09T12:00:00Z'));
      renderTimeRangeSelector(ONE_HOUR);
      openTimeRangeSelector();
      typeInField('From', '2026-03-09 10:00:00');
      typeInField('To', 'now-30m');

      vi.setSystemTime(new Date('2026-03-09T12:10:00Z'));
      userEvent.click(screen.getByRole('button', { name: 'Copy time range' }));

      expect(writeText).toHaveBeenCalledWith('2026-03-09T10:00:00.000Z - 2026-03-09T11:40:00.000Z');
    });

    it('should paste a time range from the clipboard', async () => {
      const readText = vi.fn().mockResolvedValue('2026-03-09T09:00:00.000Z - 2026-03-09T10:00:00.000Z');
      Object.defineProperty(navigator, 'clipboard', { value: { readText }, configurable: true });
      renderTimeRangeSelector(ONE_HOUR);
      openTimeRangeSelector();

      userEvent.click(screen.getByRole('button', { name: 'Paste time range' }));
      expect(await screen.findByDisplayValue('2026-03-09 09:00:00')).toBeInTheDocument();
      expect(screen.getByLabelText('To')).toHaveValue('2026-03-09 10:00:00');
    });
  });
});

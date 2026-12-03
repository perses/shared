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
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { TimeOption } from '../model';
import { TimeRangeSelector } from './TimeRangeSelector';

const TIME_OPTIONS: TimeOption[] = [
  { value: { pastDuration: '5m' as DurationString }, display: 'Last 5 minutes' },
  { value: { pastDuration: '1h' as DurationString }, display: 'Last 1 hour' },
];

function renderTimeRangeSelector(value: TimeRangeValue): void {
  render(<TimeRangeSelector value={value} timeOptions={TIME_OPTIONS} onChange={vi.fn()} timeZone="UTC" />);
}

async function applyCustomRange(): Promise<void> {
  userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
  userEvent.click(screen.getByRole('button', { name: 'Apply' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}

describe('TimeRangeSelector', () => {
  beforeEach(() => window.localStorage.clear());

  it('should name the trigger after the selected time option', () => {
    renderTimeRangeSelector({ pastDuration: '1h' as DurationString });
    expect(screen.getByRole('button', { name: 'Select time range. Currently set to Last 1 hour' })).toBeInTheDocument();
  });

  it('should name the trigger after the absolute time range', () => {
    renderTimeRangeSelector({
      start: new Date('2026-03-09T09:00:00Z'),
      end: new Date('2026-03-09T10:00:00Z'),
    });
    expect(
      screen.getByRole('button', {
        name: 'Select time range. Currently set to 2026-03-09 09:00:00 - 2026-03-09 10:00:00',
      }),
    ).toBeInTheDocument();
  });

  it('opens fields and quick selections together and applies a shortcut', async () => {
    const onChange = vi.fn();
    render(
      <TimeRangeSelector
        value={{ pastDuration: '5m' }}
        timeOptions={TIME_OPTIONS}
        onChange={onChange}
        timeZone="UTC"
      />,
    );
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    expect(screen.getByLabelText('Start Time')).toBeInTheDocument();
    expect(screen.getByLabelText('End Time')).toBeInTheDocument();
    expect(screen.getByText('Last searches')).toBeInTheDocument();
    expect(screen.getByText(/Timezone:/)).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    userEvent.click(screen.getByRole('button', { name: 'Last 1 hour' }));
    expect(onChange).toHaveBeenCalledWith({ pastDuration: '1h' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps deduplicated recent custom ranges when reopening', async () => {
    renderTimeRangeSelector({
      start: new Date('2026-03-09T09:00:00Z'),
      end: new Date('2026-03-09T10:00:00Z'),
    });
    await applyCustomRange();
    await applyCustomRange();
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    expect(screen.getAllByRole('button', { name: '2026-03-09 09:00:00 - 2026-03-09 10:00:00' })).toHaveLength(1);
    userEvent.click(screen.getByRole('button', { name: '2026-03-09 09:00:00 - 2026-03-09 10:00:00' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('saves a relative quick selection across remounts and filters it', async () => {
    const { unmount } = render(
      <TimeRangeSelector value={{ pastDuration: '1h' }} timeOptions={TIME_OPTIONS} onChange={vi.fn()} />,
    );
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    userEvent.click(screen.getByRole('button', { name: 'Add quick selection' }));
    userEvent.type(screen.getByLabelText('Duration'), '6h');
    userEvent.click(screen.getByRole('button', { name: 'Save quick selection' }));
    expect(screen.getByRole('button', { name: 'Last 6 hours' })).toBeInTheDocument();
    unmount();
    const onChange = vi.fn();
    render(<TimeRangeSelector value={{ pastDuration: '1h' }} timeOptions={TIME_OPTIONS} onChange={onChange} />);
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    userEvent.type(screen.getByLabelText('Search quick selections'), '6h');
    expect(screen.queryByRole('button', { name: 'Last 5 minutes' })).not.toBeInTheDocument();
    userEvent.click(screen.getByRole('button', { name: 'Last 6 hours' }));
    expect(onChange).toHaveBeenCalledWith({ pastDuration: '6h' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('deletes only saved quick selections and persists the removal', () => {
    const key = 'perses.timeRangeSelector.quickSelections';
    window.localStorage.setItem(key, JSON.stringify(['6h', '2d']));
    const onChange = vi.fn();
    const { unmount } = render(
      <TimeRangeSelector value={{ pastDuration: '1h' }} timeOptions={TIME_OPTIONS} onChange={onChange} />,
    );
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    expect(screen.queryByRole('button', { name: 'Delete Last 1 hour quick selection' })).not.toBeInTheDocument();
    userEvent.click(screen.getByRole('button', { name: 'Delete Last 6 hours quick selection' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Last 6 hours' })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(key)).toBe('["2d"]');
    unmount();
    renderTimeRangeSelector({ pastDuration: '1h' });
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    expect(screen.queryByRole('button', { name: 'Last 6 hours' })).not.toBeInTheDocument();
    userEvent.click(screen.getByRole('button', { name: 'Delete Last 2 days quick selection' }));
    expect(window.localStorage.getItem(key)).toBeNull();
    expect(screen.getByRole('button', { name: 'Last 1 hour' })).toBeInTheDocument();
  });

  it('keeps a built-in selection when its matching saved selection is deleted', () => {
    const key = 'perses.timeRangeSelector.quickSelections';
    window.localStorage.setItem(key, JSON.stringify(['1h']));
    renderTimeRangeSelector({ pastDuration: '1h' });
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    userEvent.click(screen.getByRole('button', { name: 'Delete Last 1 hour quick selection' }));
    expect(screen.getByRole('button', { name: 'Last 1 hour' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Last 1 hour quick selection' })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(key)).toBeNull();
  });

  it.each([
    { durations: ['6h'], operation: 'removeItem' as const },
    { durations: ['6h', '2d'], operation: 'setItem' as const },
  ])('keeps the selection if localStorage $operation fails', ({ durations, operation }) => {
    const key = 'perses.timeRangeSelector.quickSelections';
    window.localStorage.setItem(key, JSON.stringify(durations));
    renderTimeRangeSelector({ pastDuration: '1h' });
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    const storage = vi.spyOn(window.Storage.prototype, operation).mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    userEvent.click(screen.getByRole('button', { name: 'Delete Last 6 hours quick selection' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to delete quick selection.');
    expect(screen.getByRole('button', { name: 'Last 6 hours' })).toBeInTheDocument();
    expect(window.localStorage.getItem(key)).toBe(JSON.stringify(durations));
    storage.mockRestore();
    error.mockRestore();
  });

  it('rejects invalid durations and duplicates without saving', () => {
    renderTimeRangeSelector({ pastDuration: '1h' });
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    userEvent.click(screen.getByRole('button', { name: 'Add quick selection' }));
    const input = screen.getByLabelText('Duration');
    for (const duration of ['invalid', '0h', '-1h', '1h']) {
      userEvent.clear(input);
      userEvent.type(input, duration);
      userEvent.click(screen.getByRole('button', { name: 'Save quick selection' }));
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(window.localStorage.length).toBe(0);
    }
  });

  it('reports corrupt stored selections without breaking the built-in options', () => {
    window.localStorage.setItem('perses.timeRangeSelector.quickSelections', '["invalid"]');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderTimeRangeSelector({ pastDuration: '1h' });
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to load saved quick selections.');
    expect(screen.getByRole('button', { name: 'Last 1 hour' })).toBeInTheDocument();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('reports a storage write failure instead of claiming the option was saved', () => {
    renderTimeRangeSelector({ pastDuration: '1h' });
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    const storage = vi.spyOn(window.Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    userEvent.click(screen.getByRole('button', { name: 'Add quick selection' }));
    userEvent.type(screen.getByLabelText('Duration'), '6h');
    userEvent.click(screen.getByRole('button', { name: 'Save quick selection' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to save quick selection.');
    expect(screen.queryByRole('button', { name: 'Last 6 hours' })).not.toBeInTheDocument();
    storage.mockRestore();
    error.mockRestore();
  });

  it('supports disabling custom ranges and changing the footer timezone', () => {
    const onTimeZoneChange = vi.fn();
    render(
      <TimeRangeSelector
        value={{ pastDuration: '1h' }}
        timeOptions={TIME_OPTIONS}
        onChange={vi.fn()}
        showCustomTimeRange={false}
        timeZone="UTC"
        timeZoneOptions={[
          { value: 'UTC', display: 'UTC' },
          { value: 'Europe/Paris', display: 'Paris' },
        ]}
        onTimeZoneChange={onTimeZoneChange}
      />,
    );
    userEvent.click(screen.getByRole('button', { name: /Select time range/ }));
    expect(screen.queryByLabelText('Start Time')).not.toBeInTheDocument();
    userEvent.click(screen.getByRole('combobox', { name: 'Timezone' }));
    userEvent.click(screen.getByRole('option', { name: 'Paris' }));
    expect(onTimeZoneChange).toHaveBeenCalledWith({ value: 'Europe/Paris', display: 'Paris' });
  });
});

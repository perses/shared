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

import type { AbsoluteTimeRange } from '@perses-dev/spec';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { AbsoluteTimeFormProps } from './DateTimeRangePicker';
import { DateTimeRangePicker } from './DateTimeRangePicker';

type ExpectedType = {
  start_time_input: string;
  end_time_input: string;
};

type MockDataType = Omit<AbsoluteTimeFormProps, 'onChange'> & {
  title: string;
  expected: ExpectedType;
};

describe('DateTimeRangePicker', () => {
  const spy = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');
  const INITIAL_TIME_RANGE: AbsoluteTimeRange = {
    start: new Date('2026-03-09T10:00:00+01:00'),
    end: new Date('2026-03-09T11:00:00+01:00'),
  };

  const onCancel = vi.fn();
  const MOCK_DATA_COLLECTIONS: MockDataType[] = [
    {
      title: 'should consider local time zone',
      timeZone: 'local',
      initialTimeRange: INITIAL_TIME_RANGE,
      onCancel,
      expected: {
        start_time_input: '2026-03-09 10:00:00',
        end_time_input: '2026-03-09 11:00:00',
      },
    },
    {
      title: 'should consider local time zone',
      timeZone: 'browser',
      initialTimeRange: INITIAL_TIME_RANGE,
      onCancel,

      expected: {
        start_time_input: '2026-03-09 10:00:00',
        end_time_input: '2026-03-09 11:00:00',
      },
    },
    {
      title: 'should consider london GMT+0 time zone',
      timeZone: 'Europe/London',
      initialTimeRange: INITIAL_TIME_RANGE,
      onCancel,

      expected: {
        start_time_input: '2026-03-09 09:00:00',
        end_time_input: '2026-03-09 10:00:00',
      },
    },
  ];

  MOCK_DATA_COLLECTIONS.forEach((mock) => {
    const { title, initialTimeRange, timeZone, expected } = mock;

    spy.mockReturnValue({
      timeZone: 'Europe/Berlin',
      locale: 'en-US',
      calendar: 'gregory',
      numberingSystem: 'latn',
    });

    test(title, () => {
      render(
        <DateTimeRangePicker
          timeZone={timeZone}
          onChange={vi.fn()}
          onCancel={onCancel}
          initialTimeRange={initialTimeRange}
        />,
      );

      Object.keys(expected).forEach((k) => {
        const element = screen.getByTestId(k);
        expect(element).toBeInTheDocument();
        const text = within(element).getByDisplayValue(expected[k as keyof ExpectedType]);
        expect(text).toBeInTheDocument();
      });
    });

    test('onChange should receive the local time regardless of the timezone', () => {
      const onChange = vi.fn<(timeRange: AbsoluteTimeRange) => void>();
      render(
        <DateTimeRangePicker
          timeZone={timeZone}
          onChange={onChange}
          onCancel={onCancel}
          initialTimeRange={initialTimeRange}
        />,
      );
      const applyButton = screen.getByRole('button', { name: /apply/i });
      expect(applyButton).toBeInTheDocument();
      userEvent.click(applyButton);
      expect(onChange).toHaveBeenLastCalledWith({
        start: new Date(INITIAL_TIME_RANGE.start),
        end: new Date(INITIAL_TIME_RANGE.end),
      });
    });
  });

  it.each([
    { timeZone: 'UTC', start: '2026-03-08T00:00:00Z', end: '2026-03-08T23:59:59Z' },
    { timeZone: 'America/New_York', start: '2026-03-08T05:00:00Z', end: '2026-03-09T03:59:59Z' },
  ])('selects date-only boundaries in $timeZone, including DST', ({ timeZone, start, end }) => {
    const onChange = vi.fn();
    render(
      <DateTimeRangePicker
        initialTimeRange={{ start: new Date('2026-03-07T12:00:00Z'), end: new Date('2026-03-10T12:00:00Z') }}
        timeZone={timeZone}
        onChange={onChange}
        onCancel={vi.fn()}
        quickSelection={<span>Quick ranges</span>}
      />,
    );
    expect(screen.getByText('Quick ranges')).toBeInTheDocument();
    userEvent.click(screen.getByLabelText('Start Time'));
    expect(screen.queryByText('Quick ranges')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /time/i })).not.toBeInTheDocument();
    userEvent.click(screen.getByRole('gridcell', { name: '8' }));
    expect(screen.getByText('Quick ranges')).toBeInTheDocument();
    userEvent.click(screen.getByLabelText('End Time'));
    userEvent.click(screen.getByRole('gridcell', { name: '8' }));
    userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(onChange).toHaveBeenLastCalledWith({ start: new Date(start), end: new Date(end) });
  });

  it('allows manual time edits and prevents applying invalid or reversed ranges', () => {
    const onChange = vi.fn();
    render(
      <DateTimeRangePicker
        initialTimeRange={INITIAL_TIME_RANGE}
        timeZone="UTC"
        onChange={onChange}
        onCancel={vi.fn()}
      />,
    );
    const start = screen.getByLabelText('Start Time');
    fireEvent.change(start, { target: { value: '2026-03-09 09:30:45' } });
    userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(onChange).toHaveBeenLastCalledWith({ start: new Date('2026-03-09T09:30:45Z'), end: INITIAL_TIME_RANGE.end });
    fireEvent.change(start, { target: { value: '2026-03-10 09:30:45' } });
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('End time must be after start time.');
    userEvent.clear(start);
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid start and end time.');
  });

  it('keeps the calendar open when choosing a year before choosing a day', async () => {
    render(
      <DateTimeRangePicker
        initialTimeRange={INITIAL_TIME_RANGE}
        timeZone="UTC"
        onChange={vi.fn()}
        onCancel={vi.fn()}
        quickSelection={<span>Quick ranges</span>}
      />,
    );
    userEvent.click(screen.getByLabelText('Start Time'));
    userEvent.click(screen.getByRole('button', { name: /switch to year view/i }));
    userEvent.click(screen.getByRole('radio', { name: '2025' }));
    expect(screen.queryByText('Quick ranges')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('gridcell', { name: '8' })).toHaveLength(1));
    userEvent.click(screen.getByRole('gridcell', { name: '8' }));
    expect(screen.getByLabelText('Start Time')).toHaveValue('2025-03-08 00:00:00');
    expect(screen.getByText('Quick ranges')).toBeInTheDocument();
  });
});

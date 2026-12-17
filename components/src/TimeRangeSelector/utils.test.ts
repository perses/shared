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

import type { DurationString } from '@perses-dev/spec';

import {
  convertTimeRangeInputs,
  deserializeTimeRange,
  formatGMTOffset,
  isKnownTimeZone,
  parseDurationInput,
  parseTimeRangeInputs,
  serializeTimeRange,
  toTimeRangeInputs,
} from './utils';

const NOW = new Date('2026-03-09T12:00:00Z');

describe('parseTimeRangeInputs', () => {
  it('should keep now-<duration> to now as a relative time range', () => {
    expect(parseTimeRangeInputs({ from: 'now-1h', to: 'now' }, 'UTC', NOW)).toEqual({
      value: { pastDuration: '1h' },
    });
  });

  it('should parse absolute dates in the given time zone', () => {
    expect(
      parseTimeRangeInputs({ from: '2026-03-09 10:00:00', to: '2026-03-09 11:00:00' }, 'Europe/Paris', NOW),
    ).toEqual({ value: { start: new Date('2026-03-09T09:00:00Z'), end: new Date('2026-03-09T10:00:00Z') } });
  });

  it('should resolve mixed expressions to an absolute time range', () => {
    expect(parseTimeRangeInputs({ from: '2026-03-09 10:00:00', to: 'now-30m' }, 'UTC', NOW)).toEqual({
      value: { start: new Date('2026-03-09T10:00:00Z'), end: new Date('2026-03-09T11:30:00Z') },
    });
  });

  it('should report invalid fields and ranges', () => {
    expect(parseTimeRangeInputs({ from: 'yesterday', to: 'now-0s' }, 'UTC', NOW)).toEqual({
      fromError: expect.any(String),
      toError: expect.any(String),
    });
    expect(parseTimeRangeInputs({ from: 'now', to: 'now-1h' }, 'UTC', NOW)).toEqual({
      toError: 'End must be after start',
    });
  });
});

describe('toTimeRangeInputs', () => {
  it('should format relative and absolute time ranges', () => {
    expect(toTimeRangeInputs({ pastDuration: '6h' as DurationString }, 'UTC')).toEqual({ from: 'now-6h', to: 'now' });
    expect(
      toTimeRangeInputs(
        { start: new Date('2026-03-09T09:00:00Z'), end: new Date('2026-03-09T10:00:00Z') },
        'Europe/Paris',
      ),
    ).toEqual({ from: '2026-03-09 10:00:00', to: '2026-03-09 11:00:00' });
  });
});

describe('convertTimeRangeInputs', () => {
  it('should keep absolute dates pointing to the same instant', () => {
    expect(convertTimeRangeInputs({ from: '2026-03-09 10:00:00', to: 'now' }, 'UTC', 'Europe/Paris')).toEqual({
      from: '2026-03-09 11:00:00',
      to: 'now',
    });
  });
});

describe('deserializeTimeRange', () => {
  it('should round trip serialized time ranges', () => {
    const absolute = { start: new Date('2026-03-09T09:00:00Z'), end: new Date('2026-03-09T10:00:00Z') };
    expect(deserializeTimeRange(serializeTimeRange(absolute))).toEqual(absolute);
    expect(deserializeTimeRange(serializeTimeRange({ pastDuration: '1h' as DurationString }))).toEqual({
      pastDuration: '1h',
    });
  });

  it('should reject invalid data', () => {
    expect(deserializeTimeRange('now-1h')).toBeUndefined();
    expect(deserializeTimeRange({ from: 'now-1x', to: 'now' })).toBeUndefined();
    expect(deserializeTimeRange({ from: '2026-03-09T10:00:00Z', to: '2026-03-09T09:00:00Z' })).toBeUndefined();
  });
});

describe('parseDurationInput', () => {
  it.each([
    ['2m', '2m'],
    ['5 sec', '5s'],
    ['3 Hours', '3h'],
    ['1h30m', '1h30m'],
  ])('should parse %s', (input, expected) => {
    expect(parseDurationInput(input)).toBe(expected);
  });

  it.each(['', 'hour', '0m', '5 lightyears'])('should reject %s', (input) => {
    expect(parseDurationInput(input)).toBeUndefined();
  });
});

describe('isKnownTimeZone', () => {
  it.each(['UTC', 'local', 'Europe/Paris'])('should know %s', (timeZone) => {
    expect(isKnownTimeZone(timeZone)).toBe(true);
  });

  it('should not know a mistyped time zone', () => {
    expect(isKnownTimeZone('Europe/Pariss')).toBe(false);
  });
});

describe('formatGMTOffset', () => {
  it.each([
    ['GMT+0', '+0:00'],
    ['GMT+1', '+1:00'],
    ['GMT-5', '-5:00'],
    ['GMT+5:30', '+5:30'],
    ['GMT+14', '+14:00'],
  ])('should format %s as %s', (gmtOffset, expected) => {
    expect(formatGMTOffset(gmtOffset)).toBe(expected);
  });
});

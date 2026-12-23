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

import { getFormatterStats } from './formatterCache';
import type { UnitTestCase } from './types';
import { formatValue, getUnitGroup } from './units';

const FREQUENCY_TESTS: UnitTestCase[] = [
  { value: 1500, format: { unit: 'hertz', shortValues: false }, expected: '1,500 Hz' },
  { value: 50_000, format: { unit: 'hertz' }, expected: '50 kHz' },
  { value: 50, format: { unit: 'hertz', customLabel: 'cycles/s' }, expected: '50 cycles/s' },
  { value: 1500, format: { unit: 'hertz', customLabel: 'cycles/s' }, expected: '1.5 k cycles/s' },
];

describe('frequency formatValue', () => {
  it('groups hertz under Frequency', () => {
    expect(getUnitGroup({ unit: 'hertz' })).toBe('Frequency');
  });

  it.each(FREQUENCY_TESTS)('returns $expected when $value is formatted with $format', ({ value, format, expected }) => {
    expect(formatValue(value, format)).toBe(expected);
  });

  it('shares the SI formatter with electrical units', () => {
    formatValue(1000, { unit: 'hertz' });
    formatValue(1000, { unit: 'watts' });
    expect(getFormatterStats().countCacheItems('si')).toBe(1);
  });
});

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

import type { UnitTestCase } from './types';
import { formatValue } from './units';

const ELECTRICITY_TESTS: UnitTestCase[] = [
  { value: NaN, format: { unit: 'watts' }, expected: 'NaN W' },
  { value: Infinity, format: { unit: 'watts' }, expected: '∞ W' },
  { value: 1500, format: { unit: 'watts', shortValues: false, customLabel: 'load' }, expected: '1,500 load' },
  { value: 1500, format: { unit: 'watts', decimalPlaces: 2, customLabel: 'load' }, expected: '1.50 k load' },
  { value: 1500, format: { unit: 'watts', shortValues: false }, expected: '1,500 W' },
  { value: 1500, format: { unit: 'volt-amperes-reactive', shortValues: false }, expected: '1,500 var' },
  { value: 1500, format: { unit: 'volt-amperes', shortValues: false }, expected: '1,500 VA' },
  { value: 1500, format: { unit: 'watt-hours', shortValues: false }, expected: '1,500 Wh' },
  { value: 1500, format: { unit: 'volt-ampere-reactive-hours', shortValues: false }, expected: '1,500 varh' },
  { value: 1500, format: { unit: 'volt-ampere-hours', shortValues: false }, expected: '1,500 VAh' },
  { value: 1500, format: { unit: 'ampere-hours', shortValues: false }, expected: '1,500 Ah' },
  { value: 1500, format: { unit: 'ohms', shortValues: false }, expected: '1,500 Ω' },
  { value: 1500, format: { unit: 'volts', shortValues: false }, expected: '1,500 V' },
  { value: 1500, format: { unit: 'amperes', shortValues: false }, expected: '1,500 A' },
  { value: 999, format: { unit: 'watts' }, expected: '999 W' },
  { value: 1000, format: { unit: 'watts' }, expected: '1 kW' },
  { value: 1_500_000, format: { unit: 'watts' }, expected: '1.5 MW' },
  { value: -1_500_000_000, format: { unit: 'watts' }, expected: '-1.5 GW' },
  { value: 2500, format: { unit: 'watt-hours' }, expected: '2.5 kWh' },
  { value: 0, format: { unit: 'amperes' }, expected: '0 A' },
  { value: 0.025, format: { unit: 'amperes' }, expected: '25 mA' },
  { value: -0.00012, format: { unit: 'volts' }, expected: '-120 µV' },
  { value: 0.001, format: { unit: 'ampere-hours' }, expected: '1 mAh' },
  { value: 1500, format: { unit: 'volt-ampere-reactive-hours' }, expected: '1.5 kvarh' },
  { value: 1500, format: { unit: 'volt-ampere-hours' }, expected: '1.5 kVAh' },
  { value: 1e6, format: { unit: 'ohms' }, expected: '1 MΩ' },
  { value: 0.025, format: { unit: 'amperes', shortValues: false }, expected: '0.025 A' },
  { value: -1256, format: { unit: 'volts', shortValues: true, decimalPlaces: 2 }, expected: '-1.26 kV' },
  { value: -1.256, format: { unit: 'watts', decimalPlaces: 2 }, expected: '-1.26 W' },
  { value: 1500, format: { unit: 'watts', customLabel: 'load' }, expected: '1.5 k load' },
  { value: 0.025, format: { unit: 'amperes', customLabel: 'load' }, expected: '25 m load' },
  { value: -0.00012, format: { unit: 'ampere-hours', customLabel: 'load' }, expected: '-120 µ load' },
  { value: 999.95, format: { unit: 'watts', shortValues: true }, expected: '1 kW' },
  { value: 999.49, format: { unit: 'watts' }, expected: '999 W' },
  { value: -999_950, format: { unit: 'watts' }, expected: '-1 MW' },
  { value: 0.99995, format: { unit: 'amperes' }, expected: '1 A' },
  { value: 999.95, format: { unit: 'watts', decimalPlaces: 1 }, expected: '1.0 kW' },
  { value: 999.95, format: { unit: 'watts', decimalPlaces: 2 }, expected: '999.95 W' },
  { value: 999.95, format: { unit: 'watts', shortValues: false, decimalPlaces: 1 }, expected: '1,000.0 W' },
  { value: 9.9995e32, format: { unit: 'watts' }, expected: '1,000 QW' },
];

describe('electricity formatValue', () => {
  it.each(ELECTRICITY_TESTS)(
    'returns $expected when $value is formatted with $format',
    ({ value, format, expected }) => {
      expect(formatValue(value, format)).toBe(expected);
    },
  );
});

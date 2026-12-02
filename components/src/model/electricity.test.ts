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

import { formatValue } from './units';

describe('electricity formatValue', () => {
  it.each(['W', 'var', 'VA', 'Wh', 'varh', 'VAh', 'Ah', 'Ω', 'V', 'A', 'Hz'] as const)(
    'preserves the selected unit %s',
    (unit) => {
      expect(formatValue(1500, { unit, shortValues: false })).toBe(`1,500 ${unit}`);
    },
  );

  it.each([
    [999, 'W', '999 W'],
    [1000, 'W', '1 kW'],
    [1_500_000, 'W', '1.5 MW'],
    [-1_500_000_000, 'W', '-1.5 GW'],
    [50_000, 'Hz', '50 kHz'],
    [2500, 'Wh', '2.5 kWh'],
    [0, 'A', '0 A'],
    [0.025, 'A', '25 mA'],
    [-0.00012, 'V', '-120 µV'],
    [0.001, 'Ah', '1 mAh'],
    [1500, 'varh', '1.5 kvarh'],
    [1500, 'VAh', '1.5 kVAh'],
    [1e6, 'Ω', '1 MΩ'],
  ] as const)('formats %s %s as %s by default', (value, unit, expected) => {
    expect(formatValue(value, { unit })).toBe(expected);
  });

  it('keeps fractional measurements in the base unit when shortening is disabled', () => {
    expect(formatValue(0.025, { unit: 'A', shortValues: false })).toBe('0.025 A');
  });

  it('applies requested precision after scaling', () => {
    expect(formatValue(-1256, { unit: 'V', shortValues: true, decimalPlaces: 2 })).toBe('-1.26 kV');
  });

  it.each([
    [1500, 'W', '1.5 k load'],
    [0.025, 'A', '25 m load'],
    [-0.00012, 'Ah', '-120 µ load'],
  ] as const)('preserves the SI prefix when labeling %s %s', (value, unit, expected) => {
    expect(formatValue(value, { unit, customLabel: 'load' })).toBe(expected);
  });

  it('applies decimal places to the input value', () => {
    expect(formatValue(-1.256, { unit: 'W', decimalPlaces: 2 })).toBe('-1.26 W');
  });

  it('replaces the symbol when a custom label is set', () => {
    expect(formatValue(50, { unit: 'Hz', customLabel: 'cycles/s' })).toBe('50 cycles/s');
  });
});

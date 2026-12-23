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

import { formatWithSIPrefix } from './si';
import type { UnitConfig, UnitGroupConfig } from './types';

export const FREQUENCY_GROUP_CONFIG: UnitGroupConfig = {
  label: 'Frequency',
  decimalPlaces: true,
  shortValues: true,
};

export type FrequencyFormatOptions = {
  unit: 'hertz';
  decimalPlaces?: number;
  shortValues?: boolean;
};

export const FREQUENCY_UNIT_CONFIG: Readonly<Record<FrequencyFormatOptions['unit'], UnitConfig & { symbol: string }>> =
  {
    hertz: { symbol: 'Hz', group: 'Frequency', label: 'Hertz (Hz)' },
  };

/** Format a frequency supplied in hertz with optional SI prefixes. */
export function formatFrequency(value: number, options: FrequencyFormatOptions): string {
  return formatWithSIPrefix(value, FREQUENCY_UNIT_CONFIG[options.unit].symbol, options);
}

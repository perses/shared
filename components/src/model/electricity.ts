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

export const ELECTRICITY_GROUP_CONFIG: UnitGroupConfig = {
  label: 'Electricity',
  decimalPlaces: true,
  shortValues: true,
};

type ElectricityUnit =
  | 'watts'
  | 'volt-amperes-reactive'
  | 'volt-amperes'
  | 'watt-hours'
  | 'volt-ampere-reactive-hours'
  | 'volt-ampere-hours'
  | 'ampere-hours'
  | 'ohms'
  | 'volts'
  | 'amperes';

export const ELECTRICITY_UNIT_CONFIG: Readonly<Record<ElectricityUnit, UnitConfig & { symbol: string }>> = {
  watts: { symbol: 'W', group: 'Electricity', label: 'Watts (W)' },
  'volt-amperes-reactive': { symbol: 'var', group: 'Electricity', label: 'Volt-amperes reactive (var)' },
  'volt-amperes': { symbol: 'VA', group: 'Electricity', label: 'Volt-amperes (VA)' },
  'watt-hours': { symbol: 'Wh', group: 'Electricity', label: 'Watt-hours (Wh)' },
  'volt-ampere-reactive-hours': { symbol: 'varh', group: 'Electricity', label: 'Volt-ampere reactive hours (varh)' },
  'volt-ampere-hours': { symbol: 'VAh', group: 'Electricity', label: 'Volt-ampere-hours (VAh)' },
  'ampere-hours': { symbol: 'Ah', group: 'Electricity', label: 'Ampere-hours (Ah)' },
  ohms: { symbol: 'Ω', group: 'Electricity', label: 'Ohms (Ω)' },
  volts: { symbol: 'V', group: 'Electricity', label: 'Volts (V)' },
  amperes: { symbol: 'A', group: 'Electricity', label: 'Amperes (A)' },
};

export type ElectricityFormatOptions = {
  unit: ElectricityUnit;
  decimalPlaces?: number;
  shortValues?: boolean;
};

/** Format a measurement supplied in its base electrical unit. */
export function formatElectricity(value: number, options: ElectricityFormatOptions): string {
  return formatWithSIPrefix(value, ELECTRICITY_UNIT_CONFIG[options.unit].symbol, options);
}

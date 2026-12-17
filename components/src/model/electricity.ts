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

import { MAX_SIGNIFICANT_DIGITS } from './constants';
import { formatDecimal } from './decimal';
import type { UnitConfig, UnitGroupConfig } from './types';
import { limitDecimalPlaces, shouldShortenValues } from './utils';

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
  | 'amperes'
  | 'hertz';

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
  hertz: { symbol: 'Hz', group: 'Electricity', label: 'Hertz (Hz)' },
};

export type ElectricityFormatOptions = {
  unit: ElectricityUnit;
  decimalPlaces?: number;
  shortValues?: boolean;
};

const shortNumberFormat = new Intl.NumberFormat('en-US', { maximumSignificantDigits: MAX_SIGNIFICANT_DIGITS });
const SI_PREFIXES = [
  'q',
  'r',
  'y',
  'z',
  'a',
  'f',
  'p',
  'n',
  'µ',
  'm',
  '',
  'k',
  'M',
  'G',
  'T',
  'P',
  'E',
  'Z',
  'Y',
  'R',
  'Q',
] as const;

const BASE_SCALE = SI_PREFIXES.indexOf('');

/** Format a base-unit measurement using SI prefixes in steps of 1,000. */
export function formatElectricity(
  value: number,
  { unit, shortValues, decimalPlaces }: ElectricityFormatOptions,
): string {
  let scale = BASE_SCALE;
  const shorten = shouldShortenValues(shortValues);
  if (shorten && value !== 0 && Number.isFinite(value)) {
    while (Math.abs(value) >= 1000 && scale < SI_PREFIXES.length - 1) {
      value /= 1000;
      scale++;
    }
    while (Math.abs(value) < 1 && scale > 0) {
      value *= 1000;
      scale--;
    }

    // At the upper edge of a prefix, the rounded magnitude may already be 1,000.
    const places = Math.trunc(limitDecimalPlaces(decimalPlaces) ?? MAX_SIGNIFICANT_DIGITS - 3);
    if (scale < SI_PREFIXES.length - 1 && Math.abs(value) >= 1000 - 0.5 * 10 ** -places) {
      value = Math.sign(value);
      scale++;
    }
  }

  const quantity =
    shorten && decimalPlaces === undefined
      ? shortNumberFormat.format(value)
      : formatDecimal(value, { decimalPlaces, shortValues: false });
  return `${quantity} ${SI_PREFIXES[scale]}${ELECTRICITY_UNIT_CONFIG[unit].symbol}`;
}

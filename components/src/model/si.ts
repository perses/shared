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
import { getFormatterFromCache } from './formatterCache';
import { limitDecimalPlaces, shouldShortenValues } from './utils';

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
export function formatWithSIPrefix(
  value: number,
  symbol: string,
  { shortValues, decimalPlaces }: { shortValues?: boolean; decimalPlaces?: number },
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

    // Just below 1,000, three significant digits go to the integer part.
    // Promote the prefix if rounding the remaining decimal places reaches 1,000.
    const places = Math.trunc(limitDecimalPlaces(decimalPlaces) ?? MAX_SIGNIFICANT_DIGITS - 3);
    if (scale < SI_PREFIXES.length - 1 && Math.abs(value) >= 1000 - 0.5 * 10 ** -places) {
      value = Math.sign(value);
      scale++;
    }
  }

  const quantity =
    shorten && decimalPlaces === undefined
      ? getFormatterFromCache([MAX_SIGNIFICANT_DIGITS], 'si', { maximumSignificantDigits: MAX_SIGNIFICANT_DIGITS })(
          value,
        )
      : formatDecimal(value, { decimalPlaces, shortValues: false });
  return `${quantity} ${SI_PREFIXES[scale]}${symbol}`;
}

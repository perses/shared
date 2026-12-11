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

import type { VariableName, VariableValue } from '@perses-dev/spec';
import { DEFAULT_ALL_VALUE } from '@perses-dev/spec';

import { MAX_VARIABLE_WIDTH, MIN_VARIABLE_WIDTH } from '../../constants';

export interface VariableProps {
  name: VariableName;
  source?: string;
}

export const VARIABLE_SLOT_PROPS = {
  wrapper: { style: { backgroundColor: 'transparent' } },
} as const;

export const TEXT_VARIABLE_SLOT_PROPS = {
  input: { style: { textOverflow: 'ellipsis' } },
} as const;

const LETTER_HSIZE = 8; // approximation
const ARROW_OFFSET = 40; // right offset for list variables (= take into account the dropdown toggle size)
export const getWidthPx = (inputValue: string, kind: 'list' | 'text'): number => {
  const width = (inputValue.length + 1) * LETTER_HSIZE + (kind === 'list' ? ARROW_OFFSET : 0);
  if (width < MIN_VARIABLE_WIDTH) {
    return MIN_VARIABLE_WIDTH;
  } else if (width > MAX_VARIABLE_WIDTH) {
    return MAX_VARIABLE_WIDTH;
  } else {
    return width;
  }
};

/**
 * With `allowAllValue`, All stands alone: picking it drops the others, picking anything else drops it, and an empty
 * selection means All. While `searching`, a select-all press adds every match at once; All is dropped from such a
 * press because it only matches by its label, so the matching options are kept instead.
 */
export function resolveMultipleValue(
  next: string[],
  current: string[],
  allowAllValue: boolean,
  searching: boolean,
): VariableValue {
  if (!allowAllValue) return next;
  const currentValues = new Set(current);
  const added = next.filter((value) => !currentValues.has(value));
  const values = searching && added.length > 1 ? next.filter((value) => value !== DEFAULT_ALL_VALUE) : next;
  if (values.length === 0) return DEFAULT_ALL_VALUE;
  const hadAll = currentValues.has(DEFAULT_ALL_VALUE);
  const hasAll = values.includes(DEFAULT_ALL_VALUE);
  if (hasAll && !hadAll) return DEFAULT_ALL_VALUE;
  const others = values.filter((value) => value !== DEFAULT_ALL_VALUE);
  return others.length === 0 ? DEFAULT_ALL_VALUE : others;
}

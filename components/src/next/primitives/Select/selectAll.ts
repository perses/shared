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

import type { ReactNode } from 'react';

import type { SelectValue } from './SelectItem';
import { isMultipleValue } from './selectValue';
import type { SelectCurrentValue } from './selectValue';

/**
 * The select-all row's value. The row is a real Base UI item for keyboard and typeahead support, but the engines turn
 * a press on it into a change of the filtered values, so it never reaches `value` or `onValueChange`.
 */
export const SELECT_ALL_VALUE = '\u0000ps-select-all';

export function isSelectAllValue(value: SelectValue): boolean {
  return value === SELECT_ALL_VALUE;
}

export interface SelectAllConfig {
  label: ReactNode | undefined;
}

export function normalizeSelectAll(
  selectAll: boolean | { label?: ReactNode } | undefined,
): SelectAllConfig | undefined {
  if (!selectAll) return undefined;
  return { label: typeof selectAll === 'object' ? selectAll.label : undefined };
}

export type SelectAllState = 'all' | 'some' | 'none';

export function selectAllState(selected: readonly SelectValue[], filtered: readonly SelectValue[]): SelectAllState {
  if (filtered.length === 0) return 'none';
  const selectedSet = new Set(selected);
  const count = filtered.filter((value) => selectedSet.has(value)).length;
  if (count === 0) return 'none';
  return count === filtered.length ? 'all' : 'some';
}

/** Adds the filtered values to the selection, or removes them if all are already selected. */
export function toggleSelectAll(selected: readonly SelectValue[], filtered: readonly SelectValue[]): SelectValue[] {
  const filteredSet = new Set(filtered);
  if (selectAllState(selected, filtered) === 'all') return selected.filter((value) => !filteredSet.has(value));
  const selectedSet = new Set(selected);
  return [...selected, ...filtered.filter((value) => !selectedSet.has(value))];
}

/** A press on the select-all row toggles the filtered values; any other change passes through. */
export function resolveSelectAllChange(
  next: SelectCurrentValue,
  current: SelectCurrentValue,
  filtered: readonly SelectValue[],
): SelectCurrentValue {
  if (!isMultipleValue(next) || !next.some(isSelectAllValue)) return next;
  return toggleSelectAll(isMultipleValue(current) ? current : [], filtered);
}

export function selectableValues(
  values: readonly SelectValue[],
  optionsByValue: ReadonlyMap<SelectValue, { disabled?: boolean }>,
): readonly SelectValue[] {
  return values.filter((value) => !optionsByValue.get(value)?.disabled);
}

export function withoutSelectAll(values: readonly SelectValue[]): readonly SelectValue[] {
  return values.some(isSelectAllValue) ? values.filter((value) => !isSelectAllValue(value)) : values;
}

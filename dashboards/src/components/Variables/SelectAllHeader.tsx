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

import { useComponents } from '@perses-dev/components/next';
import type { SelectListHeaderState } from '@perses-dev/components/next/primitives';
import type { VariableOption } from '@perses-dev/plugin-system';
import { DEFAULT_ALL_VALUE } from '@perses-dev/spec';
import type { ReactElement } from 'react';

/*
 * Handles the logic for toggling the global select checkbox in the ListBox header.
 *
 * If all options are selected, it will deselect all options.
 * Except if filteredOptions is a subset of options, then it will only deselect the filtered options.
 *
 * If some options are selected, it will select all filtered options.
 *
 * If no options are selected, it will select all filtered options.
 * Should be not possible since a ListVariable has always at least one value.
 *
 * If allowAllValue is true, it will handle the special "All" option logic.
 * Main difference is if some options are selected and there is no filter, it will select the "All" option
 */
export function handleGlobalSelectToggle(
  options: VariableOption[],
  selectedOptions: VariableOption[],
  filteredOptions: VariableOption[],
  isIndeterminate: boolean,
  isAllSelected: boolean,
  allowAllValue: boolean,
  onChange: (selectedOptions: VariableOption[]) => void,
): void {
  if (isAllSelected) {
    if (filteredOptions.length !== options.length) {
      onChange(selectedOptions.filter((o) => !filteredOptions.includes(o)));
    } else {
      onChange([]);
    }
    return;
  }

  if (isIndeterminate) {
    if (allowAllValue) {
      if (filteredOptions.length === options.length) {
        if (selectedOptions[0]?.value === DEFAULT_ALL_VALUE) {
          onChange(options.filter((o) => o.value !== DEFAULT_ALL_VALUE));
        } else {
          onChange([{ label: DEFAULT_ALL_VALUE, value: DEFAULT_ALL_VALUE }]);
        }
      } else {
        if (filteredOptions.every((o) => selectedOptions.includes(o))) {
          onChange(selectedOptions.filter((o) => !filteredOptions.includes(o)));
        } else {
          onChange([...selectedOptions, ...filteredOptions.filter((o) => o.value !== DEFAULT_ALL_VALUE)]);
        }
      }
    } else {
      if (filteredOptions.length === options.length) {
        onChange(options);
      } else {
        if (filteredOptions.every((o) => selectedOptions.includes(o))) {
          onChange(selectedOptions.filter((o) => !filteredOptions.includes(o)));
        } else {
          onChange([...selectedOptions, ...filteredOptions]);
        }
      }
    }
    return;
  }

  // Nothing selected, so select filtered options
  onChange(filteredOptions);
}

export interface SelectAllHeaderProps extends SelectListHeaderState {
  options: VariableOption[];
  selectedOptions: VariableOption[];
  allowAllValue: boolean;
  onChange: (selectedOptions: VariableOption[]) => void;
}

/**
 * Header of a multi-value list variable: a select-all checkbox and the selected count. The count and the checkbox
 * state cover every option; the toggle only acts on the options currently shown in the list.
 */
export function SelectAllHeader({
  options,
  selectedOptions,
  filteredValues,
  allowAllValue,
  onChange,
}: SelectAllHeaderProps): ReactElement {
  const { Checkbox, Divider, Stack } = useComponents().components;
  const filteredOptions = options.filter((o) => filteredValues.includes(o.value));
  const selectedCount = selectedOptions.length;
  const isAllSelected = options.length > 0 && selectedCount === options.length;
  const isIndeterminate = options.length > 0 && selectedCount > 0 && !isAllSelected;

  return (
    <>
      <Stack direction="row" alignItems="center" spacing="sm">
        <Checkbox
          aria-label="Select all"
          checked={isAllSelected}
          indeterminate={isIndeterminate}
          onCheckedChange={() =>
            handleGlobalSelectToggle(
              options,
              selectedOptions,
              filteredOptions,
              isIndeterminate,
              isAllSelected,
              allowAllValue,
              onChange,
            )
          }
        />
        <span>
          <strong>{selectedCount}</strong> Selected
        </span>
      </Stack>
      <Divider />
    </>
  );
}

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
import type { SelectListHeaderState, SelectValue } from '@perses-dev/components/next/primitives';
import type { SortMethodName, VariableOption, VariableState } from '@perses-dev/plugin-system';
import { SORT_METHODS, useListVariablePluginValues } from '@perses-dev/plugin-system';
import type { ListVariableDefinition, ListVariableSpec, VariableValue } from '@perses-dev/spec';
import { DEFAULT_ALL_VALUE } from '@perses-dev/spec';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useVariableDefinitionAndState, useVariableDefinitionActions } from '../../context';
import { SelectAllHeader } from './SelectAllHeader';
import { getWidthPx } from './variableUtils';
import type { VariableProps } from './variableUtils';

function variableOptionToVariableValue(options: VariableOption | VariableOption[] | null): VariableValue {
  if (options === null) {
    return null;
  }
  if (Array.isArray(options)) {
    return options.map((v) => {
      return v.value;
    });
  }
  return options.value;
}

export function useListVariableState(
  spec: ListVariableSpec | undefined,
  state: VariableState | undefined,
  variablesOptionsQuery: Partial<UseQueryResult<VariableOption[]>>,
): {
  // Value, Loading, Options are modified only when we want to save the changes made
  value: VariableValue | undefined;
  loading: boolean;
  options: VariableOption[] | undefined;
  // selectedOptions is/are the option(s) selected in the view
  selectedOptions: VariableOption | VariableOption[];
  // viewOptions are the options used in the view only (= options + All if allowed)
  viewOptions: VariableOption[];
} {
  const allowMultiple = spec?.allowMultiple === true;
  const allowAllValue = spec?.allowAllValue === true;
  const sort = spec?.sort;
  const loading = useMemo(() => variablesOptionsQuery.isFetching ?? false, [variablesOptionsQuery.isFetching]);
  const options = useMemo(() => variablesOptionsQuery.data ?? [], [variablesOptionsQuery.data]);

  let initialValue = state?.value;

  // Make sure initialValue is an array if allowMultiple is true
  if (allowMultiple && !Array.isArray(initialValue)) {
    initialValue = typeof initialValue === 'string' ? [initialValue] : [];
  }

  // Sort the provided list of options according to the method defined
  const sortedOptions = useMemo((): VariableOption[] => {
    const opts = options ? [...options] : [];

    if (!sort || sort === 'none') return opts;
    const sortMethod = SORT_METHODS[sort as SortMethodName];
    // oxlint-disable-next-line unicorn/no-array-sort -- Calling sort of object, not the built-in array sort function
    return !sortMethod ? opts : sortMethod.sort(opts);
  }, [options, sort]);

  const viewOptions = useMemo(() => {
    let computedOptions = sortedOptions;

    // Add the all value if it's allowed
    if (allowAllValue) {
      computedOptions = [{ value: DEFAULT_ALL_VALUE, label: 'All' }, ...computedOptions];
    }
    return computedOptions;
  }, [allowAllValue, sortedOptions]);

  const initialValueIsInOptions = useMemo(
    () =>
      Boolean(
        viewOptions.find((v) => {
          if (allowMultiple) {
            return (initialValue as string[]).includes(v.value);
          }
          return initialValue === v.value;
        }),
      ),
    [viewOptions, initialValue, allowMultiple],
  );

  const value = useMemo(() => {
    const firstOptionValue = viewOptions?.[allowAllValue ? 1 : 0]?.value;

    // If the value is missing or not in the options, default to the first option.
    if (firstOptionValue) {
      if (!initialValueIsInOptions || !initialValue || initialValue.length === 0) {
        return allowMultiple ? [firstOptionValue] : firstOptionValue;
      }
    }

    return initialValue;
  }, [viewOptions, initialValue, initialValueIsInOptions, allowMultiple, allowAllValue]);

  const selectedOptions = useMemo(() => {
    // In the case Autocomplete.multiple equals false, Autocomplete.value expects a single object, not
    // an array, hence this conditional
    if (Array.isArray(value)) {
      return viewOptions.filter((o) => {
        return value?.includes(o.value);
      });
    } else {
      return (
        viewOptions.find((o) => {
          return value === o.value;
        }) ?? { value: '', label: '' }
      );
    }
  }, [value, viewOptions]);

  return { value, loading, options, selectedOptions, viewOptions };
}

export function ListVariable({ name, source }: VariableProps): ReactElement {
  const { Select } = useComponents().components;
  const ctx = useVariableDefinitionAndState(name, source);
  const definition = ctx.definition as ListVariableDefinition;
  const variablesOptionsQuery = useListVariablePluginValues(definition);
  const { setVariableValue, setVariableLoading, setVariableOptions } = useVariableDefinitionActions();
  const { selectedOptions, value, loading, options, viewOptions } = useListVariableState(
    definition?.spec,
    ctx.state,
    variablesOptionsQuery,
  );
  // Used for multiple value variables, it will not clear variable input when selecting an option
  const [inputValue, setInputValue] = useState('');
  // Single value variables grow with the typed text; before typing, with the selected label
  const [typedText, setTypedText] = useState<string>();

  const title = definition?.spec.display?.name ?? name;
  const allowMultiple = definition?.spec.allowMultiple === true;
  const allowAllValue = definition?.spec.allowAllValue === true;

  const items = useMemo(() => viewOptions.map((o) => ({ value: o.value, label: o.label })), [viewOptions]);

  // Update value when changed
  useEffect(() => {
    if (value) {
      setVariableValue(name, value, source);
    }
  }, [setVariableValue, name, value, source]);

  // Update loading when changed
  useEffect(() => {
    setVariableLoading(name, loading, source);
  }, [setVariableLoading, name, loading, source]);

  // Update options when changed
  useEffect(() => {
    if (options) {
      setVariableOptions(name, options, source);
    }
  }, [setVariableOptions, name, options, source]);

  const handleValueChange = useCallback(
    (next: SelectValue | SelectValue[] | null): void => {
      if (next === null) {
        setVariableValue(name, allowAllValue ? DEFAULT_ALL_VALUE : null, source);
      } else if (Array.isArray(next)) {
        const empty = next.length === 0 && allowAllValue;
        setVariableValue(name, empty ? DEFAULT_ALL_VALUE : next.map(String), source);
      } else {
        setVariableValue(name, String(next), source);
      }
    },
    [allowAllValue, name, setVariableValue, source],
  );

  const handleGlobalSelect = useCallback(
    (next: VariableOption[]): void => setVariableValue(name, variableOptionToVariableValue(next), source),
    [name, setVariableValue, source],
  );

  if (allowMultiple) {
    const multiSelected = selectedOptions as VariableOption[];
    const selectedValues = multiSelected.map((o) => o.value);
    const renderHeader = (state: SelectListHeaderState): ReactElement => (
      <SelectAllHeader
        {...state}
        options={viewOptions}
        selectedOptions={multiSelected}
        allowAllValue={allowAllValue}
        onChange={handleGlobalSelect}
      />
    );
    return (
      <Select
        searchable
        multiple
        chips
        limitChips={3}
        size="sm"
        label={title}
        loading={loading}
        items={items}
        value={selectedValues}
        onValueChange={handleValueChange}
        inputValue={inputValue}
        onInputValueChange={setInputValue}
        listHeader={renderHeader}
        onOpenChange={(open) => {
          if (!open) setInputValue('');
        }}
      />
    );
  }

  const selected = selectedOptions as VariableOption;
  return (
    <Select
      searchable
      size="sm"
      label={title}
      loading={loading}
      items={items}
      value={selected.value}
      onValueChange={handleValueChange}
      onInputValueChange={setTypedText}
      width={`${getWidthPx(typedText ?? selected.label, 'list')}px`}
    />
  );
}

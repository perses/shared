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
import type { SelectValue } from '@perses-dev/components/next/primitives';
import type { VariableOption } from '@perses-dev/plugin-system';
import { useListVariablePluginValues } from '@perses-dev/plugin-system';
import type { ListVariableDefinition } from '@perses-dev/spec';
import { DEFAULT_ALL_VALUE } from '@perses-dev/spec';
import type { ReactElement } from 'react';
import { useEffect, useState } from 'react';

import { useVariableDefinitionAndState, useVariableDefinitionActions } from '../../context';
import { useListVariableState } from './useListVariableState';
import { getWidthPx, resolveMultipleValue, VARIABLE_SLOT_PROPS } from './variableUtils';
import type { VariableProps } from './variableUtils';

export function ListVariable({ name, source }: VariableProps): ReactElement {
  const {
    components: { Select },
  } = useComponents();
  const ctx = useVariableDefinitionAndState(name, source);
  const definition = ctx.definition as ListVariableDefinition;
  const variablesOptionsQuery = useListVariablePluginValues(definition);
  const { setVariableValue, setVariableLoading, setVariableOptions } = useVariableDefinitionActions();
  const { selectedOptions, value, loading, options, viewOptions } = useListVariableState(
    definition?.spec,
    ctx.state,
    variablesOptionsQuery,
  );
  const [inputValue, setInputValue] = useState('');
  const [typedText, setTypedText] = useState<string>();

  const title = definition?.spec.display?.name ?? name;
  const allowMultiple = definition?.spec.allowMultiple === true;
  const allowAllValue = definition?.spec.allowAllValue === true;

  useEffect(() => {
    if (value) {
      setVariableValue(name, value, source);
    }
  }, [setVariableValue, name, value, source]);

  useEffect(() => {
    setVariableLoading(name, loading, source);
  }, [setVariableLoading, name, loading, source]);

  useEffect(() => {
    if (options) {
      setVariableOptions(name, options, source);
    }
  }, [setVariableOptions, name, options, source]);

  const handleValueChange = (next: SelectValue | SelectValue[] | null): void => {
    if (next === null) {
      setVariableValue(name, allowAllValue ? DEFAULT_ALL_VALUE : null, source);
    } else if (Array.isArray(next)) {
      const current = (selectedOptions as VariableOption[]).map((o) => o.value);
      setVariableValue(name, resolveMultipleValue(next.map(String), current, allowAllValue), source);
    } else {
      setVariableValue(name, String(next), source);
    }
  };

  const commonProps = {
    searchable: true,
    size: 'sm',
    label: title,
    labelPlacement: 'notched',
    slotProps: VARIABLE_SLOT_PROPS,
    loading,
    items: viewOptions,
  } as const;

  if (allowMultiple) {
    const selectedValues = (selectedOptions as VariableOption[]).map((o) => o.value);
    return (
      <Select
        {...commonProps}
        multiple
        chips
        limitChips={3}
        selectAll={{
          label: (
            <span>
              <strong>{selectedValues.length}</strong> Selected
            </span>
          ),
        }}
        value={selectedValues}
        onValueChange={handleValueChange}
        inputValue={inputValue}
        onInputValueChange={setInputValue}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setInputValue('');
        }}
      />
    );
  }

  const selected = selectedOptions as VariableOption;
  return (
    <Select
      {...commonProps}
      value={selected.value}
      onValueChange={handleValueChange}
      onInputValueChange={setTypedText}
      width={`${getWidthPx(typedText ?? selected.label, 'list')}px`}
    />
  );
}

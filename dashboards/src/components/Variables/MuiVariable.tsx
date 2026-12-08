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

import type { PopperProps } from '@mui/material';
import { TextField, Popper, Checkbox, Autocomplete, createFilterOptions, Chip, Box } from '@mui/material';
import type { VariableOption } from '@perses-dev/plugin-system';
import { useListVariablePluginValues } from '@perses-dev/plugin-system';
import type { ListVariableDefinition, TextVariableDefinition } from '@perses-dev/spec';
import { DEFAULT_ALL_VALUE } from '@perses-dev/spec';
import type { ReactElement } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { MIN_VARIABLE_WIDTH } from '../../constants';
import { useVariableDefinitionAndState, useVariableDefinitionActions } from '../../context';
import { ListVariableListBoxProvider, ListVariableListBox } from './ListVariableListBox';
import { useListVariableState, variableOptionToVariableValue } from './useListVariableState';
import { getWidthPx } from './variableUtils';
import type { VariableProps } from './variableUtils';

/** MUI implementation, used when no `ComponentsProvider` is mounted. */
export function MuiVariable({ name, source }: VariableProps): ReactElement {
  const ctx = useVariableDefinitionAndState(name, source);
  const kind = ctx.definition?.kind;
  switch (kind) {
    case 'TextVariable':
      return <MuiTextVariable name={name} source={source} />;
    case 'ListVariable':
      return <MuiListVariable name={name} source={source} />;
  }

  return <div>Unsupported Variable Kind: ${kind}</div>;
}

const StyledPopper = (props: PopperProps): ReactElement => (
  <Popper {...props} sx={{ minWidth: 'fit-content' }} placement="bottom-start" />
);

function MuiListVariable({ name, source }: VariableProps): ReactElement {
  const ctx = useVariableDefinitionAndState(name, source);
  const definition = ctx.definition as ListVariableDefinition;
  const variablesOptionsQuery = useListVariablePluginValues(definition);
  const { setVariableValue, setVariableLoading, setVariableOptions } = useVariableDefinitionActions();
  const { selectedOptions, value, loading, options, viewOptions } = useListVariableState(
    definition?.spec,
    ctx.state,
    variablesOptionsQuery,
  );
  const [inputWidth, setInputWidth] = useState(MIN_VARIABLE_WIDTH);
  // Used for multiple value variables, it will not clear variable input when selecting an option
  const [inputValue, setInputValue] = useState('');

  const title = definition?.spec.display?.name ?? name;
  const allowMultiple = definition?.spec.allowMultiple === true;
  const allowAllValue = definition?.spec.allowAllValue === true;

  const filterOptions = createFilterOptions<VariableOption>({});

  const filteredOptions = useMemo(
    () => filterOptions(viewOptions, { inputValue, getOptionLabel: (o) => o.label }),
    [inputValue, viewOptions, filterOptions],
  );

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

  const handleGlobalSelect = useCallback(
    (options: VariableOption[]): void => {
      setVariableValue(name, variableOptionToVariableValue(options), source);
    },
    [name, setVariableValue, source],
  );

  const listBoxProviderValue = useMemo(
    () => ({
      options: viewOptions,
      selectedOptions: selectedOptions as VariableOption[], // Only used when allowMultiple is true => selectedOptions is always an array
      filteredOptions: filteredOptions,
      allowAllValue,
      onChange: handleGlobalSelect,
    }),
    [allowAllValue, filteredOptions, handleGlobalSelect, selectedOptions, viewOptions],
  );

  const autocompleteComponent = useMemo(() => {
    return (
      <Autocomplete
        disablePortal
        loading={loading}
        disableCloseOnSelect={allowMultiple}
        multiple={allowMultiple}
        fullWidth
        limitTags={3}
        size="small"
        disableClearable
        slotProps={{ listbox: { component: allowMultiple ? ListVariableListBox : undefined } }}
        slots={{ popper: StyledPopper }}
        sx={{
          '& .MuiInputBase-root': {
            minHeight: '38px',
          },
          '& .MuiAutocomplete-tag': {
            margin: '1px 2px', // Default margin of 2px (Y axis) make min height of the autocomplete 40px
          },
        }}
        filterOptions={filterOptions}
        options={viewOptions}
        value={selectedOptions}
        onChange={(_, value) => {
          if ((value === null || (Array.isArray(value) && value.length === 0)) && allowAllValue) {
            setVariableValue(name, DEFAULT_ALL_VALUE, source);
          } else {
            setVariableValue(name, variableOptionToVariableValue(value as VariableOption), source);
          }
        }}
        inputValue={allowMultiple ? inputValue : undefined}
        onInputChange={(_, newInputValue) => {
          if (!allowMultiple) {
            setInputWidth(getWidthPx(newInputValue, 'list'));
          }
        }}
        onBlur={() => {
          if (allowMultiple) {
            setInputValue('');
          }
        }}
        renderInput={(params) => {
          return allowMultiple ? (
            <TextField {...params} label={title} onChange={(e) => setInputValue(e.target.value)} />
          ) : (
            <TextField {...params} label={title} style={{ width: `${inputWidth}px` }} />
          );
        }}
        renderOption={(props, option, { selected }) => {
          const { key, ...optionProps } = props;
          return (
            <li key={key} {...optionProps} style={{ padding: 0 }}>
              <Checkbox style={{ marginRight: 8 }} checked={selected} />
              {option.label}
            </li>
          );
        }}
        renderTags={(value, getTagProps, ownerState) => {
          // When focused, if there are too much value selected, it will use all screen place. Putting limit to 200px (~6 lines of chips)
          if (ownerState.focused) {
            return (
              <Box sx={{ maxHeight: 200, overflowY: 'auto' }}>
                {value.map((option, index) => (
                  <Chip {...getTagProps({ index })} key={option.value} label={option.label} size="small" />
                ))}
              </Box>
            );
          }

          const limitTags: number | undefined = ownerState.limitTags;
          const numTags: number = value.length;

          return (
            <>
              {value.slice(0, limitTags).map((option, index) => (
                <Chip {...getTagProps({ index })} key={option.value} label={option.label} size="small" />
              ))}

              {limitTags && numTags > limitTags && ` +${numTags - limitTags}`}
            </>
          );
        }}
      />
    );
  }, [
    allowAllValue,
    allowMultiple,
    filterOptions,
    inputValue,
    inputWidth,
    loading,
    name,
    selectedOptions,
    setVariableValue,
    source,
    title,
    viewOptions,
  ]);

  if (allowMultiple) {
    return (
      <ListVariableListBoxProvider value={listBoxProviderValue}>{autocompleteComponent}</ListVariableListBoxProvider>
    );
  }

  return autocompleteComponent;
}

function MuiTextVariable({ name, source }: VariableProps): ReactElement {
  const ctx = useVariableDefinitionAndState(name, source);
  const state = ctx.state;
  const definition = ctx.definition as TextVariableDefinition;
  const [tempValue, setTempValue] = useState(state?.value ?? '');
  const inputWidth = getWidthPx(tempValue as string, 'text');
  const [previousValue, setPreviousValue] = useState(state?.value);
  const { setVariableValue } = useVariableDefinitionActions();

  if (previousValue !== state?.value) {
    setPreviousValue(state?.value);
    setTempValue(state?.value ?? '');
  }

  return (
    <TextField
      title={tempValue as string}
      value={tempValue}
      onChange={(e) => {
        setTempValue(e.target.value);
      }}
      onBlur={() => setVariableValue(name, tempValue, source)}
      placeholder={name}
      label={definition?.spec.display?.name ?? name}
      slotProps={{
        input: {
          readOnly: definition?.spec.constant ?? false,
        },
      }}
      sx={{
        width: `${inputWidth}px`,
        '& .MuiInputBase-root': {
          minHeight: '38px',
        },
        '& .MuiInputBase-input': {
          textOverflow: 'ellipsis',
        },
      }}
    />
  );
}

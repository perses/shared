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
import type { TextVariableDefinition } from '@perses-dev/spec';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { useVariableDefinitionAndState, useVariableDefinitionActions } from '../../context';
import { getWidthPx, TEXT_VARIABLE_SLOT_PROPS } from './variableUtils';
import type { VariableProps } from './variableUtils';

export function TextVariable({ name, source }: VariableProps): ReactElement {
  const {
    components: { TextField },
  } = useComponents();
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
      onChange={(e) => setTempValue(e.target.value)}
      onBlur={() => setVariableValue(name, tempValue, source)}
      placeholder={name}
      label={definition?.spec.display?.name ?? name}
      labelPlacement="notched"
      readOnly={definition?.spec.constant ?? false}
      size="sm"
      width={`${inputWidth}px`}
      slotProps={TEXT_VARIABLE_SLOT_PROPS}
    />
  );
}

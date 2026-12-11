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

import { useNextComponents } from '@perses-dev/components/next';
import type { ReactElement } from 'react';

import { useVariableDefinitionAndState } from '../../context';
import { ListVariable } from './ListVariable';
import { MuiListVariable, MuiTextVariable } from './MuiVariable';
import { TextVariable } from './TextVariable';
import type { VariableProps } from './variableUtils';

export { useListVariableState } from './useListVariableState';

/**
 * Renders the input for a dashboard variable.
 *
 * When a `ComponentsProvider` is mounted, it renders with the next `Select` and `TextField` the host registered there,
 * so the host decides which implementation is used. Until the host mounts one, it keeps the previous MUI implementation.
 *
 * With the next components, the All value of a multiple list variable stands alone: picking it replaces the other
 * values and picking another value replaces it.
 */
export function Variable({ name, source }: VariableProps): ReactElement {
  const hasNextComponents = useNextComponents() !== undefined;
  const kind = useVariableDefinitionAndState(name, source).definition?.kind;
  switch (kind) {
    case 'TextVariable':
      return hasNextComponents ? (
        <TextVariable name={name} source={source} />
      ) : (
        <MuiTextVariable name={name} source={source} />
      );
    case 'ListVariable':
      return hasNextComponents ? (
        <ListVariable name={name} source={source} />
      ) : (
        <MuiListVariable name={name} source={source} />
      );
  }

  return <div>Unsupported Variable Kind: {kind}</div>;
}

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
import { MuiVariable } from './MuiVariable';
import { TextVariable } from './TextVariable';
import type { VariableProps } from './variableUtils';

/** Renders the `next` version when a `ComponentsProvider` is mounted, otherwise the MUI one. */
export function Variable(props: VariableProps): ReactElement {
  const hasNextComponents = useNextComponents() !== undefined;
  return hasNextComponents ? <NextVariable {...props} /> : <MuiVariable {...props} />;
}

function NextVariable({ name, source }: VariableProps): ReactElement {
  const ctx = useVariableDefinitionAndState(name, source);
  const kind = ctx.definition?.kind;
  switch (kind) {
    case 'TextVariable':
      return <TextVariable name={name} source={source} />;
    case 'ListVariable':
      return <ListVariable name={name} source={source} />;
  }

  return <div>Unsupported Variable Kind: ${kind}</div>;
}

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

import { useContext, useMemo } from 'react';
import type { ReactElement } from 'react';

import { ComponentsContext } from './ComponentsContext';
import type {
  PersesComponents,
  PersesIcons,
  ComponentsContextValue,
  ComponentsProviderProps,
} from './ComponentsContext';

export type { PersesComponents, PersesIcons, ComponentsContextValue, ComponentsProviderProps };

export function ComponentsProvider({ children, components, icons }: ComponentsProviderProps): ReactElement {
  const value = useMemo(() => ({ components, icons }), [components, icons]);

  return <ComponentsContext.Provider value={value}>{children}</ComponentsContext.Provider>;
}

export function useComponents(): ComponentsContextValue {
  const ctx = useContext(ComponentsContext);
  if (ctx === undefined) {
    throw new Error('No ComponentsContext found. Did you forget a ComponentsProvider?');
  }
  return ctx;
}

/**
 * Like `useComponents`, but returns `undefined` instead of throwing when no `ComponentsProvider` is mounted. Library
 * components migrating to the next components use it to render with the components the host registered once a
 * provider is mounted, and keep their previous implementation until then.
 */
export function useNextComponents(): ComponentsContextValue | undefined {
  return useContext(ComponentsContext);
}

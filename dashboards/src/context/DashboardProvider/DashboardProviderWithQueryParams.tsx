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

import type { ReactElement } from 'react';
import { useCallback } from 'react';
import { JsonParam, StringParam, useQueryParam } from 'use-query-params';

import type { DashboardProviderProps } from './DashboardProvider';
import { DashboardProvider } from './DashboardProvider';

export function DashboardProviderWithQueryParams({ children, initialState }: DashboardProviderProps): ReactElement {
  const [viewPanelRef, setViewPanelRef] = useQueryParam('viewPanelRef', JsonParam);
  const [tab, setTabParam] = useQueryParam('tab', StringParam);
  const setTab = useCallback((name: string | undefined) => setTabParam(name, 'replaceIn'), [setTabParam]);

  return (
    <DashboardProvider
      initialState={{
        ...initialState,
        viewPanelRef: viewPanelRef ?? undefined, // viewPanelRef can be null, forcing to undefined
        setViewPanelRef: setViewPanelRef,
        initialTab: tab ?? undefined, // tab can be null, forcing to undefined
        setTab,
      }}
    >
      {children}
    </DashboardProvider>
  );
}

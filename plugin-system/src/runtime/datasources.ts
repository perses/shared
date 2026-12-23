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

import type { DatasourceSelector, DatasourceSpec } from '@perses-dev/spec';
import type { UseQueryResult } from '@tanstack/react-query';
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext } from 'react';

export interface DatasourceStore {
  /**
   * Project whose datasources are listed alongside global ones. Undefined for a global-only scope.
   */
  project?: string;

  // TODO: Do we even need this method?
  getDatasource(selector: DatasourceSelector): Promise<DatasourceSpec>;

  /**
   * Gets a cached datasource spec synchronously if available.
   * Used by variable dependency resolution to avoid async calls in dependsOn().
   * Returns undefined if the spec is not cached.
   */
  getDatasourceSpecSync?(selector: DatasourceSelector): DatasourceSpec | undefined;

  /**
   * Given a DatasourceSelector, gets a `Client` object from the corresponding Datasource plugin.
   */
  getDatasourceClient<Client>(selector: DatasourceSelector): Promise<Client>;

  /**
   * Gets a list of datasource selection items for a plugin kind.
   */
  listDatasourceSelectItems(datasourcePluginName: string): Promise<DatasourceSelectItemGroup[]>;

  /**
   * Gets the list of datasources defined in the dashboard
   */
  getLocalDatasources(): Record<string, DatasourceSpec>;

  /**
   * Sets the list of datasources defined in the dashboard
   */
  setLocalDatasources(datasources: Record<string, DatasourceSpec>): void;

  /**
   * Gets the list of datasources that are available in the dashboard (i.e. dashboards that have been created on the server side that we can use).
   */
  getSavedDatasources(): Record<string, DatasourceSpec>;

  /**
   * Sets the list of datasources that are saved in the dashboard
   */
  setSavedDatasources(datasources: Record<string, DatasourceSpec>): void;
}

export interface DatasourceSelectItemGroup {
  group?: string;
  editLink?: string;
  items: DatasourceSelectItem[];
}

export interface DatasourceSelectItem {
  name: string;
  overridden?: boolean;
  overriding?: boolean;
  saved?: boolean;
  selector: DatasourceSelectItemSelector;
}

/**
 * Datasource Selector used by the frontend only to differentiate datasources coming from different group.
 */
export interface DatasourceSelectItemSelector extends DatasourceSelector {
  /**
   * Group of the datasource.
   * Omit it if you don't store datasource by group.
   */
  group?: string;
}

export const DatasourceStoreContext = createContext<DatasourceStore | undefined>(undefined);

export function useDatasourceStore(): DatasourceStore {
  const ctx = useContext(DatasourceStoreContext);
  if (ctx === undefined) {
    throw new Error('No DatasourceStoreContext found. Did you forget a Provider?');
  }
  return ctx;
}

/**
 * Lists all available Datasource selection items for a given datasource plugin kind.
 * Returns a list, with all information that can be used in a datasource selection context (group, name, selector, kind, ...)
 */
export function useListDatasourceSelectItems(
  datasourcePluginName: string,
  project?: string,
): UseQueryResult<DatasourceSelectItemGroup[]> {
  const store = useDatasourceStore();
  // Results are scoped by the store's project; the explicit parameter only remains as a fallback discriminator.
  return useQuery<DatasourceSelectItemGroup[]>({
    queryKey: ['listDatasourceSelectItems', datasourcePluginName, store.project ?? project],
    queryFn: () => store.listDatasourceSelectItems(datasourcePluginName),
  });
}

/**
 * Gets the client for the selector in the current project. While a new client loads, callers
 * must wait for it before sending requests.
 */
export function useDatasourceClient<Client>(selector: DatasourceSelector): UseQueryResult<Client> {
  const store = useDatasourceStore();
  return useQuery<Client>({
    queryKey: ['getDatasourceClient', selector, store.project],
    queryFn: () => store.getDatasourceClient<Client>(selector),
    // A host using keepPreviousData would otherwise send requests to the previous datasource.
    placeholderData: undefined,
  });
}

export function useDatasource(selector: DatasourceSelector): UseQueryResult<DatasourceSpec> {
  const store = useDatasourceStore();
  return useQuery<DatasourceSpec>({
    queryKey: ['getDatasource', selector],
    queryFn: () => store.getDatasource(selector),
  });
}

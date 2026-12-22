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

import type { DashboardKind, DashboardResource, ProjectMetadata } from '@perses-dev/client';
import { usePlugin, usePluginRegistry } from '@perses-dev/plugin-system';
import type { Display, DurationString, DatasourceSpec } from '@perses-dev/spec';
import type { ReactElement, ReactNode } from 'react';
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createStore } from 'zustand';
import type { StoreApi } from 'zustand';
import { devtools } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { shallow } from 'zustand/shallow';
import { useStoreWithEqualityFn } from 'zustand/traditional';

import { DEFAULT_REFRESH_INTERVAL } from '../../constants';
import { createPanelDefinition } from './common';
import type { DeletePanelGroupSlice } from './delete-panel-group-slice';
import { createDeletePanelGroupSlice } from './delete-panel-group-slice';
import type { DeletePanelSlice } from './delete-panel-slice';
import { createDeletePanelSlice } from './delete-panel-slice';
import type { DiscardChangesConfirmationDialogSlice } from './discard-changes-dialog-slice';
import { createDiscardChangesDialogSlice } from './discard-changes-dialog-slice';
import type { DuplicatePanelSlice } from './duplicate-panel-slice';
import { createDuplicatePanelSlice } from './duplicate-panel-slice';
import type { EditJsonDialogSlice } from './edit-json-dialog-slice';
import { createEditJsonDialogSlice } from './edit-json-dialog-slice';
import type { LinksSlice } from './links-slice';
import { createLinksSlice } from './links-slice';
import type { PanelEditorSlice } from './panel-editor-slice';
import { createPanelEditorSlice } from './panel-editor-slice';
import type { PanelGroupEditorSlice } from './panel-group-editor-slice';
import { createPanelGroupEditorSlice } from './panel-group-editor-slice';
import type { PanelGroupSlice } from './panel-group-slice';
import { convertLayoutsToPanelGroups, createPanelGroupSlice } from './panel-group-slice';
import type { PanelSlice } from './panel-slice';
import { createPanelSlice } from './panel-slice';
import type { SaveChangesConfirmationDialogSlice } from './save-changes-dialog-slice';
import { createSaveChangesDialogSlice } from './save-changes-dialog-slice';
import type { TabsSlice } from './tabs-slice';
import { createTabsSlice, getUrlTab } from './tabs-slice';
import type { ViewPanelSlice, VirtualPanelRef } from './view-panel-slice';
import { createViewPanelSlice } from './view-panel-slice';

export interface DashboardStoreState
  extends
    PanelGroupSlice,
    TabsSlice,
    PanelSlice,
    PanelGroupEditorSlice,
    DeletePanelGroupSlice,
    PanelEditorSlice,
    DeletePanelSlice,
    DiscardChangesConfirmationDialogSlice,
    DuplicatePanelSlice,
    EditJsonDialogSlice,
    SaveChangesConfirmationDialogSlice,
    ViewPanelSlice,
    LinksSlice {
  isEditMode: boolean;
  setEditMode: (isEditMode: boolean) => void;
  setDashboard: (dashboard: DashboardResource) => void;
  setMetadata: (metadata: ProjectMetadata | ((prev: ProjectMetadata) => ProjectMetadata)) => void;
  kind: DashboardKind;
  metadata: ProjectMetadata;
  duration: DurationString;
  timezone?: string;
  refreshInterval: DurationString;
  display?: Display;
  datasources?: Record<string, DatasourceSpec>;
  ttl?: DurationString;
  repeatVariableMaxValues: number;
}

export const DashboardContext = createContext<StoreApi<DashboardStoreState> | undefined>(undefined);

export function useDashboardStore<T>(selector: (state: DashboardStoreState) => T): T {
  const store = useContext(DashboardContext);
  if (store === undefined) {
    throw new Error('No DashboardContext found. Did you forget a Provider?');
  }
  return useStoreWithEqualityFn(store, selector, shallow);
}

const EMPTY_DASHBOARD_REF = { project: '', name: '' };

function subscribeNothing(): () => void {
  return () => {};
}

/** Project and name of the open dashboard. Empty when no dashboard provider is mounted. */
export function useCurrentDashboardRef(): { project: string; name: string } {
  const store = useContext(DashboardContext);
  const cache = useRef(EMPTY_DASHBOARD_REF);
  return useSyncExternalStore(
    store === undefined ? subscribeNothing : store.subscribe,
    () => readDashboardRef(store, cache),
    () => EMPTY_DASHBOARD_REF,
  );
}

function readDashboardRef(
  store: StoreApi<DashboardStoreState> | undefined,
  cache: { current: { project: string; name: string } },
): { project: string; name: string } {
  if (store === undefined) {
    return EMPTY_DASHBOARD_REF;
  }
  const { project, name } = store.getState().metadata;
  const prev = cache.current;
  if (prev.project === project && prev.name === name) {
    return prev;
  }
  const next = { project, name };
  cache.current = next;
  return next;
}

export interface DashboardStoreProps {
  dashboardResource: DashboardResource;
  isEditMode?: boolean;
  viewPanelRef?: VirtualPanelRef;
  setViewPanelRef?: (viewPanelRef: VirtualPanelRef | undefined) => void;
  /** Maximum number of values rendered per repeat variable. 0 disables the limit. @default 0 */
  repeatVariableMaxValues?: number;
  /** Name of the tab to display, e.g. from the URL. */
  initialTab?: string;
  /** Called with the tab to write in the URL when the displayed tab changes (undefined in grid mode). */
  setTab?: (name: string | undefined) => void;
}

export interface DashboardProviderProps {
  initialState: DashboardStoreProps;
  children?: ReactNode;
}

export function DashboardProvider(props: DashboardProviderProps): ReactElement {
  // Prevent calling createDashboardStore every time it rerenders
  const [store] = useState(() => initStore(props));

  // load plugin to retrieve initial spec if default panel kind is defined
  const { defaultPluginKinds } = usePluginRegistry();
  const defaultPanelKind = defaultPluginKinds?.['Panel'] ?? '';
  const { data: plugin } = usePlugin('Panel', defaultPanelKind);
  const { viewPanelRef, initialTab, setTab } = props.initialState;

  useEffect(() => {
    if (plugin === undefined) return;
    const defaultPanelSpec = plugin.createInitialOptions ? plugin.createInitialOptions() : {};
    // set default panel kind, spec, and queries for add panel editor
    store.setState({
      initialValues: {
        panelDefinition: createPanelDefinition(defaultPanelKind, defaultPanelSpec),
      },
    });
  }, [plugin, store, defaultPanelKind]);

  // Declared before the effect applying the URL, so a viewed panel's tab is written on load.
  const urlTab = useRef(initialTab);
  useEffect(() => {
    if (setTab === undefined) return;
    return store.subscribe((state, previous) => {
      if (state.activeTabId === previous.activeTabId && state.tabs === previous.tabs) return;
      const nextUrlTab = getUrlTab(state, urlTab.current);
      if (nextUrlTab !== urlTab.current) {
        urlTab.current = nextUrlTab;
        setTab(nextUrlTab);
      }
    });
  }, [store, setTab]);

  const appliedTab = useRef<{ name: string | undefined } | undefined>(undefined);
  useEffect(() => {
    urlTab.current = initialTab;
    if (appliedTab.current === undefined || appliedTab.current.name !== initialTab) {
      store.getState().setActiveTabFromName(initialTab);
      appliedTab.current = { name: initialTab };
    }
    store.getState().setViewPanelFromRef(viewPanelRef);
  }, [store, initialTab, viewPanelRef]);

  // Bridge dashboard.spec.queryBatching.mode → plugin-system batch coalescing.
  useEffect(() => {
    const spec = props.initialState.dashboardResource?.spec as
      | { queryBatching?: { mode?: string } }
      | undefined;
    const mode = spec?.queryBatching?.mode;
    const w = window as unknown as { __PERSES_DASHBOARD_QUERY_BATCHING_MODE__?: string };
    if (mode) {
      w.__PERSES_DASHBOARD_QUERY_BATCHING_MODE__ = mode;
    } else {
      delete w.__PERSES_DASHBOARD_QUERY_BATCHING_MODE__;
    }
    return () => {
      delete w.__PERSES_DASHBOARD_QUERY_BATCHING_MODE__;
    };
  }, [props.initialState.dashboardResource]);

  return (
    <DashboardContext.Provider value={store as StoreApi<DashboardStoreState>}>
      {props.children}
    </DashboardContext.Provider>
  );
}

function initStore(props: DashboardProviderProps): StoreApi<DashboardStoreState> {
  const {
    initialState: {
      dashboardResource,
      isEditMode,
      viewPanelRef,
      setViewPanelRef,
      repeatVariableMaxValues = 0,
      initialTab,
    },
  } = props;

  const {
    kind,
    metadata,
    spec: {
      display,
      timezone,
      duration,
      refreshInterval = DEFAULT_REFRESH_INTERVAL,
      datasources,
      layouts = [],
      panels = {},
    },
  } = dashboardResource;

  const links = dashboardResource.spec.links ?? [];

  const ttl = 'ttl' in dashboardResource.spec ? (dashboardResource.spec.ttl as DurationString) : undefined;

  // Converted once for both slices, as tabs reference the IDs of the panel groups.
  const initialLayoutState = convertLayoutsToPanelGroups(layouts);

  const store = createStore<DashboardStoreState>()(
    immer(
      devtools((...args) => {
        const [set] = args;
        return {
          /* Groups */
          ...createPanelGroupSlice(initialLayoutState)(...args),
          ...createTabsSlice(initialLayoutState, { initialTab })(...args),
          ...createPanelGroupEditorSlice(...args),
          ...createDeletePanelGroupSlice(...args),
          /* Panels */
          ...createPanelSlice(panels)(...args),
          ...createPanelEditorSlice()(...args),
          ...createDeletePanelSlice()(...args),
          ...createDuplicatePanelSlice()(...args),
          ...createViewPanelSlice(viewPanelRef, setViewPanelRef)(...args),
          /* Links */
          ...createLinksSlice(links)(...args),
          /* General */
          ...createDiscardChangesDialogSlice(...args),
          ...createEditJsonDialogSlice(...args),
          ...createSaveChangesDialogSlice(...args),
          kind,
          metadata,
          display,
          timezone,
          duration,
          refreshInterval,
          datasources,
          ttl,
          repeatVariableMaxValues,
          isEditMode: !!isEditMode,
          setEditMode: (isEditMode: boolean): void => {
            set({ isEditMode });
          },
          setDashboard: ({
            kind,
            metadata,
            spec: {
              display,
              panels = {},
              layouts = [],
              duration,
              refreshInterval,
              datasources = {},
              links = [],
              timezone,
            },
          }): void => {
            set((state) => {
              state.kind = kind;
              state.metadata = metadata;
              state.display = display;
              state.timezone = timezone;
              state.panels = panels;
              const { panelGroups, panelGroupOrder, tabs, activeTabId, defaultTab } =
                convertLayoutsToPanelGroups(layouts);
              const previousActiveTabName = state.tabs?.find((tab) => tab.id === state.activeTabId)?.name;
              state.panelGroups = panelGroups;
              state.panelGroupOrder = panelGroupOrder;
              state.tabs = tabs;
              state.activeTabId = tabs?.find((tab) => tab.name === previousActiveTabName)?.id ?? activeTabId;
              state.defaultTab = defaultTab;
              state.duration = duration;
              state.refreshInterval = refreshInterval ?? DEFAULT_REFRESH_INTERVAL;
              state.datasources = datasources;
              state.links = links;
              // TODO: add ttl here to e.g allow edition from JSON view, but probably requires quite some refactoring
            });
          },
          setMetadata: (metadata): void => {
            set((state) => {
              state.metadata = typeof metadata === 'function' ? metadata(state.metadata) : metadata;
            });
          },
        };
      }),
    ),
  );

  return store;
}

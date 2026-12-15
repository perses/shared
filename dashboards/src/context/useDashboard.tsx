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

import type { DashboardResource } from '@perses-dev/client';
import type { PanelGroupId } from '@perses-dev/plugin-system';
import type { DashboardSpec, DurationString, GridDefinition, TabItemDefinition } from '@perses-dev/spec';
import { createPanelRef } from '@perses-dev/spec';

import type { DashboardTabDefinition, PanelGroupDefinition } from '../model';
import { useAnnotationActions, useAnnotationSpecs } from './AnnotationProvider';
import { useDashboardStore } from './DashboardProvider';
import { useVariableDefinitionActions, useVariableDefinitions } from './VariableProvider';

type DashboardType = Omit<DashboardResource, 'spec'> & { spec: DashboardSpec & { ttl?: DurationString } };
export function useDashboard(): {
  dashboard: DashboardType;
  setDashboard: (dashboardResource: DashboardResource) => void;
} {
  const {
    panels,
    panelGroups,
    panelGroupOrder,
    tabs,
    defaultTab,
    setDashboard: setDashboardResource,
    kind,
    metadata,
    display,
    timezone,
    duration,
    refreshInterval,
    datasources,
    links,
    ttl,
  } = useDashboardStore(
    ({
      panels,
      panelGroups,
      panelGroupOrder,
      tabs,
      defaultTab,
      setDashboard,
      kind,
      metadata,
      timezone,
      display,
      duration,
      refreshInterval,
      datasources,
      links,
      ttl,
    }) => ({
      panels,
      panelGroups,
      panelGroupOrder,
      tabs,
      defaultTab,
      setDashboard,
      kind,
      metadata,
      timezone,
      display,
      duration,
      refreshInterval,
      datasources,
      links,
      ttl,
    }),
  );
  const { setVariableDefinitions } = useVariableDefinitionActions();
  const { setAnnotationSpecs } = useAnnotationActions();
  const variables = useVariableDefinitions();
  const annotations = useAnnotationSpecs();
  const layouts = convertPanelGroupsToLayouts(panelGroups, panelGroupOrder, tabs, defaultTab);

  const dashboard: DashboardType =
    kind === 'Dashboard'
      ? {
          kind,
          metadata,
          spec: {
            display,
            panels,
            layouts,
            variables,
            annotations,
            duration,
            timezone,
            refreshInterval,
            datasources,
            links,
          },
        }
      : {
          kind,
          metadata,
          spec: {
            display,
            panels,
            layouts,
            variables,
            annotations,
            duration,
            refreshInterval,
            datasources,
            links,
            ttl,
          },
        };

  const setDashboard = (dashboardResource: DashboardResource): void => {
    setVariableDefinitions(dashboardResource.spec.variables);
    if (dashboardResource.spec.annotations) {
      setAnnotationSpecs(dashboardResource.spec.annotations);
    }
    setDashboardResource(dashboardResource);
  };

  return {
    dashboard,
    setDashboard,
  };
}

function convertPanelGroupsToLayouts(
  panelGroups: Record<number, PanelGroupDefinition>,
  panelGroupOrder: PanelGroupId[],
  tabs: DashboardTabDefinition[] | undefined,
  defaultTab: string | undefined,
): DashboardSpec['layouts'] {
  const toGrids = (order: PanelGroupId[]): GridDefinition[] =>
    order.map((groupOrderId) => {
      const group = panelGroups[groupOrderId];
      if (group === undefined) {
        throw new Error('panel group not found');
      }
      return convertPanelGroupToGrid(group);
    });

  if (tabs === undefined) {
    return toGrids(panelGroupOrder);
  }
  const toTabItem = ({
    name,
    display,
    panelGroupOrder: tabPanelGroupOrder,
  }: DashboardTabDefinition): TabItemDefinition => ({
    name,
    ...(display !== undefined && { display }),
    layouts: toGrids(tabPanelGroupOrder),
  });
  const [firstTab, ...otherTabs] = tabs;
  if (firstTab === undefined) {
    throw new Error('A dashboard using the tabs layout must have at least one tab');
  }
  return [
    {
      kind: 'Tabs',
      spec: {
        tabs: [toTabItem(firstTab), ...otherTabs.map(toTabItem)],
        ...(defaultTab !== undefined && { defaultTab }),
      },
    },
  ];
}

function convertPanelGroupToGrid(group: PanelGroupDefinition): GridDefinition {
  const { title, isCollapsed, repeatVariable, visibility, itemLayouts, itemPanelKeys } = group;
  let display = undefined;
  if (title || isCollapsed !== undefined) {
    display = {
      title: title ?? '',
      collapse: {
        open: !isCollapsed,
      },
      visibility,
    };
  }
  return {
    kind: 'Grid',
    spec: {
      display,
      items: itemLayouts.map((layout) => {
        const panelKey = itemPanelKeys[layout.i];
        if (panelKey === undefined) {
          throw new Error(`Missing panel key of layout ${layout.i}`);
        }
        return {
          x: layout.x,
          y: layout.y,
          width: layout.w,
          height: layout.h,
          content: createPanelRef(panelKey),
          repeatVariable: layout.repeatVariable,
        };
      }),
      repeatVariable: repeatVariable,
    },
  };
}

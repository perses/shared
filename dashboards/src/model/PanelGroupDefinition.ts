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

import type { PanelEditorValues, PanelGroupId } from '@perses-dev/plugin-system';
import type { Display, Visibility } from '@perses-dev/spec';

export type RepeatVariable = NonNullable<NonNullable<PanelEditorValues['layoutDefinition']>['repeatVariable']>;

/**
 * Panel Group Item Layout ID type. String identifier for items within a panel group.
 */
export type PanelGroupItemLayoutId = string;

/**
 * Uniquely identifies an item in a PanelGroup.
 */
export interface PanelGroupItemId {
  panelGroupId: PanelGroupId;
  panelGroupItemLayoutId: PanelGroupItemLayoutId;
  repeatVariable?: {
    group?: [string, string];
    panel?: [string, string];
  }; // Optional, used for repeated panels and panel groups.
}

/**
 * Base layout properties for positioning and sizing items in a grid.
 * This is a framework-agnostic representation that can be used with various grid systems.
 */
export interface BaseLayout {
  /**
   * Item identifier
   */
  i: string;
  /**
   * X position in grid units
   */
  x: number;
  /**
   * Y position in grid units
   */
  y: number;
  /**
   * Width in grid units
   */
  w: number;
  /**
   * Height in grid units
   */
  h: number;
}

export interface PanelGroupItemLayout extends BaseLayout {
  i: PanelGroupItemLayoutId;
  repeatVariable?: RepeatVariable;
}

/**
 * Definition of a panel group, containing layout and panel information.
 */
export interface PanelGroupDefinition {
  id: PanelGroupId;
  isCollapsed: boolean;
  title?: string;
  repeatedOriginId?: PanelGroupId; // ID of the original panel group from which this repeated group is derived
  repeatVariable?: string; // Optional, used for repeated panel groups
  visibility?: Visibility;
  itemLayouts: PanelGroupItemLayout[];
  itemPanelKeys: Record<PanelGroupItemLayoutId, string>;
}

/**
 * Generated on load, not saved: the saved identifier is the tab `name`.
 */
export type DashboardTabId = number;

/**
 * Panel groups are stored once for the dashboard: a tab only keeps the order of its panel group IDs.
 */
export interface DashboardTabDefinition {
  id: DashboardTabId;
  /** Used in the URL. */
  name: string;
  /** `name` is displayed when not set. */
  display?: Display;
  panelGroupOrder: PanelGroupId[];
}

/**
 * Check if two PanelGroupItemId are equal
 */
export function isPanelGroupItemIdEqual(a?: PanelGroupItemId, b?: PanelGroupItemId): boolean {
  return a?.panelGroupId === b?.panelGroupId && a?.panelGroupItemLayoutId === b?.panelGroupItemLayoutId;
}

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
import React, { createContext, useContext, useMemo, useState } from 'react';

import type { PersesChartsTheme } from '../model';
import type { CursorCoordinates } from '../TimeSeriesTooltip';

export interface ChartsProviderProps {
  chartsTheme: PersesChartsTheme;
  enablePinning?: boolean;
  enableSyncGrouping?: boolean;
  /**
   * Stacking level (CSS z-index) of a pinned chart tooltip. By default, a pinned tooltip stays below
   * the dashboard chrome (panel headers, sticky dashboard header, drawers). Set it when the charts
   * are rendered inside an overlay, such as the panel editor drawer, so a pinned tooltip is not
   * hidden behind that overlay.
   *
   * Use a level just above the overlay, e.g. `theme.zIndex.drawer + 1` for an MUI drawer, and not
   * `theme.zIndex.tooltip`: a pinned tooltip stays open, so it must stay below the dialogs, menus,
   * popovers and snackbars (`theme.zIndex.modal`, `theme.zIndex.snackbar`) opened from the overlay.
   */
  pinnedTooltipZIndex?: number;
  children?: React.ReactNode;
}

export interface SharedChartsState {
  chartsTheme: PersesChartsTheme;
  enablePinning: boolean;
  enableSyncGrouping: boolean;
  /**
   * Stacking level (CSS z-index) of a pinned chart tooltip, see `ChartsProviderProps.pinnedTooltipZIndex`.
   * `undefined` means the default stacking, below the dashboard chrome. Read it with `usePinnedTooltipZIndex`.
   */
  pinnedTooltipZIndex?: number;
  lastTooltipPinnedCoords: CursorCoordinates | null;
  setLastTooltipPinnedCoords: (lastTooltipPinnedCoords: CursorCoordinates | null) => void;
}

export function ChartsProvider(props: ChartsProviderProps): ReactElement {
  const { children, chartsTheme, enablePinning = false, enableSyncGrouping = true, pinnedTooltipZIndex } = props;

  const [lastTooltipPinnedCoords, setLastTooltipPinnedCoords] = useState<CursorCoordinates | null>(null);

  const ctx = useMemo(() => {
    return {
      chartsTheme,
      enablePinning,
      lastTooltipPinnedCoords,
      enableSyncGrouping,
      pinnedTooltipZIndex,
      setLastTooltipPinnedCoords,
    };
  }, [
    chartsTheme,
    enablePinning,
    enableSyncGrouping,
    pinnedTooltipZIndex,
    lastTooltipPinnedCoords,
    setLastTooltipPinnedCoords,
  ]);

  return <ChartsThemeContext.Provider value={ctx}>{children}</ChartsThemeContext.Provider>;
}

export const ChartsThemeContext = createContext<SharedChartsState | undefined>(undefined);

export function useChartsContext(): SharedChartsState {
  const ctx = useContext(ChartsThemeContext);
  if (ctx === undefined) {
    throw new Error('No ChartsThemeContext found. Did you forget a Provider?');
  }
  return ctx;
}

export function useChartsTheme(): PersesChartsTheme {
  const ctx = useChartsContext();
  return ctx.chartsTheme;
}

/**
 * Returns the z-index a pinned chart tooltip must use, set with `ChartsProvider`'s `pinnedTooltipZIndex`,
 * to pass to `getTooltipStyles`. Returns `undefined` for the default stacking, below the dashboard chrome.
 * Unlike `useChartsContext`, it does not throw without a `ChartsProvider`, as tooltips can be rendered
 * without one.
 */
export function usePinnedTooltipZIndex(): number | undefined {
  return useContext(ChartsThemeContext)?.pinnedTooltipZIndex;
}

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

import { createContext, useContext, useEffect } from 'react';

interface PanelHoverLock {
  lock: () => void;
  unlock: () => void;
}

export const PanelHoverLockContext = createContext<PanelHoverLock | undefined>(undefined);

/**
 * Keeps the panel header actions that are only shown on hover visible while `active` is true.
 *
 * A menu opened from those actions is portaled outside of the panel, so moving the pointer to it
 * ends the panel's `:hover` state. The hover lock keeps the action that anchors the menu rendered,
 * because a hidden anchor has no layout box and the menu would be moved to the top-left corner of
 * the page the next time the menu is rendered.
 * Does nothing outside of a panel.
 */
export function usePanelHoverLock(active: boolean): void {
  const panelHoverLock = useContext(PanelHoverLockContext);

  useEffect(() => {
    if (!active || panelHoverLock === undefined) {
      return undefined;
    }
    panelHoverLock.lock();
    return (): void => {
      panelHoverLock.unlock();
    };
  }, [active, panelHoverLock]);
}

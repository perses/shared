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

import { createTheme } from '@mui/material';
import { usePinnedTooltipZIndex } from '@perses-dev/components';
import { TimeRangeProviderBasic, ValidationProvider } from '@perses-dev/plugin-system';
import type { AnnotationSpec, TimeRangeValue } from '@perses-dev/spec';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';

import { AnnotationProvider, DashboardProvider, DatasourceStoreProvider, VariableProvider } from '../../../context';
import { defaultDatasourceProps, getTestDashboard, renderWithContext } from '../../../test';
import { DashboardApp } from '../DashboardApp';

// The panel preview of the drawer is replaced by a probe exposing the z-index its charts give a pinned tooltip.
// The real component imports `@perses-dev/dashboards` itself, which does not resolve in these tests.
vi.mock('../../../components/PanelDrawer/PanelQueriesSharedControls', () => ({
  PanelQueriesSharedControls: PinnedTooltipZIndexProbe,
}));

function PinnedTooltipZIndexProbe(): ReactElement {
  return <div data-testid="pinned-tooltip-z-index">{usePinnedTooltipZIndex() ?? 'default'}</div>;
}

const initialTimeRange: TimeRangeValue = { pastDuration: '30m' };
const initialAnnotationSpecs: AnnotationSpec[] = [];
const dashboardInitialState = { dashboardResource: getTestDashboard(), isEditMode: true };

function renderDashboard(): void {
  renderWithContext(
    <DatasourceStoreProvider {...defaultDatasourceProps}>
      <TimeRangeProviderBasic initialRefreshInterval="0s" initialTimeRange={initialTimeRange}>
        <VariableProvider>
          <AnnotationProvider initialAnnotationSpecs={initialAnnotationSpecs}>
            <DashboardProvider initialState={dashboardInitialState}>
              <ValidationProvider>
                <DashboardApp
                  dashboardResource={getTestDashboard()}
                  isReadonly={false}
                  isVariableEnabled={true}
                  isAnnotationEnabled={true}
                  isDatasourceEnabled={true}
                />
              </ValidationProvider>
            </DashboardProvider>
          </AnnotationProvider>
        </VariableProvider>
      </TimeRangeProviderBasic>
    </DatasourceStoreProvider>,
  );
}

describe('Panel editor drawer', () => {
  it('stacks a pinned tooltip of the preview above the drawer and below its dialogs and menus', async () => {
    renderDashboard();
    userEvent.click(screen.getByLabelText('edit panel CPU'));

    const { zIndex } = createTheme();
    expect(await screen.findByTestId('pinned-tooltip-z-index')).toHaveTextContent(String(zIndex.drawer + 1));
    // Dialogs, menus and popovers opened from the drawer (modal level) stay above a pinned tooltip.
    expect(zIndex.drawer + 1).toBeLessThan(zIndex.modal);
  });
});

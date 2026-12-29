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

import { ThemeProvider, createTheme } from '@mui/material/styles';
import {
  DataQueriesProvider,
  mockPluginRegistry,
  PluginRegistry,
  TimeRangeProviderBasic,
} from '@perses-dev/plugin-system';
import type { LogQueryResult } from '@perses-dev/plugin-system';
import type { Link, PanelDefinition, QueryDefinition } from '@perses-dev/spec';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { VariableProvider } from '../../context';
import { renderWithContext } from '../../test';
import { LinksDisplay } from '../LinksDisplay';
import { Panel } from './Panel';
import { OverflowMenu, PanelActions } from './PanelActions';

const testTheme = createTheme({
  transitions: { create: () => 'none' },
});

const testLinks: Link[] = [
  { url: 'https://example.com/a', name: 'Link A' },
  { url: 'https://example.com/b', name: 'Link B' },
];

describe('OverflowMenu', () => {
  // Regression test for https://github.com/perses/perses/issues/3654
  //
  // On narrow panels, PanelActions collapses actions (including the panel
  // links button) into this OverflowMenu. LinksDisplay itself opens a nested
  // MUI <Menu> on click. OverflowMenu's content wrapper has onClick={handleClose}
  // so that a click on a one-shot action (edit/delete/etc.) closes the overflow
  // afterwards. But a click on the *nested* links button bubbles up to that
  // same handler, closing (and unmounting) OverflowMenu's Popper before the
  // links Menu can render.
  it('opens the nested links menu when the links button is clicked inside it', async () => {
    renderWithContext(
      <ThemeProvider theme={testTheme}>
        <TimeRangeProviderBasic initialTimeRange={{ pastDuration: '1h' }}>
          <VariableProvider initialVariableDefinitions={[]}>
            <DataQueriesProvider definitions={[]}>
              <OverflowMenu title="My Panel">
                <LinksDisplay links={testLinks} variant="panel" />
              </OverflowMenu>
            </DataQueriesProvider>
          </VariableProvider>
        </TimeRangeProviderBasic>
      </ThemeProvider>,
    );

    userEvent.click(screen.getByRole('button', { name: 'show panel actions for My Panel' }));
    await screen.findByRole('button', { name: 'Panel-links' });
    userEvent.click(screen.getByRole('button', { name: 'Panel-links' }));

    expect(await screen.findByRole('menuitem', { name: 'Link A' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Link B' })).toBeInTheDocument();
  });
});

function renderActions(ui: ReactElement): ReturnType<typeof renderWithContext> {
  return renderWithContext(
    <ThemeProvider theme={testTheme}>
      <TimeRangeProviderBasic initialTimeRange={{ pastDuration: '1h' }}>
        <VariableProvider initialVariableDefinitions={[]}>
          <DataQueriesProvider definitions={[]}>{ui}</DataQueriesProvider>
        </VariableProvider>
      </TimeRangeProviderBasic>
    </ThemeProvider>,
  );
}

function RerenderHarness(): ReactElement {
  const [n, setN] = useState(0);
  return (
    <>
      <button onClick={() => setN(n + 1)}>rerender</button>
      <PanelActions title="P" descriptionTooltipId="d" links={testLinks} queryResults={[]} showIcons="always" />
    </>
  );
}

describe('PanelActions links menu', () => {
  it('only shows links with omitted or explicit header placement', async () => {
    const links: Link[] = [
      { url: 'https://example.com/default', name: 'Default header link' },
      { url: 'https://example.com/data', name: 'Data link', placement: 'data' },
      { url: 'https://example.com/header', name: 'Explicit header link', placement: 'header' },
    ];
    renderActions(<PanelActions descriptionTooltipId="d" links={links} queryResults={[]} showIcons="always" />);

    await userEvent.click(screen.getByRole('button', { name: 'Panel-links' }));

    expect(await screen.findByRole('menuitem', { name: 'Default header link' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Explicit header link' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Data link' })).not.toBeInTheDocument();
  });

  it('does not render a link action when all links are placed on panel data', () => {
    const links: Link[] = [{ url: 'https://example.com/data', name: 'Data link', placement: 'data' }];
    renderActions(<PanelActions descriptionTooltipId="d" links={links} queryResults={[]} showIcons="always" />);

    expect(screen.queryByRole('link', { name: 'Data link' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Panel-links' })).not.toBeInTheDocument();
  });

  it('stays open when panel actions rerender', async () => {
    renderActions(<RerenderHarness />);

    userEvent.click(screen.getByRole('button', { name: 'Panel-links' }));
    expect(await screen.findByRole('menuitem', { name: 'Link A' })).toBeInTheDocument();

    userEvent.click(screen.getByRole('button', { name: 'rerender', hidden: true }));
    expect(screen.getByRole('menuitem', { name: 'Link A' })).toBeInTheDocument();
  });
});

describe('PanelActions notices', () => {
  it('shows a notice returned by a log query plugin in the panel header', async () => {
    const warning = 'Log results were truncated';
    const registry = mockPluginRegistry(
      {
        kind: 'LogQuery',
        spec: { name: 'TestLogQuery' },
        plugin: {
          createInitialOptions: () => ({}),
          getLogData: (_spec, { timeRange }) =>
            Promise.resolve<LogQueryResult>({
              logs: { entries: [] },
              timeRange,
              metadata: {
                notices: [{ type: 'warning', message: warning }],
                stats: { linesExamined: 250 },
              },
            }),
        },
      },
      {
        kind: 'Panel',
        spec: { name: 'TestLogPanel' },
        plugin: {
          PanelComponent: () => <div>Log panel</div>,
          createInitialOptions: () => ({}),
          supportedQueryTypes: ['LogQuery'],
        },
      },
    );
    const queries: Array<QueryDefinition<'LogQuery'>> = [
      { kind: 'LogQuery', spec: { plugin: { kind: 'TestLogQuery', spec: {} } } },
    ];
    const definition: PanelDefinition = {
      kind: 'Panel',
      spec: {
        display: { name: 'Logs' },
        plugin: { kind: 'TestLogPanel', spec: {} },
        queries,
      },
    };

    renderWithContext(
      <ThemeProvider theme={testTheme}>
        <PluginRegistry {...registry}>
          <TimeRangeProviderBasic initialTimeRange={{ pastDuration: '1h' }}>
            <VariableProvider initialVariableDefinitions={[]}>
              <DataQueriesProvider definitions={queries}>
                <Panel definition={definition} />
              </DataQueriesProvider>
            </VariableProvider>
          </TimeRangeProviderBasic>
        </PluginRegistry>
      </ThemeProvider>,
    );

    const notice = await screen.findByRole('button', { name: 'panel notices' });
    userEvent.hover(notice);
    expect(await screen.findByRole('tooltip', { name: warning })).toBeInTheDocument();
  });
});

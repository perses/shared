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
import type { DashboardApi, DashboardSummary, ListDashboardsFilters } from '@perses-dev/client';
import {
  BuiltinVariableContext,
  DashboardResourceStoreProvider,
  DataQueriesProvider,
  TimeRangeProviderBasic,
  VariableContext,
} from '@perses-dev/plugin-system';
import type { Link, VariableDefinition } from '@perses-dev/spec';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';

import { AnnotationProvider, DashboardProvider, VariableProvider } from '../../context';
import { getTestDashboard, renderWithContext } from '../../test';
import { PanelHoverLockContext } from '../Panel/panel-hover-lock';
import { LinksDisplay } from './LinksDisplay';

const testTheme = createTheme({
  transitions: { create: () => 'none' },
});

const emptyVariableState = { state: {} };
const emptyBuiltinVariables = { variables: [] };

function deferredSummaries(): {
  promise: Promise<DashboardSummary[]>;
  resolve: (summaries: DashboardSummary[]) => void;
} {
  let resolveSummaries: ((summaries: DashboardSummary[]) => void) | undefined;
  const promise = new Promise<DashboardSummary[]>((resolve) => {
    resolveSummaries = resolve;
  });
  if (resolveSummaries === undefined) {
    throw new Error('pending list was not created');
  }
  return { promise, resolve: resolveSummaries };
}

const multiLinks: Link[] = [
  { name: 'Link A', url: '/explore?q=stack', targetBlank: true },
  { name: 'Link B', url: '/explore?q=pod', targetBlank: true },
  { name: 'Link C', url: '/explore?q=service', targetBlank: true },
];

const lockPanelHover = vi.fn();
const unlockPanelHover = vi.fn();
const panelHoverLock = { lock: lockPanelHover, unlock: unlockPanelHover };

function renderLinks(
  ui: ReactElement,
  variableDefinitions: VariableDefinition[] = [],
): ReturnType<typeof renderWithContext> {
  return renderWithContext(
    <ThemeProvider theme={testTheme}>
      <TimeRangeProviderBasic initialTimeRange={{ pastDuration: '1h' }}>
        <VariableProvider initialVariableDefinitions={variableDefinitions}>
          <DataQueriesProvider definitions={[]}>{ui}</DataQueriesProvider>
        </VariableProvider>
      </TimeRangeProviderBasic>
    </ThemeProvider>,
  );
}

describe('LinksDisplay', () => {
  it('opens a multi-link menu', async () => {
    renderLinks(<LinksDisplay links={multiLinks} variant="panel" />);

    userEvent.click(screen.getByRole('button', { name: 'Panel-links' }));

    expect(await screen.findByRole('menuitem', { name: 'Link A' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Link B' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Link C' })).toBeInTheDocument();
  });

  it('uses a unique button id for each instance', () => {
    const { container } = renderLinks(
      <>
        <LinksDisplay links={multiLinks} variant="panel" />
        <LinksDisplay links={multiLinks} variant="panel" />
      </>,
    );
    const buttons = container.querySelectorAll('button[id^="panel-links-button-"]');
    expect(buttons.length).toBe(2);
    expect(buttons[0]?.id).not.toBe(buttons[1]?.id);
  });

  it('keeps the panel hover locked while the menu is open', async () => {
    lockPanelHover.mockClear();
    unlockPanelHover.mockClear();
    renderLinks(
      <PanelHoverLockContext.Provider value={panelHoverLock}>
        <LinksDisplay links={multiLinks} variant="panel" />
      </PanelHoverLockContext.Provider>,
    );

    userEvent.click(screen.getByRole('button', { name: 'Panel-links' }));
    await screen.findByRole('menuitem', { name: 'Link A' });
    expect(lockPanelHover).toHaveBeenCalledTimes(1);

    userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('menuitem', { name: 'Link A' })).not.toBeInTheDocument();
    });
    expect(unlockPanelHover).toHaveBeenCalledTimes(1);
  });

  describe('empty URLs', () => {
    it('does not render URL links with an empty URL', () => {
      const { container } = renderLinks(
        <LinksDisplay
          links={[
            { name: 'Empty', url: '' },
            { name: 'Blank', url: '  ' },
          ]}
          variant="dashboard"
        />,
      );

      expect(container).toBeEmptyDOMElement();
    });
  });

  describe('link URL sanitization', () => {
    const javascriptUrl = 'javascript:alert(document.domain)';

    it('does not set an href on a dashboard link chip with a javascript: URL', () => {
      renderLinks(
        <LinksDisplay
          links={[
            { name: 'Safe', url: 'https://perses.dev' },
            { name: 'Unsafe', url: javascriptUrl },
          ]}
          variant="dashboard"
        />,
      );

      expect(screen.getByText('Safe').closest('a')).toHaveAttribute('href', 'https://perses.dev');
      expect(screen.getByText('Unsafe').closest('a')).not.toHaveAttribute('href');
    });

    it('does not set an href on a panel link button with a javascript: URL', () => {
      renderLinks(<LinksDisplay links={[{ name: 'Unsafe', url: javascriptUrl }]} variant="panel" />);

      expect(screen.getByRole('button', { name: 'Unsafe' })).not.toHaveAttribute('href');
    });

    it('sets the href on a panel link button with a safe URL', () => {
      renderLinks(<LinksDisplay links={[{ name: 'Safe', url: '/explore' }]} variant="panel" />);

      expect(screen.getByRole('link', { name: 'Safe' })).toHaveAttribute('href', '/explore');
    });

    it('does not set an href on a link menu item with a javascript: URL', async () => {
      renderLinks(
        <LinksDisplay
          links={[
            { name: 'Safe', url: '/explore' },
            { name: 'Unsafe', url: javascriptUrl },
          ]}
          variant="panel"
        />,
      );

      userEvent.click(screen.getByRole('button', { name: 'Panel-links' }));

      expect(await screen.findByRole('menuitem', { name: 'Safe' })).toHaveAttribute('href', '/explore');
      expect(screen.getByRole('menuitem', { name: 'Unsafe' })).not.toHaveAttribute('href');
    });

    it('does not set an href when a variable resolves to a javascript: URL', () => {
      renderLinks(<LinksDisplay links={[{ name: 'Unsafe', url: '$target' }]} variant="dashboard" />, [
        { kind: 'TextVariable', spec: { name: 'target', value: javascriptUrl } },
      ]);

      expect(screen.getByText('Unsafe').closest('a')).not.toHaveAttribute('href');
    });

    it('does not set an href on a javascript: URL when variables are not rendered', () => {
      renderLinks(
        <LinksDisplay links={[{ name: 'Unsafe', url: javascriptUrl, renderVariables: false }]} variant="dashboard" />,
      );

      expect(screen.getByText('Unsafe').closest('a')).not.toHaveAttribute('href');
    });

    it('keeps the interpolated URL when a variable resolves to a safe URL', () => {
      renderLinks(<LinksDisplay links={[{ name: 'Safe', url: '$target/docs' }]} variant="dashboard" />, [
        { kind: 'TextVariable', spec: { name: 'target', value: 'https://perses.dev' } },
      ]);

      expect(screen.getByText('Safe').closest('a')).toHaveAttribute('href', 'https://perses.dev/docs');
    });

    it('explains why a link is disabled when hovering over it', async () => {
      renderLinks(<LinksDisplay links={[{ name: 'Unsafe', url: javascriptUrl }]} variant="dashboard" />);

      userEvent.hover(screen.getByText('Unsafe'));

      expect(
        await screen.findByText(
          `This link is disabled because its URL uses a scheme that is not allowed: ${javascriptUrl}`,
        ),
      ).toBeInTheDocument();
    });

    it('leaves a URL unchanged when keepTime and includeVariables are off', () => {
      renderLinks(<LinksDisplay links={[{ name: 'Docs', url: 'https://perses.dev/docs' }]} variant="dashboard" />, [
        { kind: 'TextVariable', spec: { name: 'env', value: 'prod' } },
      ]);

      expect(screen.getByText('Docs').closest('a')).toHaveAttribute('href', 'https://perses.dev/docs');
    });

    it('appends the time range only when keepTime is set', () => {
      renderLinks(
        <LinksDisplay links={[{ name: 'Docs', url: 'https://perses.dev/docs', keepTime: true }]} variant="dashboard" />,
        [{ kind: 'TextVariable', spec: { name: 'env', value: 'prod' } }],
      );

      expect(screen.getByText('Docs').closest('a')).toHaveAttribute('href', 'https://perses.dev/docs?start=1h');
    });

    it('appends variables only when includeVariables is set', () => {
      renderLinks(
        <LinksDisplay
          links={[{ name: 'Docs', url: 'https://perses.dev/docs', includeVariables: true }]}
          variant="dashboard"
        />,
        [{ kind: 'TextVariable', spec: { name: 'env', value: 'prod' } }],
      );

      expect(screen.getByText('Docs').closest('a')).toHaveAttribute('href', 'https://perses.dev/docs?var-env=prod');
    });

    it('appends the time range and variables when both flags are set', () => {
      renderLinks(
        <LinksDisplay
          links={[{ name: 'Docs', url: 'https://perses.dev/docs', keepTime: true, includeVariables: true }]}
          variant="dashboard"
        />,
        [{ kind: 'TextVariable', spec: { name: 'env', value: 'prod' } }],
      );

      expect(screen.getByText('Docs').closest('a')).toHaveAttribute(
        'href',
        'https://perses.dev/docs?start=1h&var-env=prod',
      );
    });

    it('prevents the opened page from accessing the opener for links opening in a new tab', () => {
      renderLinks(
        <LinksDisplay links={[{ name: 'Docs', url: 'https://perses.dev', targetBlank: true }]} variant="dashboard" />,
      );

      const link = screen.getByText('Docs').closest('a');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });

  describe('tag links', () => {
    const summaries: DashboardSummary[] = [
      { metadata: { name: 'Node Stats', project: 'perses' }, displayName: 'Node Stats' },
      { metadata: { name: 'service detail', project: 'perses' }, displayName: 'Service detail' },
    ];

    function renderTagLink(
      link: {
        name: string;
        tags: string[];
        keepTime?: boolean;
        includeVariables?: boolean;
        targetBlank?: boolean;
      },
      listed: DashboardSummary[] = summaries,
      variableDefinitions: VariableDefinition[] = [],
      listDashboards?: (filters?: ListDashboardsFilters) => Promise<DashboardSummary[]>,
      options?: {
        omitStore?: boolean;
        omitUrl?: boolean;
        variant?: 'dashboard' | 'panel';
        links?: Array<{
          name: string;
          tags?: string[];
          url?: string;
          keepTime?: boolean;
          includeVariables?: boolean;
          targetBlank?: boolean;
        }>;
      },
    ): { listDashboards: ReturnType<typeof vi.fn> } {
      const listImpl = vi.fn(async (filters?: ListDashboardsFilters) =>
        listDashboards ? listDashboards(filters) : listed,
      );
      const dashboardApi: DashboardApi = {
        listDashboards: listImpl,
        ...(options?.omitUrl
          ? {}
          : {
              buildDashboardUrl: ({ project, name }: { project: string; name: string }) =>
                `/projects/${encodeURIComponent(project)}/dashboards/${encodeURIComponent(name)}`,
            }),
      };
      const menu = <LinksDisplay links={options?.links ?? [link]} variant={options?.variant ?? 'dashboard'} />;
      renderLinks(
        <AnnotationProvider initialAnnotationSpecs={[]}>
          <DashboardProvider initialState={{ dashboardResource: getTestDashboard() }}>
            {options?.omitStore ? (
              menu
            ) : (
              <DashboardResourceStoreProvider dashboardApi={dashboardApi}>{menu}</DashboardResourceStoreProvider>
            )}
          </DashboardProvider>
        </AnnotationProvider>,
        variableDefinitions,
      );
      return { listDashboards: listImpl };
    }

    it('loads matching dashboards when the menu opens', async () => {
      const { listDashboards } = renderTagLink({ name: 'Related', tags: ['ops'] });

      expect(listDashboards).not.toHaveBeenCalled();
      userEvent.click(screen.getByText('Related'));

      expect(await screen.findByRole('menuitem', { name: 'Service detail' })).toHaveAttribute(
        'href',
        '/projects/perses/dashboards/service%20detail',
      );
      expect(screen.queryByRole('menuitem', { name: 'Node Stats' })).not.toBeInTheDocument();
      expect(listDashboards).toHaveBeenCalledWith({ project: 'perses', tags: ['ops'] });
    });

    it('keeps the current time range on a tag link when keepTime is set', async () => {
      renderTagLink({ name: 'Related', tags: ['ops'], keepTime: true });

      userEvent.click(screen.getByText('Related'));

      expect(await screen.findByRole('menuitem', { name: 'Service detail' })).toHaveAttribute(
        'href',
        '/projects/perses/dashboards/service%20detail?start=1h',
      );
    });

    it('says when no dashboard matches', async () => {
      renderTagLink({ name: 'Related', tags: ['ops'] }, []);

      userEvent.click(screen.getByText('Related'));

      expect(await screen.findByRole('menuitem', { name: 'No matching dashboards' })).toBeInTheDocument();
    });

    it('says when the list cannot be loaded', async () => {
      renderTagLink({ name: 'Related', tags: ['ops'] }, summaries, [], vi.fn().mockRejectedValue(new Error('offline')));

      userEvent.click(screen.getByText('Related'));

      expect(await screen.findByRole('menuitem', { name: 'Could not load dashboards' })).toBeInTheDocument();
    });

    it('disables entries when the host cannot build a dashboard URL', async () => {
      renderTagLink({ name: 'Related', tags: ['ops'] }, summaries, [], undefined, { omitUrl: true });

      userEvent.click(screen.getByText('Related'));

      const item = await screen.findByRole('menuitem', { name: 'Service detail' });
      expect(item).toHaveAttribute('aria-disabled', 'true');
      expect(item).not.toHaveAttribute('href');
    });

    it('says when the dashboard store is missing', async () => {
      renderTagLink({ name: 'Related', tags: ['ops'] }, summaries, [], undefined, { omitStore: true });

      userEvent.click(screen.getByText('Related'));

      expect(await screen.findByRole('menuitem', { name: 'Could not load dashboards' })).toBeInTheDocument();
    });

    it('appends every current variable', async () => {
      renderTagLink({ name: 'Related', tags: ['ops'], includeVariables: true }, summaries, [
        { kind: 'TextVariable', spec: { name: 'env', value: 'prod' } },
        { kind: 'TextVariable', spec: { name: 'region', value: 'eu' } },
      ]);

      userEvent.click(screen.getByText('Related'));

      expect(await screen.findByRole('menuitem', { name: 'Service detail' })).toHaveAttribute(
        'href',
        '/projects/perses/dashboards/service%20detail?var-env=prod&var-region=eu',
      );
    });

    it('renders a single panel tag link as a button and opens it', async () => {
      renderTagLink({ name: 'Related', tags: ['ops'] }, summaries, [], undefined, { variant: 'panel' });

      userEvent.click(screen.getByRole('button', { name: 'Related' }));

      expect(await screen.findByRole('menuitem', { name: 'Service detail' })).toHaveAttribute(
        'href',
        '/projects/perses/dashboards/service%20detail',
      );
    });

    it('opens a tag link from a menu that also contains a URL link', async () => {
      renderTagLink({ name: 'Related', tags: ['ops'] }, summaries, [], undefined, {
        variant: 'panel',
        links: [
          { name: 'Docs', url: 'https://perses.dev' },
          { name: 'Related', tags: ['ops'] },
        ],
      });

      userEvent.click(screen.getByRole('button', { name: 'Panel-links' }));
      userEvent.click(await screen.findByRole('menuitem', { name: 'Related' }));

      expect(await screen.findByRole('menuitem', { name: 'Service detail' })).toHaveAttribute(
        'href',
        '/projects/perses/dashboards/service%20detail',
      );
    });

    it('focuses the first result once the list has loaded', async () => {
      const pendingList = deferredSummaries();
      const listed: DashboardSummary[] = [
        { metadata: { name: 'alpha', project: 'perses' }, displayName: 'Alpha' },
        { metadata: { name: 'beta', project: 'perses' }, displayName: 'Beta' },
      ];
      renderTagLink({ name: 'Related', tags: ['ops'] }, listed, [], vi.fn().mockReturnValue(pendingList.promise));

      userEvent.click(screen.getByText('Related'));
      expect(await screen.findByRole('menuitem', { name: 'Loading…' })).toBeInTheDocument();

      pendingList.resolve(listed);

      const first = await screen.findByRole('menuitem', { name: 'Alpha' });
      expect(first).toHaveFocus();
      await userEvent.keyboard('{ArrowDown}');
      expect(screen.getByRole('menuitem', { name: 'Beta' })).toHaveFocus();
    });

    it('opens a tag link when the time range and variable providers are absent', async () => {
      const listImpl = vi.fn(async () => summaries);
      const dashboardApi: DashboardApi = {
        listDashboards: listImpl,
        buildDashboardUrl: ({ project, name }: { project: string; name: string }) =>
          `/projects/${encodeURIComponent(project)}/dashboards/${encodeURIComponent(name)}`,
      };
      renderWithContext(
        <ThemeProvider theme={testTheme}>
          <VariableContext.Provider value={emptyVariableState}>
            <BuiltinVariableContext.Provider value={emptyBuiltinVariables}>
              <AnnotationProvider initialAnnotationSpecs={[]}>
                <DashboardProvider initialState={{ dashboardResource: getTestDashboard() }}>
                  <DashboardResourceStoreProvider dashboardApi={dashboardApi}>
                    <LinksDisplay links={[{ name: 'Related', tags: ['ops'] }]} variant="dashboard" />
                  </DashboardResourceStoreProvider>
                </DashboardProvider>
              </AnnotationProvider>
            </BuiltinVariableContext.Provider>
          </VariableContext.Provider>
        </ThemeProvider>,
      );

      userEvent.click(screen.getByText('Related'));

      expect(await screen.findByRole('menuitem', { name: 'Service detail' })).toHaveAttribute(
        'href',
        '/projects/perses/dashboards/service%20detail',
      );
    });

    it('keeps each tag link when two share a name and tags', async () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      try {
        renderTagLink({ name: 'Traffic', tags: ['ops'] }, summaries, [], undefined, {
          links: [
            { name: 'Traffic', tags: ['ops'], targetBlank: false },
            { name: 'Traffic', tags: ['ops'], targetBlank: true },
          ],
        });

        const chips = screen.getAllByText('Traffic');
        expect(chips).toHaveLength(2);
        const second = chips[1];
        if (second === undefined) {
          throw new Error('missing second tag link');
        }
        userEvent.click(second);

        const item = await screen.findByRole('menuitem', { name: 'Service detail' });
        expect(item).toHaveAttribute('target', '_blank');
        expect(errors.mock.calls.some((call) => String(call[0]).includes('same key'))).toBe(false);
      } finally {
        errors.mockRestore();
      }
    });

    it('asks the host for every tag', async () => {
      const { listDashboards } = renderTagLink({ name: 'Related', tags: ['ops', 'prod'] });

      userEvent.click(screen.getByText('Related'));

      expect(await screen.findByRole('menuitem', { name: 'Service detail' })).toBeInTheDocument();
      expect(listDashboards).toHaveBeenCalledWith({ project: 'perses', tags: ['ops', 'prod'] });
    });

    it('says the list is loading until the host answers', async () => {
      const pendingList = deferredSummaries();
      renderTagLink({ name: 'Related', tags: ['ops'] }, summaries, [], vi.fn().mockReturnValue(pendingList.promise));

      userEvent.click(screen.getByText('Related'));
      expect(await screen.findByRole('menuitem', { name: 'Loading…' })).toBeInTheDocument();

      pendingList.resolve(summaries);
      expect(await screen.findByRole('menuitem', { name: 'Service detail' })).toBeInTheDocument();
    });

    it('says there is no match when no dashboard is open', async () => {
      renderLinks(<LinksDisplay links={[{ name: 'Related', tags: ['ops'] }]} variant="dashboard" />);

      userEvent.click(screen.getByText('Related'));

      expect(await screen.findByRole('menuitem', { name: 'No matching dashboards' })).toBeInTheDocument();
    });

    it('appends the time range and every variable when both flags are set', async () => {
      renderTagLink({ name: 'Related', tags: ['ops'], keepTime: true, includeVariables: true }, summaries, [
        { kind: 'TextVariable', spec: { name: 'env', value: 'prod' } },
      ]);

      userEvent.click(screen.getByText('Related'));

      expect(await screen.findByRole('menuitem', { name: 'Service detail' })).toHaveAttribute(
        'href',
        '/projects/perses/dashboards/service%20detail?start=1h&var-env=prod',
      );
    });

    it('opens the chosen dashboard in a new tab when targetBlank is set', async () => {
      renderTagLink({ name: 'Related', tags: ['ops'], targetBlank: true });

      userEvent.click(screen.getByText('Related'));

      const item = await screen.findByRole('menuitem', { name: 'Service detail' });
      expect(item).toHaveAttribute('target', '_blank');
      expect(item).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });
});

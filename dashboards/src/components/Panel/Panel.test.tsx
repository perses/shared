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

import { createTheme, ThemeProvider } from '@mui/material/styles';
import type * as ComponentsModule from '@perses-dev/components';
import {
  DataQueriesProvider,
  TimeRangeProviderBasic,
  useDataQueriesContext,
  usePlugin,
} from '@perses-dev/plugin-system';
import type * as PluginSystemModule from '@perses-dev/plugin-system';
import type { PanelDefinition, QueryDefinition, VariableDefinition, VariableValue } from '@perses-dev/spec';
import { DEFAULT_ALL_VALUE } from '@perses-dev/spec';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useSyncExternalStore } from 'react';
import type * as ResizeObserverModule from 'use-resize-observer';
import { useResizeObserver } from 'use-resize-observer';

import { VariableProvider } from '../../context';
import { renderWithContext } from '../../test';
import type { PanelProps } from './Panel';
import { Panel } from './Panel';

const testTheme = createTheme({
  components: {
    MuiButtonBase: {
      defaultProps: {
        disableRipple: true,
        disableTouchRipple: true,
      },
    },
    MuiButton: {
      defaultProps: {
        disableRipple: true,
        disableTouchRipple: true,
      },
    },
    MuiIconButton: {
      defaultProps: {
        disableRipple: true,
        disableTouchRipple: true,
      },
    },
  },
  transitions: {
    create: () => 'none',
  },
});

const testQueryDefinition = {
  kind: 'TimeSeriesQuery',
  spec: {
    plugin: {
      kind: 'PrometheusTimeSeriesQuery',
      spec: {},
    },
  },
} as QueryDefinition;

const textVariableDefinitions: VariableDefinition[] = [
  {
    kind: 'TextVariable',
    spec: {
      name: 'foo',
      value: 'bar ',
    },
  },
];

const allVariableDefinitions: VariableDefinition[] = [
  {
    kind: 'ListVariable',
    spec: {
      name: 'stack',
      allowAllValue: true,
      allowMultiple: true,
      plugin: {
        kind: 'StaticListVariable',
        spec: {
          values: ['stack-a', 'stack-b'],
        },
      },
    },
  },
];
const allVariableValues: Record<string, VariableValue> = { stack: DEFAULT_ALL_VALUE };

function TestAction(): ReactElement {
  return <button aria-label="Test action">Test</button>;
}

function makeQueryResult(
  overrides: Partial<ReturnType<typeof useDataQueriesContext>['queryResults'][number]> = {},
): ReturnType<typeof useDataQueriesContext>['queryResults'][number] {
  return {
    definition: testQueryDefinition,
    error: new Error(''),
    isFetching: false,
    isPending: false,
    ...overrides,
  };
}

function makeDataQueriesContext(
  queryResults: ReturnType<typeof useDataQueriesContext>['queryResults'] = [],
): ReturnType<typeof useDataQueriesContext> {
  return {
    queryDefinitions: [],
    queryResults,
    refetchAll: vi.fn(),
    isFetching: queryResults.some((result) => result.isFetching),
    isPending: queryResults.some((result) => result.isPending),
    errors: queryResults.flatMap((result) => (result.error.message ? [result.error] : [])),
  };
}

vi.mock('@perses-dev/components', async () => {
  const actual = await vi.importActual<typeof ComponentsModule>('@perses-dev/components');
  return {
    ...actual,
    InfoTooltip: ({ children, description }: { children: React.ReactNode; description: string }): ReactElement => (
      <>
        {children}
        <div role="tooltip">{description}</div>
      </>
    ),
  };
});

vi.mock('@mui/material/CircularProgress', () => {
  return function MockCircularProgress(props: { 'aria-label'?: string }): ReactElement {
    return <div aria-label={props['aria-label'] || 'loading'} />;
  };
});

vi.mock('@perses-dev/plugin-system', async () => {
  const actual = await vi.importActual<typeof PluginSystemModule>('@perses-dev/plugin-system');
  return {
    ...actual,
    useDataQueriesContext: vi.fn(() => makeDataQueriesContext()),
    usePlugin: vi.fn(() => ({
      isLoading: false,
      data: {
        PanelComponent: (): ReactElement => <div>TimeSeriesChart panel</div>,
        actions: [
          {
            component: ({ queryResults, contentDimensions }: PluginSystemModule.PanelProps<unknown>): ReactElement => (
              <button
                aria-label="Export CSV"
                data-testid="export-action"
                data-content-dimensions={contentDimensions ? JSON.stringify(contentDimensions) : 'undefined'}
                data-query-count={queryResults.length}
                data-query-states={queryResults
                  .map((query) => (query.data === undefined ? 'unavailable' : 'ready'))
                  .join(',')}
              >
                Export
              </button>
            ),
            location: 'header',
          },
        ],
      },
    })),
  };
});

vi.mock('use-resize-observer', async () => {
  const actual = await vi.importActual<typeof ResizeObserverModule>('use-resize-observer');
  return {
    ...actual,
    useResizeObserver: vi.fn(actual.useResizeObserver),
  };
});

describe('Panel', () => {
  const createTestPanel = (): PanelDefinition => ({
    kind: 'Panel',
    spec: {
      display: {
        name: 'Fake Panel Title - $foo',
        description: 'This is a fake panel - $foo',
      },
      plugin: {
        kind: 'TimeSeriesChart',
        spec: {},
      },
      queries: [],
      links: [
        {
          url: 'https://example.com',
          name: 'Example Link',
          tooltip: 'This is a fake panel link - $foo',
          targetBlank: true,
          renderVariables: true,
        },
      ],
    },
  });

  const renderPanel = async (
    definition?: PanelDefinition,
    editHandlers?: PanelProps['editHandlers'],
    panelOptions?: PanelProps['panelOptions'],
    variableDefinitions: VariableDefinition[] = textVariableDefinitions,
    initialVariableValues?: Record<string, VariableValue>,
  ): Promise<void> => {
    definition ??= createTestPanel();

    renderWithContext(
      <ThemeProvider theme={testTheme}>
        <TimeRangeProviderBasic initialTimeRange={{ pastDuration: '1h' }}>
          <VariableProvider
            initialVariableDefinitions={variableDefinitions}
            initialVariableValues={initialVariableValues}
          >
            <DataQueriesProvider definitions={[]}>
              <Panel definition={definition} editHandlers={editHandlers} panelOptions={panelOptions} />
            </DataQueriesProvider>
          </VariableProvider>
        </TimeRangeProviderBasic>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('panel')).toBeInTheDocument();
    });
  };

  const getPanel = (): HTMLElement => screen.getByTestId('panel');

  it('should render plugin actions in header', async () => {
    await renderPanel();
    const panel = getPanel();
    userEvent.hover(panel);

    await waitFor(() => {
      const exportButtons = screen.getAllByTestId('export-action');
      expect(exportButtons.length).toBeGreaterThan(0);
      expect(exportButtons[0]).toBeInTheDocument();
    });
  });

  it('passes pending, successful, and errored queries to plugin actions in order', async () => {
    vi.mocked(useDataQueriesContext).mockReturnValue(
      makeDataQueriesContext([
        makeQueryResult({ isPending: true }),
        makeQueryResult({ data: { series: [{ name: 'test', values: [[1, 2]] }] } }),
        makeQueryResult({ error: new Error('query failed') }),
      ]),
    );

    await renderPanel();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Export CSV' })).toHaveAttribute('data-query-count', '3');
      expect(screen.getByRole('button', { name: 'Export CSV' })).toHaveAttribute(
        'data-query-states',
        'unavailable,ready,unavailable',
      );
    });
    vi.mocked(useDataQueriesContext).mockReturnValue(makeDataQueriesContext());
  });

  it('renders the panel once per query update', async () => {
    let queriesContext = makeDataQueriesContext([makeQueryResult()]);
    let panelRenderCount = 0;
    const listeners = new Set<() => void>();
    const subscribe = (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    };
    // Only Panel reads this context, so each call is one Panel render.
    vi.mocked(useDataQueriesContext).mockImplementation(() => {
      panelRenderCount += 1;
      return useSyncExternalStore(subscribe, () => queriesContext);
    });

    try {
      await renderPanel();
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Export CSV' })).toHaveAttribute('data-query-count', '1');
      });
      panelRenderCount = 0;

      act(() => {
        queriesContext = makeDataQueriesContext([makeQueryResult(), makeQueryResult()]);
        listeners.forEach((listener) => listener());
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Export CSV' })).toHaveAttribute('data-query-count', '2');
      });
      expect(panelRenderCount).toBe(1);
    } finally {
      vi.mocked(useDataQueriesContext).mockReset();
    }
  });

  it.each([
    { label: 'no actions', actions: undefined, rendered: false },
    { label: 'an action without location', actions: [{ component: TestAction }], rendered: true },
    { label: 'a header action', actions: [{ component: TestAction, location: 'header' }], rendered: true },
    { label: 'a non-header action', actions: [{ component: TestAction, location: 'other' }], rendered: false },
  ])('renders header plugin actions for a plugin with $label', async ({ actions, rendered }) => {
    vi.mocked(usePlugin).mockReturnValue({
      isLoading: false,
      data: { PanelComponent: (): ReactElement => <div>TimeSeriesChart panel</div>, actions },
    } as unknown as ReturnType<typeof usePlugin>);

    try {
      await renderPanel();

      expect(screen.getByText('TimeSeriesChart panel')).toBeInTheDocument();
      if (rendered) {
        expect(screen.getByRole('button', { name: 'Test action' })).toBeInTheDocument();
      } else {
        expect(screen.queryByRole('button', { name: 'Test action' })).not.toBeInTheDocument();
      }
    } finally {
      vi.mocked(usePlugin).mockReset();
    }
  });

  it.each([
    { label: '0x0', measured: { width: 0, height: 0 }, expected: 'undefined' },
    { label: '120x0', measured: { width: 120, height: 0 }, expected: 'undefined' },
    { label: '120x80', measured: { width: 120, height: 80 }, expected: JSON.stringify({ width: 120, height: 80 }) },
  ])('passes $expected content dimensions for a $label measurement', async ({ measured, expected }) => {
    vi.mocked(useResizeObserver).mockReturnValue({ ref: vi.fn(), ...measured });

    try {
      await renderPanel();

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Export CSV' })).toHaveAttribute('data-content-dimensions', expected);
      });
    } finally {
      vi.mocked(useResizeObserver).mockReset();
    }
  });

  it('should render panel', async () => {
    await renderPanel();

    const panel = getPanel();
    expect(panel).toBeInTheDocument();

    const header = screen.getByRole('banner');
    expect(header).toHaveTextContent('Fake Panel Title');

    const content = screen.getByRole('figure');
    await waitFor(() => {
      expect(content).toHaveTextContent('TimeSeriesChart panel');
    });
    expect(content);
  });

  it('renders an all variable selection compactly in the panel title', async () => {
    const definition = createTestPanel();
    if (definition.spec.display === undefined) {
      throw new Error('Test setup error: display should be defined');
    }
    definition.spec.display.name = 'Stacks - $stack';

    await renderPanel(definition, undefined, undefined, allVariableDefinitions, allVariableValues);

    expect(screen.getByRole('banner')).toHaveTextContent('Stacks - All');
  });

  it('shows panel description when clicked', async () => {
    await renderPanel();

    const descriptionButton = screen.getByRole('button', {
      name: /description/i,
    });

    expect(descriptionButton).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(descriptionButton);

    const content = await screen.findByTestId('panel-description-content');

    expect(content).toHaveTextContent('This is a fake panel - bar');
    expect(descriptionButton).toHaveAttribute('aria-expanded', 'true');

    const popover = screen.getByRole('dialog', {
      name: 'Panel description',
    });

    expect(descriptionButton).toHaveAttribute('aria-controls', popover.id);
  });

  it('renders panel description as markdown', async () => {
    const panel = createTestPanel();
    panel.spec.display = {
      name: 'Fake Panel Title',
      description:
        '# Heading\n\nSome **bold** text for $foo\n\n- first item\n- second item\n\n[docs](https://example.com)',
    };
    await renderPanel(panel);

    userEvent.click(screen.getByRole('button', { name: /description/i }));

    const content = await screen.findByTestId('panel-description-content');
    expect(within(content).getByRole('heading', { name: 'Heading' })).toBeInTheDocument();
    expect(content.querySelector('strong')).toHaveTextContent('bold');
    expect(content).toHaveTextContent('Some bold text for bar');
    expect(
      within(content)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['first item', 'second item']);
    expect(within(content).getByRole('link', { name: 'docs' })).toHaveAttribute('target', '_blank');
  });

  it('allows keyboard navigation to links in panel description', async () => {
    const panel = createTestPanel();
    panel.spec.display = {
      name: 'Test Panel',
      description: '[Docs](https://example.com)',
    };

    await renderPanel(panel);

    const button = screen.getByRole('button', { name: /description/i });
    button.focus();
    await userEvent.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Panel description' });

    const link = within(dialog).getByRole('link', { name: 'Docs' });
    await userEvent.tab();

    expect(link).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Panel description' })).not.toBeInTheDocument();
      expect(button).toHaveFocus();
    });
  });

  it('shows panel link', async () => {
    await renderPanel();

    const linkButton = screen.getByRole('link', { name: 'Example Link' });
    expect(linkButton).toBeInTheDocument();

    // Can hover to see panel description in tooltip
    userEvent.hover(linkButton);

    const tooltip = await screen.findByRole('tooltip', { name: 'This is a fake panel link - bar' });
    expect(tooltip).toBeDefined();
    expect(tooltip).toHaveTextContent('This is a fake panel link - bar');
    expect(linkButton).toHaveAttribute('href', 'https://example.com');
    expect(linkButton).toHaveAttribute('target', '_blank');
  });

  it('keeps the hover-only panel actions visible while a links menu is open', async () => {
    const definition = createTestPanel();
    definition.spec.links = [
      { url: 'https://example.com/a', name: 'Link A' },
      { url: 'https://example.com/b', name: 'Link B' },
    ];
    await renderPanel(definition);

    expect(getPanel()).not.toHaveAttribute('data-hover-locked');

    userEvent.click(screen.getByRole('button', { name: 'Panel-links' }));
    await screen.findByRole('menuitem', { name: 'Link A' });
    expect(getPanel()).toHaveAttribute('data-hover-locked');

    userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('menuitem', { name: 'Link A' })).not.toBeInTheDocument();
    });
    expect(getPanel()).not.toHaveAttribute('data-hover-locked');
  });

  it('does not show description when panel does not have one', async () => {
    // Render a panel without a description set
    const withoutDescription = createTestPanel();

    if (withoutDescription.spec.display === undefined) {
      throw new Error('Test setup error: display should be defined');
    }

    withoutDescription.spec.display.description = undefined;
    await renderPanel(withoutDescription);

    const panel = getPanel();
    userEvent.hover(panel);
    const descriptionButton = screen.queryByRole('button', { name: /description/i });
    expect(descriptionButton).not.toBeInTheDocument();
  });

  it('does not show description when description only contains whitespace', async () => {
    // Render a panel with an all whitespace description
    const withoutDescription = createTestPanel();

    if (withoutDescription.spec.display?.description === undefined) {
      throw new Error('Test setup error: description should be defined');
    }

    withoutDescription.spec.display.description = '   ';
    await renderPanel(withoutDescription);

    const panel = getPanel();
    userEvent.hover(panel);
    const descriptionButton = screen.queryByRole('button', { name: /description/i });
    expect(descriptionButton).not.toBeInTheDocument();
  });

  it('can trigger panel actions in edit mode', async () => {
    const onEditPanelClick = vi.fn();
    const onDeletePanelClick = vi.fn();
    const onDuplicatePanelClick = vi.fn();
    await renderPanel(undefined, { onEditPanelClick, onDeletePanelClick, onDuplicatePanelClick });

    const panel = getPanel();
    userEvent.hover(panel);

    const editButton = screen.getByRole('button', { name: /edit panel/i });
    fireEvent.click(editButton);

    const deleteButton = screen.getByRole('button', { name: /delete panel/i });
    fireEvent.click(deleteButton);

    const duplicateButton = screen.getByRole('button', { name: /duplicate panel/i });
    fireEvent.click(duplicateButton);

    expect(onEditPanelClick).toHaveBeenCalledTimes(1);
    expect(onDeletePanelClick).toHaveBeenCalledTimes(1);
    expect(onDuplicatePanelClick).toHaveBeenCalledTimes(1);
  });

  it('should render extra panel content when not in edit mode', async () => {
    await renderPanel(undefined, undefined, {
      extra: () => <div>Extra content</div>,
    });
    const panel = getPanel();
    expect(panel).toHaveTextContent('Extra content');
  });

  it('should not render extra panel content when in edit mode', async () => {
    const onEditPanelClick = vi.fn();
    const onDeletePanelClick = vi.fn();
    const onDuplicatePanelClick = vi.fn();
    await renderPanel(
      undefined,
      { onEditPanelClick, onDeletePanelClick, onDuplicatePanelClick },
      {
        extra: () => <div>Extra content</div>,
      },
    );
    const panel = getPanel();
    expect(panel).not.toHaveTextContent('Extra content');
  });

  it('shows loading indicator if 1/2 queries are loading', async () => {
    vi.mocked(useDataQueriesContext).mockReturnValue(
      makeDataQueriesContext([
        makeQueryResult({
          data: { series: [{ name: 'test', values: [[1, 2]] }] },
          isFetching: true,
        }),
      ]),
    );

    await renderPanel();
    expect(screen.queryAllByLabelText('loading').length).toBeGreaterThan(0);
  });

  it('does not show a loading indicator if 2/2 queries are loading', async () => {
    vi.mocked(useDataQueriesContext).mockReturnValue(makeDataQueriesContext());

    await renderPanel();
    expect(screen.queryAllByLabelText('loading')).toHaveLength(0);
  });

  it('shows query errors in the tooltip', async () => {
    vi.mocked(useDataQueriesContext).mockReturnValue(
      makeDataQueriesContext([makeQueryResult({ error: new Error('test error') })]),
    );

    await renderPanel();
    expect(screen.queryAllByLabelText('panel errors').length).toBeGreaterThan(0);
  });
});

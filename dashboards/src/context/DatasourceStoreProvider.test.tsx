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

import type {
  DashboardResource,
  Datasource,
  DatasourceResource,
  FetchFn,
  GlobalDatasourceResource,
} from '@perses-dev/client';
import { FetchProvider } from '@perses-dev/client';
import { DatasourceStoreProvider } from '@perses-dev/dashboards';
import type { DatasourcePlugin, DatasourceSelectItemGroup, MockPlugin } from '@perses-dev/plugin-system';
import {
  mockPluginRegistry,
  PluginRegistry,
  useDatasourceClient,
  useListDatasourceSelectItems,
} from '@perses-dev/plugin-system';
import type { DashboardSpec, DatasourceSpec, UnknownSpec } from '@perses-dev/spec';
import { keepPreviousData, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, renderHook, screen, waitFor } from '@testing-library/react';
import type { PropsWithChildren, ReactElement } from 'react';

const PROJECT = 'perses';
const FAKE_PLUGIN_NAME = 'FakeDatasourcePlugin';

const FakeDataSourcePlugin: DatasourcePlugin = {
  createClient: vi.fn().mockReturnValue(undefined),
  OptionsEditorComponent: () => {
    return <div>Edit options here</div>;
  },
  createInitialOptions: () => ({ directUrl: '' }),
};

const MOCK_DS_PLUGIN: MockPlugin = {
  kind: 'Datasource',
  spec: { name: FAKE_PLUGIN_NAME },
  plugin: FakeDataSourcePlugin,
};

interface TestData {
  input: {
    // datasources input. Considered empty if not defined
    datasources: {
      local: Record<string, DatasourceSpec | undefined>; // `| undefined` is to make jest accept the type as parametrizable
      saved?: Record<string, DatasourceSpec | undefined>;
      project: Datasource[];
      global: Datasource[];
    };
  };
  expected: {
    result: DatasourceSelectItemGroup[];
  };
}

function definedInDashboard(props: { default: boolean }): DatasourceSpec {
  return { default: props.default, plugin: { kind: FAKE_PLUGIN_NAME, spec: {} } };
}

function definedInProject(props: { name: string; default: boolean }): DatasourceResource {
  return {
    kind: 'Datasource',
    metadata: { name: props.name, project: PROJECT },
    spec: { default: props.default, plugin: { kind: FAKE_PLUGIN_NAME, spec: {} } },
  };
}

function definedGlobally(props: { name: string; default: boolean }): GlobalDatasourceResource {
  return {
    kind: 'GlobalDatasource',
    metadata: { name: props.name },
    spec: { default: props.default, plugin: { kind: FAKE_PLUGIN_NAME, spec: {} } },
  };
}

describe('DatasourceStoreProvider::useListDatasourceSelectItems', () => {
  test.each([
    {
      title: 'should return [] if no datasources',
      input: {
        datasources: {
          local: {},
          project: [],
          global: [],
        },
      },
      expected: {
        result: [],
      },
    },
    {
      title: 'datasources from different groups with different names',
      input: {
        datasources: {
          local: {
            localDatasourceA: definedInDashboard({ default: false }),
          },
          project: [definedInProject({ name: 'projectDatasourceA', default: false })],
          global: [definedGlobally({ name: 'globalDatasourceA', default: false })],
        },
      },
      expected: {
        result: [
          {
            editLink: undefined,
            group: `Default Datasource Plugin for ${FAKE_PLUGIN_NAME}`,
            items: [],
          },
          {
            editLink: undefined,
            group: 'dashboard',
            items: [
              {
                name: 'localDatasourceA',
                overridden: false,
                saved: true,
                selector: {
                  group: 'dashboard',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'localDatasourceA',
                },
              },
            ],
          },
          {
            editLink: '/projects/perses/datasources',
            group: 'project',
            items: [
              {
                name: 'projectDatasourceA',
                overridden: false,
                selector: {
                  group: 'project',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'projectDatasourceA',
                },
              },
            ],
          },
          {
            editLink: '/admin/datasources',
            group: 'global',
            items: [
              {
                name: 'globalDatasourceA',
                overridden: false,
                selector: {
                  group: 'global',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'globalDatasourceA',
                },
              },
            ],
          },
        ],
      },
    },
    {
      title: 'default datasource',
      input: {
        datasources: {
          local: {},
          project: [],
          global: [definedGlobally({ name: 'datasourceA', default: true })],
        },
      },
      expected: {
        result: [
          {
            editLink: undefined,
            group: `Default Datasource Plugin for ${FAKE_PLUGIN_NAME}`,
            items: [
              {
                name: 'Default (datasourceA from global)',
                selector: {
                  kind: FAKE_PLUGIN_NAME,
                },
              },
            ],
          },
          {
            editLink: '/admin/datasources',
            group: 'global',
            items: [
              {
                name: 'datasourceA',
                overridden: false,
                selector: {
                  group: 'global',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'datasourceA',
                },
              },
            ],
          },
        ],
      },
    },
    {
      title: 'only one datasource can be default (local has precedence)',
      input: {
        datasources: {
          local: {
            ['localDatasourceA']: definedInDashboard({ default: true }),
          },
          project: [definedInProject({ name: 'projectDatasourceA', default: true })],
          global: [definedGlobally({ name: 'globalDatasourceA', default: true })],
        },
      },
      expected: {
        result: [
          {
            editLink: undefined,
            group: `Default Datasource Plugin for ${FAKE_PLUGIN_NAME}`,
            items: [
              {
                name: 'Default (localDatasourceA from dashboard)',
                selector: {
                  kind: FAKE_PLUGIN_NAME,
                },
              },
            ],
          },
          {
            editLink: undefined,
            group: 'dashboard',
            items: [
              {
                name: 'localDatasourceA',
                overridden: false,
                saved: true,
                selector: {
                  group: 'dashboard',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'localDatasourceA',
                },
              },
            ],
          },
          {
            editLink: '/projects/perses/datasources',
            group: 'project',
            items: [
              {
                name: 'projectDatasourceA',
                overridden: false,
                selector: {
                  group: 'project',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'projectDatasourceA',
                },
              },
            ],
          },
          {
            editLink: '/admin/datasources',
            group: 'global',
            items: [
              {
                name: 'globalDatasourceA',
                overridden: false,
                selector: {
                  group: 'global',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'globalDatasourceA',
                },
              },
            ],
          },
        ],
      },
    },
    {
      title: 'overridden global datasource remains the default when the overriding datasource is not default',
      input: {
        datasources: {
          local: {},
          project: [definedInProject({ name: 'datasourceA', default: false })],
          global: [definedGlobally({ name: 'datasourceA', default: true })],
        },
      },
      expected: {
        result: [
          {
            editLink: undefined,
            group: `Default Datasource Plugin for ${FAKE_PLUGIN_NAME}`,
            items: [
              {
                name: 'Default (datasourceA from global)',
                selector: {
                  kind: FAKE_PLUGIN_NAME,
                },
              },
            ],
          },
          {
            editLink: '/projects/perses/datasources',
            group: 'project',
            items: [
              {
                name: 'datasourceA',
                overridden: false,
                overriding: true,
                selector: {
                  group: 'project',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'datasourceA',
                },
              },
            ],
          },
          {
            editLink: '/admin/datasources',
            group: 'global',
            items: [
              {
                name: 'datasourceA',
                overridden: true,
                overriding: true, // Oddity coming from the algorithm. Not harmful as overriding is not checked if overridden is true
                selector: {
                  group: 'global',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'datasourceA',
                },
              },
            ],
          },
        ],
      },
    },
    {
      title: 'project default takes precedence over a global default with the same name',
      input: {
        datasources: {
          local: {},
          project: [definedInProject({ name: 'datasourceA', default: true })],
          global: [definedGlobally({ name: 'datasourceA', default: true })],
        },
      },
      expected: {
        result: [
          {
            editLink: undefined,
            group: `Default Datasource Plugin for ${FAKE_PLUGIN_NAME}`,
            items: [
              {
                name: 'Default (datasourceA from project)',
                selector: {
                  kind: FAKE_PLUGIN_NAME,
                },
              },
            ],
          },
          {
            editLink: '/projects/perses/datasources',
            group: 'project',
            items: [
              {
                name: 'datasourceA',
                overridden: false,
                overriding: true,
                selector: {
                  group: 'project',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'datasourceA',
                },
              },
            ],
          },
          {
            editLink: '/admin/datasources',
            group: 'global',
            items: [
              {
                name: 'datasourceA',
                overridden: true,
                overriding: true, // Oddity coming from the algorithm. Not harmful as overriding is not checked if overridden is true
                selector: {
                  group: 'global',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'datasourceA',
                },
              },
            ],
          },
        ],
      },
    },
    {
      title: 'complex case with several overrides and a default coming from global',
      input: {
        datasources: {
          local: {
            ['datasourceA']: definedInDashboard({ default: false }),
          },
          project: [definedInProject({ name: 'datasourceB', default: false })],
          global: [
            definedGlobally({ name: 'defaultDatasource', default: true }),
            definedGlobally({ name: 'datasourceB', default: false }),
            definedGlobally({ name: 'datasourceA', default: false }),
          ],
        },
      },
      expected: {
        result: [
          {
            group: `Default Datasource Plugin for ${FAKE_PLUGIN_NAME}`,
            items: [
              {
                name: 'Default (defaultDatasource from global)',
                selector: {
                  kind: FAKE_PLUGIN_NAME,
                },
              },
            ],
          },
          {
            editLink: undefined,
            group: 'dashboard',
            items: [
              {
                name: 'datasourceA',
                overridden: false,
                overriding: true,
                saved: true,
                selector: {
                  group: 'dashboard',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'datasourceA',
                },
              },
            ],
          },
          {
            editLink: '/projects/perses/datasources',
            group: 'project',
            items: [
              {
                name: 'datasourceB',
                overridden: false,
                overriding: true,
                selector: {
                  group: 'project',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'datasourceB',
                },
              },
            ],
          },
          {
            editLink: '/admin/datasources',
            group: 'global',
            items: [
              {
                name: 'defaultDatasource',
                overridden: false,
                selector: {
                  group: 'global',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'defaultDatasource',
                },
              },
              {
                name: 'datasourceB',
                overridden: true,
                overriding: true, // Oddity coming from the algorithm. Not harmful as overriding is not checked if overridden is true
                selector: {
                  group: 'global',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'datasourceB',
                },
              },
              {
                name: 'datasourceA',
                overridden: true,
                overriding: true, // Oddity coming from the algorithm. Not harmful as overriding is not checked if overridden is true
                selector: {
                  group: 'global',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'datasourceA',
                },
              },
            ],
          },
        ],
      },
    },
    {
      title: 'datasource exists locally but not saved yet',
      input: {
        datasources: {
          local: {
            localDatasourceA: definedInDashboard({ default: false }),
          },
          saved: {},
          project: [],
          global: [],
        },
      },
      expected: {
        result: [
          {
            editLink: undefined,
            group: `Default Datasource Plugin for ${FAKE_PLUGIN_NAME}`,
            items: [],
          },
          {
            editLink: undefined,
            group: 'dashboard',
            items: [
              {
                name: 'localDatasourceA',
                overridden: false,
                saved: false,
                selector: {
                  group: 'dashboard',
                  kind: FAKE_PLUGIN_NAME,
                  name: 'localDatasourceA',
                },
              },
            ],
          },
        ],
      },
    },
  ])('$title', async (data: TestData) => {
    const datasourceApiMock = {
      buildProxyUrl: vi.fn().mockReturnValue(''),
      getDatasource: vi.fn().mockReturnValue(Promise.resolve([])),
      getGlobalDatasource: vi.fn().mockReturnValue(Promise.resolve([])),
      listDatasources: vi.fn().mockReturnValue(Promise.resolve(data.input.datasources.project)),
      listGlobalDatasources: vi.fn().mockReturnValue(Promise.resolve(data.input.datasources.global)),
    };
    const queryClient = new QueryClient();
    const dashboard: DashboardResource = {
      spec: {
        datasources: data.input.datasources.local as Record<string, DatasourceSpec<UnknownSpec>>,
      } as DashboardSpec,
      kind: 'Dashboard',
      metadata: { name: 'test_dashboard', project: 'test_project' },
    };
    const wrapper = ({ children }: PropsWithChildren): ReactElement => {
      return (
        <PluginRegistry {...mockPluginRegistry(MOCK_DS_PLUGIN)}>
          <QueryClientProvider client={queryClient}>
            <DatasourceStoreProvider
              dashboardResource={dashboard}
              projectName={PROJECT}
              datasourceApi={datasourceApiMock}
              savedDatasources={
                (data.input.datasources.saved ?? data.input.datasources.local) as Record<string, DatasourceSpec>
              }
            >
              {children}
            </DatasourceStoreProvider>
          </QueryClientProvider>
        </PluginRegistry>
      );
    };
    const { result } = renderHook(() => useListDatasourceSelectItems(FAKE_PLUGIN_NAME), { wrapper });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual(data.expected.result);
  });
});

function ClientEndpoint(): ReactElement {
  const { data } = useDatasourceClient<{ endpoint: string }>({ kind: FAKE_PLUGIN_NAME, name: 'datasourceA' });
  return <div>{data?.endpoint}</div>;
}

describe('DatasourceStoreProvider::useDatasourceClient', () => {
  test('switches the client when the same datasource name resolves in another project', async () => {
    const datasource = definedInProject({ name: 'datasourceA', default: false });
    const api = {
      getDatasource: async (project: string): Promise<DatasourceResource> => ({
        ...datasource,
        metadata: { ...datasource.metadata, project },
      }),
      getGlobalDatasource: vi.fn(),
      listDatasources: vi.fn(),
      listGlobalDatasources: vi.fn(),
      buildProxyUrl: ({ project }: { project?: string }): string => '/proxy/' + project,
    };
    const registry = mockPluginRegistry({
      kind: 'Datasource',
      spec: { name: FAKE_PLUGIN_NAME },
      plugin: {
        ...FakeDataSourcePlugin,
        createClient: (_, { proxyUrl }) => ({ endpoint: proxyUrl }),
      },
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { placeholderData: keepPreviousData } } });
    const view = (project: string): ReactElement => (
      <QueryClientProvider client={queryClient}>
        <PluginRegistry {...registry}>
          <DatasourceStoreProvider projectName={project} datasourceApi={api}>
            <ClientEndpoint />
          </DatasourceStoreProvider>
        </PluginRegistry>
      </QueryClientProvider>
    );

    const { rerender } = render(view('team-a'));
    await screen.findByText('/proxy/team-a');
    rerender(view('team-b'));
    expect(screen.queryByText('/proxy/team-a')).not.toBeInTheDocument();
    await screen.findByText('/proxy/team-b');
  });

  test('passes fetch and fetchJson from the fetch provider to createClient', async () => {
    const createClient = vi.fn().mockReturnValue({});
    const plugin: MockPlugin = {
      kind: 'Datasource',
      spec: { name: FAKE_PLUGIN_NAME },
      plugin: { ...FakeDataSourcePlugin, createClient },
    };
    const customFetch: FetchFn = vi.fn();
    const datasourceApiMock = {
      buildProxyUrl: vi.fn().mockReturnValue('http://proxy'),
      getDatasource: vi.fn().mockReturnValue(Promise.resolve(undefined)),
      getGlobalDatasource: vi
        .fn()
        .mockReturnValue(Promise.resolve(definedGlobally({ name: 'datasourceA', default: true }))),
      listDatasources: vi.fn().mockReturnValue(Promise.resolve([])),
      listGlobalDatasources: vi.fn().mockReturnValue(Promise.resolve([])),
    };
    const queryClient = new QueryClient();
    const wrapper = ({ children }: PropsWithChildren): ReactElement => {
      return (
        <PluginRegistry {...mockPluginRegistry(plugin)}>
          <QueryClientProvider client={queryClient}>
            <FetchProvider fetchFn={customFetch}>
              <DatasourceStoreProvider datasourceApi={datasourceApiMock}>{children}</DatasourceStoreProvider>
            </FetchProvider>
          </QueryClientProvider>
        </PluginRegistry>
      );
    };
    renderHook(() => useDatasourceClient({ kind: FAKE_PLUGIN_NAME, name: 'datasourceA' }), {
      wrapper,
    });

    await waitFor(() => expect(createClient).toHaveBeenCalled());
    expect(createClient).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        proxyUrl: 'http://proxy',
        fetch: customFetch,
        fetchJson: expect.any(Function),
      }),
    );
  });
});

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

import type { QueryDefinition, QueryPluginType } from '@perses-dev/spec';
import { render, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { MultiQueryEditor } from './MultiQueryEditor';

// Resolve the default query plugin so useDefaultQueryDefinition() can build a
// complete default query definition (kind + plugin kind + initial options).
vi.mock('../../runtime', () => ({
  useListPluginMetadata: vi.fn(() => ({
    data: [{ kind: 'AlertsQuery', spec: { name: 'AlertManagerAlertsQuery' } }],
    isPending: false,
  })),
  usePlugin: vi.fn(() => ({
    data: { createInitialOptions: (): { active: boolean } => ({ active: true }) },
    isPending: false,
  })),
  usePluginRegistry: vi.fn(() => ({ defaultPluginKinds: { AlertsQuery: 'AlertManagerAlertsQuery' } })),
}));

const makeQuery = (kind: string): QueryDefinition => ({
  kind: 'AlertsQuery',
  spec: { plugin: { kind, spec: {} } },
});

// Keep the test focused on MultiQueryEditor's persistence logic while preserving stateful child instances across deletes.
vi.mock('./QueryEditorContainer', () => ({
  QueryEditorContainer: ({
    index,
    query,
    onDelete,
  }: {
    index: number;
    query: QueryDefinition;
    onDelete?: (idx: number) => void;
  }): ReactElement => {
    const [draftLabel] = useState(() => `state-for-${query.spec.plugin.kind}`);
    return (
      <div data-testid={`query-row-${index}`}>
        <span>{draftLabel}</span>
        {onDelete && (
          <button type="button" onClick={() => onDelete(index)}>
            delete-{index}
          </button>
        )}
      </div>
    );
  },
}));

function DeletePreservationHarness(): ReactElement {
  const [queries, setQueries] = useState<QueryDefinition[]>([makeQuery('FirstKind'), makeQuery('SecondKind')]);
  return (
    <MultiQueryEditor
      queryTypes={['AlertsQuery'] as QueryPluginType[]}
      queries={queries}
      onChange={setQueries}
      onQueryRun={vi.fn()}
    />
  );
}

describe('MultiQueryEditor', () => {
  afterEach(() => {
    vi.clearAllMocks();
    cleanup();
  });

  it('does not overwrite queries that already exist', async () => {
    const onChange = vi.fn();
    const existing = {
      kind: 'AlertsQuery',
      spec: { plugin: { kind: 'AlertManagerAlertsQuery', spec: { active: false } } },
    };

    render(
      <MultiQueryEditor
        queryTypes={['AlertsQuery'] as QueryPluginType[]}
        queries={[existing]}
        onChange={onChange}
        onQueryRun={vi.fn()}
      />,
    );

    // Give any effects a chance to run before asserting no persistence happened.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('preserves remaining query local state when an earlier query is deleted', async () => {
    render(<DeletePreservationHarness />);
    expect(screen.getByText('state-for-FirstKind')).toBeInTheDocument();
    expect(screen.getByText('state-for-SecondKind')).toBeInTheDocument();

    userEvent.click(screen.getByRole('button', { name: 'delete-0' }));

    expect(screen.queryByText('state-for-FirstKind')).not.toBeInTheDocument();
    expect(screen.getByText('state-for-SecondKind')).toBeInTheDocument();
  });

  it('allocates stable keys when controlled queries prop grows externally before a delete', async () => {
    const { rerender } = render(
      <MultiQueryEditor
        queryTypes={['AlertsQuery'] as QueryPluginType[]}
        queries={[makeQuery('FirstKind')]}
        onChange={vi.fn()}
        onQueryRun={vi.fn()}
      />,
    );
    expect(screen.getByText('state-for-FirstKind')).toBeInTheDocument();

    const onChange = vi.fn();
    rerender(
      <MultiQueryEditor
        queryTypes={['AlertsQuery'] as QueryPluginType[]}
        queries={[makeQuery('FirstKind'), makeQuery('SecondKind'), makeQuery('ThirdKind')]}
        onChange={onChange}
        onQueryRun={vi.fn()}
      />,
    );
    expect(screen.getByText('state-for-SecondKind')).toBeInTheDocument();
    expect(screen.getByText('state-for-ThirdKind')).toBeInTheDocument();

    userEvent.click(screen.getByRole('button', { name: 'delete-0' }));
    rerender(
      <MultiQueryEditor
        queryTypes={['AlertsQuery'] as QueryPluginType[]}
        queries={[makeQuery('SecondKind'), makeQuery('ThirdKind')]}
        onChange={onChange}
        onQueryRun={vi.fn()}
      />,
    );

    expect(screen.queryByText('state-for-FirstKind')).not.toBeInTheDocument();
    expect(screen.getByText('state-for-SecondKind')).toBeInTheDocument();
    expect(screen.getByText('state-for-ThirdKind')).toBeInTheDocument();
  });
});

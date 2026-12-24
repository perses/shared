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

import type { PaginationState } from '@tanstack/react-table';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useState } from 'react';
import { VirtuosoMockContext } from 'react-virtuoso';

import type { TableColumnConfig } from './model/table-model';
import { Table } from './Table';

type PaginationTableData = {
  id: string;
  label: string;
  status: string;
};

// 25 rows, 10 per page => 3 pages. The first 5 rows are labelled "alpha", the rest "beta".
const DATA: PaginationTableData[] = Array.from({ length: 25 }, (_, i) => ({
  id: 'row' + i,
  label: (i < 5 ? 'alpha ' : 'beta ') + i,
  status: i < 12 ? 'active' : 'inactive',
}));

const COLUMNS: Array<TableColumnConfig<PaginationTableData>> = [
  { accessorKey: 'label', header: 'Label' },
  { accessorKey: 'status', header: 'Status', enableColumnFilter: true },
];

function PaginatedTable({
  data = DATA,
  onPaginationChange,
}: {
  data?: PaginationTableData[];
  onPaginationChange?: (pagination: PaginationState) => void;
}): ReactElement {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });

  return (
    <VirtuosoMockContext.Provider value={VIRTUOSO_CONTEXT}>
      <Table
        data={data}
        columns={COLUMNS}
        height={600}
        width={400}
        pagination={pagination}
        onPaginationChange={(next) => {
          setPagination(next);
          onPaginationChange?.(next);
        }}
        tableToolbarConfig={{ isSearchEnabled: true, isColumnFilterEnabled: true }}
      />
      <div data-testid="page-index">{pagination.pageIndex}</div>
    </VirtuosoMockContext.Provider>
  );
}

const VIRTUOSO_CONTEXT = { viewportHeight: 600, itemHeight: 100 };

const getPageIndex = (): string | null => screen.getByTestId('page-index').textContent;

const goToNextPage = async (): Promise<void> => {
  await userEvent.click(screen.getByRole('button', { name: /next page/i }));
};

describe('table pagination', () => {
  test('resets to the first page when the data shrinks below the current page', async () => {
    const { rerender } = render(<PaginatedTable />);
    await goToNextPage();
    await goToNextPage();
    expect(getPageIndex()).toBe('2');

    // 12 rows => 2 pages, but the table resets to the first page.
    rerender(<PaginatedTable data={DATA.slice(0, 12)} />);

    await waitFor(() => expect(getPageIndex()).toBe('0'));
    expect(screen.getByText('alpha 0')).toBeInTheDocument();
    expect(screen.getByText('alpha 4')).toBeInTheDocument();
  });

  test('moves to the first page when the search leaves a single page of results', async () => {
    render(<PaginatedTable />);
    await goToNextPage();
    expect(getPageIndex()).toBe('1');

    await userEvent.type(screen.getByLabelText('search table'), 'alpha');

    expect(await screen.findByText('alpha 0')).toBeInTheDocument();
    expect(getPageIndex()).toBe('0');
    expect(screen.getByText('alpha 4')).toBeInTheDocument();
  });

  test('resets to the first page when a column filter shrinks the results', async () => {
    render(<PaginatedTable />);
    await goToNextPage();
    await goToNextPage();
    expect(getPageIndex()).toBe('2');

    const statusHeader = screen.getAllByRole('columnheader').find((header) => header.textContent?.includes('Status'));
    if (!statusHeader) throw new Error('Missing status header');
    await userEvent.click(within(statusHeader).getByRole('button', { name: /filter column/i }));
    // "inactive" matches 13 rows => 2 pages.
    await userEvent.click(screen.getByRole('checkbox', { name: 'inactive' }));

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(getPageIndex()).toBe('0'));
    expect(screen.getAllByRole('row').map((row) => row.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining('beta 12')]),
    );
  });

  test('resets to the first page when the data changes even if the current page is still within range', async () => {
    const { rerender } = render(<PaginatedTable />);
    await goToNextPage();
    expect(getPageIndex()).toBe('1');

    // 15 rows => 2 pages, page index 1 is still valid, but a data change resets the page.
    rerender(<PaginatedTable data={DATA.slice(0, 15)} />);

    await waitFor(() => expect(getPageIndex()).toBe('0'));
    expect(screen.getByText('alpha 0')).toBeInTheDocument();
  });

  test('keeps the current page and page size when moving between pages', async () => {
    const onPaginationChange = vi.fn();
    render(<PaginatedTable onPaginationChange={onPaginationChange} />);
    await goToNextPage();
    await goToNextPage();

    expect(getPageIndex()).toBe('2');
    expect(onPaginationChange).toHaveBeenLastCalledWith({ pageIndex: 2, pageSize: 10 });
    expect(screen.getByText('beta 20')).toBeInTheDocument();
  });

  test('goes to page 0 when there are no results left', async () => {
    render(<PaginatedTable />);
    await goToNextPage();
    await goToNextPage();

    await userEvent.type(screen.getByLabelText('search table'), 'no match here');

    await screen.findByText(/0–0 of 0|0-0 of 0/);
    expect(getPageIndex()).toBe('0');
  });
});
